#!/bin/bash
# =============================================================================
# Ana E2E Comprehensive Test Suite — 20 Realistic PyME Chats with Lead Export
# =============================================================================
# Every chat goes through full flow ending in lead export with Airtable verification.
# Input styles vary: DUMP, GRADUAL, MIXED, CHAOTIC, MINIMAL.
# All 20 Uruguay departments covered with authentic businesses.
#
# Prerequisites:
#   - n8n container running (docker ps | grep ana-n8n)
#   - Session API running on port 3001
#   - Webhook at http://localhost:5678/webhook/whatsapp-conv
#   - AIRTABLE_API_KEY and AIRTABLE_BASE_ID in .env
#
# Usage:
#   bash scripts/test-e2e-comprehensive.sh              # Run all 20 chats
#   bash scripts/test-e2e-comprehensive.sh 5            # Run only chat 5
#   bash scripts/test-e2e-comprehensive.sh 5 12         # Run chats 5 through 12
#   bash scripts/test-e2e-comprehensive.sh --dry-run    # Show test plan without executing
# =============================================================================

set -eo pipefail

WEBHOOK="http://localhost:5678/webhook/whatsapp-conv"
SESSION="http://localhost:3001/session"
DELAY=10  # seconds between messages
RESULTS_FILE="/tmp/ana-e2e-comprehensive-$(date +%Y%m%d-%H%M%S).log"
PASS=0
FAIL=0
WARN=0
CHAT_NUM=0
DRY_RUN=false
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Load Airtable config from .env
if [ -f "$SCRIPT_DIR/../.env" ]; then
  export $(grep -E '^(AIRTABLE_API_KEY|AIRTABLE_BASE_ID)=' "$SCRIPT_DIR/../.env" | xargs)
fi

AIRTABLE_BASE_URL="https://api.airtable.com/v0/$AIRTABLE_BASE_ID"

# Parse args
START_CHAT=${1:-1}
END_CHAT=${2:-20}
if [ "$START_CHAT" = "--dry-run" ]; then
  DRY_RUN=true
  START_CHAT=1
  END_CHAT=20
fi

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
MAGENTA='\033[0;35m'
BOLD='\033[1m'
NC='\033[0m'

log() { echo -e "$1" | tee -a "$RESULTS_FILE"; }
hr() { log "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"; }

send_msg() {
  local phone="$1"
  local body="$2"
  local label="$3"

  log "  ${CYAN}USER:${NC} $body  ${BLUE}[$label]${NC}"

  if [ "$DRY_RUN" = true ]; then
    log "  ${YELLOW}ANA:${NC} [DRY RUN - skipped]"
    log ""
    return
  fi

  RESPONSE=$(curl -s -X POST "$WEBHOOK" \
    -d "Body=$body" \
    -d "From=whatsapp:$phone" \
    -d "To=whatsapp:+14155238886" \
    --max-time 45 2>&1)

  # Extract text from TwiML: <Message>...</Message> (handles multi-line)
  ANA=$(echo "$RESPONSE" | tr '\n' ' ' | sed -n 's/.*<Message>\(.*\)<\/Message>.*/\1/p' | sed 's/  */ /g')

  if [ -z "$ANA" ]; then
    log "  ${RED}ANA: [ERROR - No response or bad format]${NC}"
    log "  RAW: $(echo "$RESPONSE" | head -c 500)"
  else
    log "  ${GREEN}ANA:${NC} $ANA"
  fi
  log ""
  sleep $DELAY
}

clear_session() {
  local phone="$1"
  if [ "$DRY_RUN" = true ]; then return; fi
  local phone_id
  phone_id=$(echo "$phone" | sed 's/[^0-9]//g' | rev | cut -c 1-10 | rev)
  curl -s -X DELETE "$SESSION/$phone_id" > /dev/null 2>&1
  sleep 1
}

check_session() {
  local phone="$1"
  local field="$2"
  if [ "$DRY_RUN" = true ]; then return; fi
  local phone_id
  phone_id=$(echo "$phone" | sed 's/[^0-9]//g' | rev | cut -c 1-10 | rev)
  local val
  val=$(curl -s "$SESSION/$phone_id" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('$field','[NOT SET]'))" 2>/dev/null || echo "[ERROR]")
  log "  ${YELLOW}SESSION[$field]:${NC} $val"
}

check_session_has() {
  local phone="$1"
  local field="$2"
  local expected_substr="$3"
  if [ "$DRY_RUN" = true ]; then
    log "  ${YELLOW}CHECK[$field ∋ '$expected_substr']:${NC} [DRY RUN]"
    return
  fi
  local phone_id
  phone_id=$(echo "$phone" | sed 's/[^0-9]//g' | rev | cut -c 1-10 | rev)
  local val
  val=$(curl -s "$SESSION/$phone_id" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('$field',''))" 2>/dev/null || echo "")
  if [ -n "$val" ] && [ "$val" != "None" ] && [ "$val" != "[NOT SET]" ]; then
    if [ -z "$expected_substr" ] || echo "$val" | grep -qi "$expected_substr"; then
      log "  ${GREEN}PASS${NC} SESSION[$field] = $val"
      PASS=$((PASS + 1))
    else
      log "  ${RED}FAIL${NC} SESSION[$field] = $val (expected to contain '$expected_substr')"
      FAIL=$((FAIL + 1))
    fi
  else
    log "  ${RED}FAIL${NC} SESSION[$field] is empty or not set"
    FAIL=$((FAIL + 1))
  fi
}

verify() {
  local description="$1"
  log "  ${BOLD}VERIFY:${NC} $description"
}

should_run() {
  local n=$1
  [ "$n" -ge "$START_CHAT" ] && [ "$n" -le "$END_CHAT" ]
}

# =============================================================================
# Airtable Verification Functions
# =============================================================================

airtable_get() {
  local table="$1"
  local filter="$2"
  if [ "$DRY_RUN" = true ]; then echo "{}"; return; fi
  if [ -z "$AIRTABLE_API_KEY" ] || [ -z "$AIRTABLE_BASE_ID" ]; then
    echo "{}"
    return
  fi
  local encoded_filter
  encoded_filter=$(python3 -c "import urllib.parse, sys; print(urllib.parse.quote(sys.argv[1]))" "$filter")
  curl -s -H "Authorization: Bearer $AIRTABLE_API_KEY" \
    "$AIRTABLE_BASE_URL/$table?filterByFormula=$encoded_filter" \
    --max-time 15 2>/dev/null || echo "{}"
}

verify_airtable_lead() {
  local phone="$1"
  local expected_rut="$2"
  local expected_razon="$3"
  local expected_email="$4"

  if [ "$DRY_RUN" = true ]; then
    log "  ${YELLOW}AIRTABLE[Leads]:${NC} [DRY RUN]"
    return
  fi

  if [ -z "$AIRTABLE_API_KEY" ]; then
    log "  ${YELLOW}AIRTABLE[Leads]:${NC} [SKIP - no AIRTABLE_API_KEY]"
    return
  fi

  local phone_id
  phone_id=$(echo "$phone" | sed 's/[^0-9]//g' | rev | cut -c 1-10 | rev)

  log "  ${MAGENTA}--- Airtable Leads Verification (phone: $phone_id) ---${NC}"

  local result
  result=$(airtable_get "Leads" "{Phone}='$phone_id'")

  local record_count
  record_count=$(echo "$result" | python3 -c "import sys,json; d=json.load(sys.stdin); print(len(d.get('records',[])))" 2>/dev/null || echo "0")

  if [ "$record_count" = "0" ]; then
    log "  ${RED}FAIL${NC} No lead record found for phone $phone_id"
    FAIL=$((FAIL + 1))
    return
  fi

  log "  ${GREEN}PASS${NC} Lead record exists ($record_count records)"
  PASS=$((PASS + 1))

  # Check specific fields
  local lead_data
  lead_data=$(echo "$result" | python3 -c "
import sys, json
d = json.load(sys.stdin)
r = d['records'][0]['fields']
print(json.dumps(r))
" 2>/dev/null || echo "{}")

  # Check RUT
  local actual_rut
  actual_rut=$(echo "$lead_data" | python3 -c "import sys,json; print(json.load(sys.stdin).get('RUT',''))" 2>/dev/null)
  if [ -n "$expected_rut" ] && [ -n "$actual_rut" ]; then
    log "  ${GREEN}PASS${NC} Lead.RUT = $actual_rut"
    PASS=$((PASS + 1))
  elif [ -n "$expected_rut" ]; then
    log "  ${RED}FAIL${NC} Lead.RUT missing (expected: $expected_rut)"
    FAIL=$((FAIL + 1))
  fi

  # Check Email
  local actual_email
  actual_email=$(echo "$lead_data" | python3 -c "import sys,json; print(json.load(sys.stdin).get('Email',''))" 2>/dev/null)
  if [ -n "$expected_email" ] && [ -n "$actual_email" ]; then
    log "  ${GREEN}PASS${NC} Lead.Email present"
    PASS=$((PASS + 1))
  elif [ -n "$expected_email" ]; then
    log "  ${YELLOW}WARN${NC} Lead.Email missing"
    WARN=$((WARN + 1))
  fi

  # Check LeadId
  local lead_id
  lead_id=$(echo "$lead_data" | python3 -c "import sys,json; print(json.load(sys.stdin).get('LeadId',''))" 2>/dev/null)
  if [ -n "$lead_id" ]; then
    log "  ${GREEN}PASS${NC} Lead.LeadId = $lead_id"
    PASS=$((PASS + 1))
  else
    log "  ${YELLOW}WARN${NC} Lead.LeadId not set"
    WARN=$((WARN + 1))
  fi

  # Check Status
  local status
  status=$(echo "$lead_data" | python3 -c "import sys,json; print(json.load(sys.stdin).get('Status',''))" 2>/dev/null)
  if [ -n "$status" ]; then
    log "  ${GREEN}PASS${NC} Lead.Status = $status"
    PASS=$((PASS + 1))
  fi

  # Check Programs
  local programs
  programs=$(echo "$lead_data" | python3 -c "import sys,json; print(json.load(sys.stdin).get('Matched Programs',''))" 2>/dev/null)
  if [ -n "$programs" ]; then
    log "  ${GREEN}PASS${NC} Lead.Matched Programs = $programs"
    PASS=$((PASS + 1))
  fi

  # Check Institutions
  local institutions
  institutions=$(echo "$lead_data" | python3 -c "import sys,json; print(json.load(sys.stdin).get('Target Institutions',''))" 2>/dev/null)
  if [ -n "$institutions" ]; then
    log "  ${GREEN}PASS${NC} Lead.Target Institutions = $institutions"
    PASS=$((PASS + 1))
  fi
}

verify_airtable_company() {
  local phone="$1"
  local expected_nombre="$2"
  local expected_rubro="$3"
  local expected_dept="$4"

  if [ "$DRY_RUN" = true ]; then
    log "  ${YELLOW}AIRTABLE[Companies]:${NC} [DRY RUN]"
    return
  fi

  if [ -z "$AIRTABLE_API_KEY" ]; then
    log "  ${YELLOW}AIRTABLE[Companies]:${NC} [SKIP - no AIRTABLE_API_KEY]"
    return
  fi

  local phone_id
  phone_id=$(echo "$phone" | sed 's/[^0-9]//g' | rev | cut -c 1-10 | rev)

  log "  ${MAGENTA}--- Airtable Companies Verification (phone: $phone_id) ---${NC}"

  local result
  result=$(airtable_get "Companies" "{Phone}='$phone_id'")

  local record_count
  record_count=$(echo "$result" | python3 -c "import sys,json; d=json.load(sys.stdin); print(len(d.get('records',[])))" 2>/dev/null || echo "0")

  if [ "$record_count" = "0" ]; then
    log "  ${RED}FAIL${NC} No company record found for phone $phone_id"
    FAIL=$((FAIL + 1))
    return
  fi

  log "  ${GREEN}PASS${NC} Company record exists"
  PASS=$((PASS + 1))

  local company_data
  company_data=$(echo "$result" | python3 -c "
import sys, json
d = json.load(sys.stdin)
r = d['records'][0]['fields']
print(json.dumps(r))
" 2>/dev/null || echo "{}")

  # Check Nombre
  local actual_nombre
  actual_nombre=$(echo "$company_data" | python3 -c "import sys,json; print(json.load(sys.stdin).get('Nombre',''))" 2>/dev/null)
  if [ -n "$actual_nombre" ]; then
    log "  ${GREEN}PASS${NC} Company.Nombre = $actual_nombre"
    PASS=$((PASS + 1))
  else
    log "  ${RED}FAIL${NC} Company.Nombre missing"
    FAIL=$((FAIL + 1))
  fi

  # Check Rubro
  local actual_rubro
  actual_rubro=$(echo "$company_data" | python3 -c "import sys,json; print(json.load(sys.stdin).get('Rubro',''))" 2>/dev/null)
  if [ -n "$actual_rubro" ]; then
    log "  ${GREEN}PASS${NC} Company.Rubro = $actual_rubro"
    PASS=$((PASS + 1))
  else
    log "  ${YELLOW}WARN${NC} Company.Rubro missing"
    WARN=$((WARN + 1))
  fi

  # Check Departamento
  local actual_dept
  actual_dept=$(echo "$company_data" | python3 -c "import sys,json; print(json.load(sys.stdin).get('Departamento',''))" 2>/dev/null)
  if [ -n "$actual_dept" ]; then
    log "  ${GREEN}PASS${NC} Company.Departamento = $actual_dept"
    PASS=$((PASS + 1))
  else
    log "  ${YELLOW}WARN${NC} Company.Departamento missing"
    WARN=$((WARN + 1))
  fi

  # Check Empleados
  local actual_emp
  actual_emp=$(echo "$company_data" | python3 -c "import sys,json; print(json.load(sys.stdin).get('Empleados',''))" 2>/dev/null)
  if [ -n "$actual_emp" ]; then
    log "  ${GREEN}PASS${NC} Company.Empleados = $actual_emp"
    PASS=$((PASS + 1))
  else
    log "  ${YELLOW}WARN${NC} Company.Empleados missing"
    WARN=$((WARN + 1))
  fi

  # Check Identified Problems
  local actual_problems
  actual_problems=$(echo "$company_data" | python3 -c "import sys,json; print(json.load(sys.stdin).get('Identified Problems',''))" 2>/dev/null)
  if [ -n "$actual_problems" ]; then
    log "  ${GREEN}PASS${NC} Company.Identified Problems = $actual_problems"
    PASS=$((PASS + 1))
  else
    log "  ${YELLOW}WARN${NC} Company.Identified Problems missing"
    WARN=$((WARN + 1))
  fi
}

verify_airtable_match() {
  local phone="$1"

  if [ "$DRY_RUN" = true ]; then
    log "  ${YELLOW}AIRTABLE[Matches]:${NC} [DRY RUN]"
    return
  fi

  if [ -z "$AIRTABLE_API_KEY" ]; then
    log "  ${YELLOW}AIRTABLE[Matches]:${NC} [SKIP - no AIRTABLE_API_KEY]"
    return
  fi

  local phone_id
  phone_id=$(echo "$phone" | sed 's/[^0-9]//g' | rev | cut -c 1-10 | rev)

  # First get the company ID
  local company_result
  company_result=$(airtable_get "Companies" "{Phone}='$phone_id'")
  local company_id
  company_id=$(echo "$company_result" | python3 -c "
import sys, json
d = json.load(sys.stdin)
recs = d.get('records', [])
if recs:
    print(recs[0].get('id', ''))
else:
    print('')
" 2>/dev/null || echo "")

  if [ -z "$company_id" ]; then
    log "  ${YELLOW}WARN${NC} No company found, cannot check matches"
    WARN=$((WARN + 1))
    return
  fi

  local match_result
  match_result=$(airtable_get "Matches" "{CompanyId}='$company_id'")
  local match_count
  match_count=$(echo "$match_result" | python3 -c "import sys,json; d=json.load(sys.stdin); print(len(d.get('records',[])))" 2>/dev/null || echo "0")

  if [ "$match_count" != "0" ]; then
    log "  ${GREEN}PASS${NC} Matches: $match_count match record(s) found"
    PASS=$((PASS + 1))
  else
    log "  ${YELLOW}WARN${NC} Matches: no match records found"
    WARN=$((WARN + 1))
  fi
}

# =============================================================================
# Lead Export Helper: sends the 3 data points and verifies
# =============================================================================
do_lead_export() {
  local phone="$1"
  local razon_social="$2"
  local rut="$3"
  local email="$4"
  local export_style="$5"  # all_at_once | one_by_one | mixed

  log "  ${MAGENTA}--- Lead Export Phase ---${NC}"

  # Trigger lead export intent
  send_msg "$phone" "sí, me interesa, quiero que me contacten" "lead export intent"

  case "$export_style" in
    all_at_once)
      send_msg "$phone" "la razón social es $razon_social, el RUT es $rut y el mail $email" "lead data ALL AT ONCE"
      ;;
    one_by_one)
      send_msg "$phone" "$razon_social" "razon social"
      send_msg "$phone" "$rut" "RUT"
      send_msg "$phone" "$email" "email"
      ;;
    mixed)
      send_msg "$phone" "la razón social es $razon_social y el RUT $rut" "razon+rut"
      send_msg "$phone" "$email" "email"
      ;;
    typo_correct)
      # Send with typo, then correct
      local typo_rut="${rut:0:8}9999"
      send_msg "$phone" "razón social $razon_social, rut $typo_rut" "razon+rut WITH TYPO"
      send_msg "$phone" "perdón, el rut es $rut" "RUT CORRECTION"
      send_msg "$phone" "$email" "email"
      ;;
    *)
      send_msg "$phone" "$razon_social" "razon social"
      send_msg "$phone" "$rut" "RUT"
      send_msg "$phone" "$email" "email"
      ;;
  esac

  # Verify session has lead data
  log "  ${MAGENTA}--- Session Lead Data Verification ---${NC}"
  check_session_has "$phone" "razonSocial" ""
  check_session_has "$phone" "rut" ""
  check_session_has "$phone" "email" ""

  # Verify Airtable data
  verify_airtable_lead "$phone" "$rut" "$razon_social" "$email"
  verify_airtable_company "$phone" "" "" ""
  verify_airtable_match "$phone"
}

# =============================================================================
log ""
log "${BOLD}╔══════════════════════════════════════════════════════════════════════════╗${NC}"
log "${BOLD}║     ANA E2E COMPREHENSIVE TEST — 20 REALISTIC CHATS + LEAD EXPORT     ║${NC}"
log "${BOLD}║     Full flow: profile → matching → follow-up → lead → Airtable       ║${NC}"
log "${BOLD}╚══════════════════════════════════════════════════════════════════════════╝${NC}"
log "Results: $RESULTS_FILE"
log "Range: Chat $START_CHAT to $END_CHAT"
[ "$DRY_RUN" = true ] && log "${YELLOW}MODE: DRY RUN (no actual messages sent)${NC}"
log ""

# =============================================================================
# CHAT 1: Carnicería Don Pepe — Tacuarembó (DUMP / voice-to-text)
# Style: All info in one long run-on message, no punctuation
# Expected: Apoyos a Empresas INEFOP (capacitación)
# Follow-up: "cuánto subsidian?"
# =============================================================================
CHAT_NUM=1
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Carnicería Don Pepe — Tacuarembó [DUMP/voice-to-text]${NC}"
log "Profile: Carnicería 8 años, 5 empleados, Tacuarembó, $180k/mes"
log "Expected: Apoyos a Empresas INEFOP"
log "Follow-up: cuánto subsidian?"
log "Lead: Don Pepe SRL / 214523876012 / donpepe.carnes@gmail.com"
hr
PHONE="+5989910000001"
clear_session "$PHONE"

# DUMP: voice-to-text style, no punctuation, all at once
send_msg "$PHONE" "hola mirá te cuento soy hugo de la carnicería don pepe acá en tacuarembó somos cinco personas trabajando hace como ocho años facturamos ponele ciento ochenta mil pesos por mes y ta necesitamos capacitar a los gurises en cortes nuevos y manipulación de alimentos porque viste que ahora piden habilitación bromatológica y no sabemos nada de eso" "DUMP: all company data + need in one message"

verify "1. Profile extracted: nombre=Don Pepe, rubro=alimentos, dept=Tacuarembó, emp=5, ant=8"
verify "2. Need detected: CAPACITACION"
verify "3. Programa: Apoyos a Empresas INEFOP"
log ""

send_msg "$PHONE" "cuánto subsidian? o sea cuánta plata ponen ellos" "follow-up: monto subsidio"

verify "4. Respuesta con info real de montos/beneficios del programa"
verify "5. NO inventa montos"
log ""

do_lead_export "$PHONE" "Don Pepe SRL" "214523876012" "donpepe.carnes@gmail.com" "all_at_once"
fi

# =============================================================================
# CHAT 2: UruTech Labs — Montevideo (GRADUAL + typo correction)
# Style: One entity per message, corrects a typo mid-flow
# Expected: Herramientas Innovación ANII
# Follow-up: "qué criterios de evaluación usan?"
# =============================================================================
CHAT_NUM=2
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: UruTech Labs — Montevideo [GRADUAL + typo correction]${NC}"
log "Profile: Consultora software 4 años, 12 empleados, Montevideo, $1.5M/mes"
log "Expected: Herramientas para la Innovación ANII"
log "Follow-up: criterios de evaluación"
log "Lead: UruTech Labs SRL / 216789012345 / contacto@urutechlabs.com.uy"
hr
PHONE="+5989910000002"
clear_session "$PHONE"

send_msg "$PHONE" "hola buenas tardes" "greeting"
send_msg "$PHONE" "somos UruTech Labs, hacemos desarrollo de software" "nombre+rubro"
send_msg "$PHONE" "de Montivideo" "departamento CON TYPO"
send_msg "$PHONE" "perdón, Montevideo quise decir" "CORRECCIÓN typo"
send_msg "$PHONE" "12 personas en el equipo" "empleados"
send_msg "$PHONE" "4 años ya" "antiguedad"
send_msg "$PHONE" "facturamos un millón y medio por mes" "facturacion"
send_msg "$PHONE" "necesitamos incorporar metodologías de innovación, design thinking, gestión de la innovación en la empresa" "need: innovación"

verify "1. Departamento: Montevideo (corrigió el typo)"
verify "2. Programa: Herramientas para la Innovación ANII"
verify "3. Institución: ANII"
log ""

send_msg "$PHONE" "qué criterios de evaluación usan para aprobar proyectos?" "follow-up: criterios evaluación"

verify "4. Respuesta con criterios de evaluación reales del programa"
verify "5. NO promete aprobación"
log ""

do_lead_export "$PHONE" "UruTech Labs SRL" "216789012345" "contacto@urutechlabs.com.uy" "one_by_one"
fi

# =============================================================================
# CHAT 3: Cooperativa Los Ceibos — Soriano (MIXED + heavy slang)
# Style: Some combined, slang heavy, vos/bo/ta
# Expected: Redes Empresariales
# Follow-up: "cómo es la postulación paso a paso?"
# =============================================================================
CHAT_NUM=3
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Cooperativa Los Ceibos — Soriano [MIXED + heavy slang]${NC}"
log "Profile: Cooperativa agrícola 10 años, 20 socios, Soriano, $350k/mes"
log "Expected: Redes Empresariales"
log "Follow-up: postulación paso a paso"
log "Lead: Coop. Agraria Los Ceibos / 213456789012 / losceibos.coop@gmail.com"
hr
PHONE="+5989910000003"
clear_session "$PHONE"

send_msg "$PHONE" "epa bo, buenas!" "greeting slang"
send_msg "$PHONE" "mirá, somos la Cooperativa Los Ceibos de acá de Mercedes, Soriano, laburamos en el agro hace como 10 años ya" "nombre+dept+rubro+antiguedad MIXED"
send_msg "$PHONE" "ta, somos 20 socios ponele" "empleados"
send_msg "$PHONE" "facturamos como 350 lucas entre todos" "facturacion (350k slang)"
send_msg "$PHONE" "y bo lo que queremos es juntarnos con otras cooperativas de la zona pa hacer compras de insumos juntos y bajar costos viste" "need: redes/asociatividad"

verify "1. Nombre: Cooperativa Los Ceibos (from slang text)"
verify "2. Departamento: Soriano (Mercedes is in Soriano)"
verify "3. Programa: Redes Empresariales"
log ""

send_msg "$PHONE" "cómo es la postulación paso a paso? qué tengo que hacer primero?" "follow-up: postulación"

verify "4. Respuesta con pasos de postulación reales"
verify "5. Info del instructivo oficial"
log ""

do_lead_export "$PHONE" "Coop. Agraria Los Ceibos" "213456789012" "losceibos.coop@gmail.com" "mixed"
fi

# =============================================================================
# CHAT 4: Peluquería Estilo — Maldonado (CHAOTIC / confused)
# Style: Confused user, asks what programs are, doesn't know terminology
# Expected: Kits Digitales
# Follow-up: "necesito contador para esto?"
# =============================================================================
CHAT_NUM=4
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Peluquería Estilo — Maldonado [CHAOTIC / confused]${NC}"
log "Profile: Peluquería 6 años, 3 empleadas, Maldonado, $90k/mes"
log "Expected: Kits Digitales"
log "Follow-up: necesito contador?"
log "Lead: Estilo Peluquería / 218765432109 / estilo.maldo@gmail.com"
hr
PHONE="+5989910000004"
clear_session "$PHONE"

send_msg "$PHONE" "hola, una consulta" "greeting"
send_msg "$PHONE" "yo tengo una peluquería, no sé si esto es para mí" "confusion/unsure"
send_msg "$PHONE" "se llama Estilo, en Maldonado" "nombre+dept"
send_msg "$PHONE" "somos 3 mujeres trabajando" "empleados"
send_msg "$PHONE" "hace 6 años que estoy" "antiguedad"
send_msg "$PHONE" "y qué son los programas esos? yo no entiendo mucho de eso" "confusion: asks what programs are"
send_msg "$PHONE" "ponele 90 mil por mes facturo" "facturacion"
send_msg "$PHONE" "mirá lo que me pasa es que quiero poner un sistema para agendar turnos online y manejar las redes sociales pero no sé nada de tecnología" "need: digitalización"

verify "1. Ana explains programs patiently (no jargon)"
verify "2. Programa: Kits Digitales (digitalización)"
verify "3. Rubro: servicios (peluquería)"
log ""

send_msg "$PHONE" "y para eso necesito un contador? me sale muy caro?" "follow-up: requisitos/costos"

verify "4. Respuesta práctica sobre costos y requisitos"
log ""

do_lead_export "$PHONE" "Estilo Peluquería" "218765432109" "estilo.maldo@gmail.com" "one_by_one"
fi

# =============================================================================
# CHAT 5: Carpintería El Roble — Paysandú (GRADUAL + changes mind)
# Style: Starts asking about one thing, then pivots mid-chat
# Expected: Implementación Innovación ANII
# Follow-up: "cuánto tengo que poner yo de contrapartida?"
# =============================================================================
CHAT_NUM=5
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Carpintería El Roble — Paysandú [GRADUAL + changes mind]${NC}"
log "Profile: Carpintería 15 años, 10 empleados, Paysandú, $500k/mes"
log "Expected: Implementación Innovación ANII"
log "Follow-up: contrapartida?"
log "Lead: El Roble SA / 215678901234 / elroble.py@gmail.com"
hr
PHONE="+5989910000005"
clear_session "$PHONE"

send_msg "$PHONE" "buen día" "greeting"
send_msg "$PHONE" "soy Martín de Carpintería El Roble, acá en Paysandú" "nombre+dept"
send_msg "$PHONE" "somos 10 empleados, hace 15 años que estamos" "empleados+antiguedad"
send_msg "$PHONE" "facturamos 500 mil por mes" "facturacion"
send_msg "$PHONE" "primero pensé que necesitaba capacitación, pero la verdad lo que preciso es implementar un proceso nuevo de producción con CNC, algo innovador para nosotros" "CHANGES MIND: capacitación → innovación"

verify "1. Ana handles topic change gracefully"
verify "2. Programa: Implementación Innovación ANII (proyecto innovador concreto)"
log ""

send_msg "$PHONE" "cuánto tengo que poner yo de contrapartida?" "follow-up: contrapartida"

verify "3. Respuesta con info real de contrapartida"
log ""

do_lead_export "$PHONE" "El Roble SA" "215678901234" "elroble.py@gmail.com" "mixed"
fi

# =============================================================================
# CHAT 6: Bodega Santa Rosa — Canelones (MIXED)
# Style: Mixed combined + separate messages
# Expected: Oportunidades Circulares
# Follow-up: "qué pasa con los residuos del vino?" + "plazo de ejecución?"
# =============================================================================
CHAT_NUM=6
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Bodega Santa Rosa — Canelones [MIXED]${NC}"
log "Profile: Bodega 25 años, 18 empleados, Canelones, $2M/mes"
log "Expected: Oportunidades Circulares"
log "Follow-up: residuos del vino + plazo ejecución"
log "Lead: Bodega Santa Rosa SA / 212345678901 / bodega.santarosa@gmail.com"
hr
PHONE="+5989910000006"
clear_session "$PHONE"

send_msg "$PHONE" "hola qué tal" "greeting"
send_msg "$PHONE" "Bodega Santa Rosa, producimos vinos en Canelones, llevamos 25 años" "nombre+rubro+dept+antiguedad"
send_msg "$PHONE" "18 personas en el equipo" "empleados"
send_msg "$PHONE" "2 millones por mes facturamos" "facturacion"
send_msg "$PHONE" "queremos ver qué hacer con los residuos de la producción, el orujo, las borras, todo eso, aprovecharlos de alguna forma sustentable" "need: economía circular"

verify "1. Programa: Oportunidades Circulares"
verify "2. Need: SOSTENIBILIDAD detectado"
log ""

send_msg "$PHONE" "o sea qué pasa con los residuos del vino, se puede hacer algo con eso dentro del programa?" "follow-up 1: residuos"
send_msg "$PHONE" "y cuánto tiempo tengo para ejecutar el proyecto?" "follow-up 2: plazo ejecución"

verify "3. Respuestas con info real del programa Oportunidades Circulares"
verify "4. Plazo de ejecución de docs oficiales"
log ""

do_lead_export "$PHONE" "Bodega Santa Rosa SA" "212345678901" "bodega.santarosa@gmail.com" "all_at_once"
fi

# =============================================================================
# CHAT 7: Food Truck La Rueda — Flores (MINIMAL + pre-business)
# Style: Very brief responses, idea stage
# Expected: VIN (Validación de Ideas de Negocio)
# Follow-up: "cuánta plata dan?" + "necesito empresa constituida?"
# =============================================================================
CHAT_NUM=7
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Food Truck La Rueda — Flores [MINIMAL + pre-business]${NC}"
log "Profile: Idea de food truck, no constituido, Flores, 2 personas, sin facturación"
log "Expected: VIN (Validación de Ideas)"
log "Follow-up: cuánta plata dan + necesito empresa constituida?"
log "Lead: La Rueda Food Truck / 219012345678 / larueda.flores@gmail.com"
hr
PHONE="+5989910000007"
clear_session "$PHONE"

send_msg "$PHONE" "buenas" "greeting"
send_msg "$PHONE" "quiero poner un food truck en Trinidad, Flores" "idea+dept"
send_msg "$PHONE" "La Rueda le quiero poner" "nombre"
send_msg "$PHONE" "somos 2" "empleados"
send_msg "$PHONE" "todavía no empezamos, es una idea" "pre-business"
send_msg "$PHONE" "no facturamos nada" "sin facturación"
send_msg "$PHONE" "necesitamos saber si da o no" "need: validación"

verify "1. Programa: VIN (pre-business, validación de idea)"
verify "2. Reconoce que es idea, no empresa"
log ""

send_msg "$PHONE" "cuánta plata dan?" "follow-up 1: monto"
send_msg "$PHONE" "y necesito tener empresa constituida para postular?" "follow-up 2: requisitos constitución"

verify "3. Monto del programa VIN"
verify "4. Requisitos de constitución"
log ""

do_lead_export "$PHONE" "La Rueda Food Truck" "219012345678" "larueda.flores@gmail.com" "one_by_one"
fi

# =============================================================================
# CHAT 8: LimpiaMax — Artigas (DUMP / brief all-at-once)
# Style: Everything in 2 messages, concise
# Expected: Apoyos a Empresas INEFOP
# Follow-up: "pueden capacitar en seguridad laboral?"
# =============================================================================
CHAT_NUM=8
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: LimpiaMax — Artigas [DUMP / brief]${NC}"
log "Profile: Empresa limpieza 5 años, 8 empleados, Artigas, $120k/mes"
log "Expected: Apoyos a Empresas INEFOP"
log "Follow-up: capacitación seguridad laboral"
log "Lead: LimpiaMax SRL / 217890123456 / limpiamax.artigas@gmail.com"
hr
PHONE="+5989910000008"
clear_session "$PHONE"

send_msg "$PHONE" "hola, soy de LimpiaMax, empresa de limpieza en Artigas, 8 empleados, 5 años, facturamos 120 mil al mes" "DUMP: todo el perfil"
send_msg "$PHONE" "necesitamos capacitar al personal en seguridad e higiene y uso de productos químicos" "need: capacitación"

verify "1. All entities extracted from single message"
verify "2. Programa: Apoyos a Empresas INEFOP (capacitación)"
log ""

send_msg "$PHONE" "pueden capacitar específicamente en seguridad laboral? tipo uso de EPP y protocolos?" "follow-up: seguridad laboral"

verify "3. Respuesta sobre alcance de capacitación del programa"
log ""

do_lead_export "$PHONE" "LimpiaMax SRL" "217890123456" "limpiamax.artigas@gmail.com" "all_at_once"
fi

# =============================================================================
# CHAT 9: Imprenta Sarandi — Durazno (GRADUAL + asks for program by name)
# Style: Classic gradual, user already knows about Kits Digitales
# Expected: Kits Digitales
# Follow-up: "cuántas horas de asistencia dan?"
# =============================================================================
CHAT_NUM=9
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Imprenta Sarandi — Durazno [GRADUAL + knows program]${NC}"
log "Profile: Imprenta 20 años, 6 empleados, Durazno, $200k/mes"
log "Expected: Kits Digitales"
log "Follow-up: horas de asistencia"
log "Lead: Imprenta Sarandi / 214567890123 / imprenta.sarandi@gmail.com"
hr
PHONE="+5989910000009"
clear_session "$PHONE"

send_msg "$PHONE" "buen día" "greeting"
send_msg "$PHONE" "Imprenta Sarandi, acá en Durazno" "nombre+dept"
send_msg "$PHONE" "6 empleados" "empleados"
send_msg "$PHONE" "20 años ya" "antiguedad"
send_msg "$PHONE" "200 mil por mes" "facturacion"
send_msg "$PHONE" "me contaron de los Kits Digitales de ANDE, quiero digitalizar la imprenta, sacar presupuestos online, todo eso" "need: digitalización + mentions program"

verify "1. Programa: Kits Digitales (user asked by name)"
verify "2. Rubro: industria (imprenta)"
log ""

send_msg "$PHONE" "cuántas horas de asistencia técnica dan en total?" "follow-up: horas"

verify "3. Horas de asistencia real del programa Kits Digitales"
log ""

do_lead_export "$PHONE" "Imprenta Sarandi" "214567890123" "imprenta.sarandi@gmail.com" "mixed"
fi

# =============================================================================
# CHAT 10: Granja Avícola Del Este — Florida (CHAOTIC / typos+corrections)
# Style: Multiple typos, corrections, disorganized
# Expected: Apoyos a Empresas INEFOP
# Follow-up: "capacitación en sanidad avícola?"
# =============================================================================
CHAT_NUM=10
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Granja Avícola Del Este — Florida [CHAOTIC / typos]${NC}"
log "Profile: Granja avícola 7 años, 4 empleados, Florida, $150k/mes"
log "Expected: Apoyos a Empresas INEFOP"
log "Follow-up: sanidad avícola"
log "Lead: Granja Avícola Del Este / 213210987654 / granjaeste@gmail.com"
hr
PHONE="+5989910000010"
clear_session "$PHONE"

send_msg "$PHONE" "hola buenas" "greeting"
send_msg "$PHONE" "tenemos una granja de pollos, Granja Avícola del Este" "nombre+rubro"
send_msg "$PHONE" "de Flroida" "dept TYPO"
send_msg "$PHONE" "perdón, Florida" "CORRECCIÓN"
send_msg "$PHONE" "4 empleados y 7 año" "empleados+antiguedad (typo: año sin s)"
send_msg "$PHONE" "150 mil masomeno al mes, ponele" "facturacion"
send_msg "$PHONE" "lo que pasa es que precisamos capacitarnos en normas sanitarias y bromatología avícola, nos lo pide el MGAP" "need: capacitación sanitaria"

verify "1. Departamento: Florida (corrected from typo)"
verify "2. Antiguedad: 7 (parsed despite typo)"
verify "3. Programa: Apoyos a Empresas INEFOP"
log ""

send_msg "$PHONE" "la capacitación puede incluir temas de sanidad avícola específicamente?" "follow-up: sanidad avícola"

verify "4. Respuesta sobre alcance temático de capacitación"
log ""

do_lead_export "$PHONE" "Granja Avícola Del Este" "213210987654" "granjaeste@gmail.com" "one_by_one"
fi

# =============================================================================
# CHAT 11: Transporte Ruta 5 — Rivera (MIXED + multi-line)
# Style: Mixed with multi-line messages
# Expected: Apoyos a Empresas INEFOP
# Follow-up: "sirve para licencia de conducir profesional?"
# =============================================================================
CHAT_NUM=11
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Transporte Ruta 5 — Rivera [MIXED + multi-line]${NC}"
log "Profile: Transporte 12 años, 15 empleados, Rivera, $800k/mes"
log "Expected: Apoyos a Empresas INEFOP"
log "Follow-up: licencia profesional?"
log "Lead: Transporte Ruta 5 SRL / 218901234567 / transporteruta5@gmail.com"
hr
PHONE="+5989910000011"
clear_session "$PHONE"

send_msg "$PHONE" "hola buenas tardes" "greeting"
send_msg "$PHONE" "Transporte Ruta 5, hacemos flete y logística en Rivera, tenemos 12 años en el rubro" "nombre+rubro+dept+antiguedad"
send_msg "$PHONE" "somos 15 entre choferes y administrativos" "empleados"
send_msg "$PHONE" "facturamos unos 800 mil al mes" "facturacion"
send_msg "$PHONE" "necesitamos capacitar a los choferes en nuevas normativas de transporte y también en atención al cliente porque perdemos clientes por mal servicio" "need: capacitación"

verify "1. Rubro: transporte"
verify "2. Programa: Apoyos a Empresas INEFOP"
log ""

send_msg "$PHONE" "sirve para sacar la licencia de conducir profesional? o eso es aparte?" "follow-up: licencia"

verify "3. Respuesta correcta sobre si incluye licencia (probablemente no, refiere a otro recurso)"
log ""

do_lead_export "$PHONE" "Transporte Ruta 5 SRL" "218901234567" "transporteruta5@gmail.com" "mixed"
fi

# =============================================================================
# CHAT 12: Boutique Mar y Sol — Rocha (GRADUAL + seasonal + low billing)
# Style: Classic gradual, seasonal business with very low billing
# Expected: Kits Digitales
# Follow-up: "puedo postular en temporada baja?"
# =============================================================================
CHAT_NUM=12
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Boutique Mar y Sol — Rocha [GRADUAL + seasonal]${NC}"
log "Profile: Boutique 4 años, 2 empleadas, Rocha, $50k/mes (seasonal)"
log "Expected: Kits Digitales"
log "Follow-up: postular en temporada baja?"
log "Lead: Mar y Sol Boutique / 216543210987 / marysol.rocha@gmail.com"
hr
PHONE="+5989910000012"
clear_session "$PHONE"

send_msg "$PHONE" "holaa" "greeting"
send_msg "$PHONE" "soy Laura de Boutique Mar y Sol, en La Paloma, Rocha" "nombre+dept"
send_msg "$PHONE" "somos mi socia y yo, 2 nomás" "empleados"
send_msg "$PHONE" "4 años tenemos" "antiguedad"
send_msg "$PHONE" "mirá, nosotras en verano facturamos bien pero el resto del año muy poco, ponele 50 mil promedio mensual" "facturacion seasonal"
send_msg "$PHONE" "queremos vender por redes sociales y whatsapp para que la temporada baja no nos mate" "need: digitalización"

verify "1. Departamento: Rocha (La Paloma is in Rocha)"
verify "2. Programa: Kits Digitales"
verify "3. Need: DIGITALIZACION"
log ""

send_msg "$PHONE" "puedo postular ahora que estamos en temporada baja?" "follow-up: timing postulación"

verify "4. Respuesta sobre fechas/convocatorias de postulación"
log ""

do_lead_export "$PHONE" "Mar y Sol Boutique" "216543210987" "marysol.rocha@gmail.com" "one_by_one"
fi

# =============================================================================
# CHAT 13: EcoConsult UY — Colonia (GRADUAL + wants ANII)
# Style: Knows they want ANII, tech consulting
# Expected: Emprendimientos Innovadores ANII
# Follow-up: "qué porcentaje financian?" + "puedo dedicarme part-time?"
# =============================================================================
CHAT_NUM=13
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: EcoConsult UY — Colonia [GRADUAL + wants ANII]${NC}"
log "Profile: Consultoría ambiental 2 años, 3 personas, Colonia, $80k/mes"
log "Expected: Emprendimientos Innovadores ANII"
log "Follow-up: porcentaje financiamiento + dedicación part-time"
log "Lead: EcoConsult Uruguay SRL / 215432109876 / info@ecoconsult.com.uy"
hr
PHONE="+5989910000013"
clear_session "$PHONE"

send_msg "$PHONE" "hola buen día" "greeting"
send_msg "$PHONE" "EcoConsult UY, somos una consultora ambiental" "nombre+rubro"
send_msg "$PHONE" "estamos en Colonia del Sacramento" "departamento"
send_msg "$PHONE" "3 personas, llevamos 2 años" "empleados+antiguedad"
send_msg "$PHONE" "facturamos 80 mil al mes" "facturacion"
send_msg "$PHONE" "queremos desarrollar una plataforma digital para monitoreo ambiental con IoT, es innovador y queremos ver si ANII nos puede financiar" "need: innovación + mentions ANII"

verify "1. Programa: Emprendimientos Innovadores ANII"
verify "2. Institución: ANII"
log ""

send_msg "$PHONE" "qué porcentaje del proyecto financian?" "follow-up 1: % financiamiento"
send_msg "$PHONE" "y puedo dedicarme part-time al proyecto o tiene que ser full-time?" "follow-up 2: dedicación"

verify "3. Porcentaje de financiamiento real del programa"
verify "4. Info sobre dedicación requerida"
log ""

do_lead_export "$PHONE" "EcoConsult Uruguay SRL" "215432109876" "info@ecoconsult.com.uy" "mixed"
fi

# =============================================================================
# CHAT 14: Herrería Artesanal Fierro — Lavalleja (CHAOTIC / very chatty)
# Style: Very chatty, multi-line, tells life story
# Expected: Semilla ANDE
# Follow-up: "qué es una IPE?" + "cómo la consigo?"
# =============================================================================
CHAT_NUM=14
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Herrería Artesanal Fierro — Lavalleja [CHAOTIC / chatty]${NC}"
log "Profile: Herrería 2 años, 2 personas, Lavalleja, $45k/mes"
log "Expected: Semilla ANDE"
log "Follow-up: qué es una IPE + cómo la consigo"
log "Lead: Fierro Herrería Artesanal / 211234567890 / fierro.herreria@gmail.com"
hr
PHONE="+5989910000014"
clear_session "$PHONE"

send_msg "$PHONE" "hola cómo andás?" "greeting"
send_msg "$PHONE" "mirá, yo toda la vida trabajé en una metalúrgica y cuando cerró me quedé sin laburo, y ta, con mi hermano dijimos vamos a poner una herrería artesanal, hacemos portones rejas muebles de jardín todo eso, le pusimos Fierro porque ta, nos gusta el fierro jaja" "chatty: nombre+rubro+context"
send_msg "$PHONE" "estamos en Minas, Lavalleja" "departamento"
send_msg "$PHONE" "somos mi hermano y yo, 2 nomás" "empleados"
send_msg "$PHONE" "hace 2 años que arrancamos" "antiguedad"
send_msg "$PHONE" "ponele que sacamos 45 mil por mes, no es mucho pero vamos tirando" "facturacion"
send_msg "$PHONE" "necesitamos plata para comprar una soldadora MIG y herramientas, también un horno para pintura electrostática" "need: financiamiento equipamiento"

verify "1. Nombre: Fierro (extraído de texto chatty)"
verify "2. Departamento: Lavalleja (Minas)"
verify "3. Programa: Semilla ANDE (emprendimiento temprano)"
log ""

send_msg "$PHONE" "en el programa dice algo de una IPE, qué es eso?" "follow-up 1: qué es IPE"
send_msg "$PHONE" "y cómo la consigo?" "follow-up 2: cómo conseguir IPE"

verify "4. Explica IPE (Institución Patrocinante del Emprendimiento)"
verify "5. Info de docs sobre cómo obtener una IPE"
log ""

do_lead_export "$PHONE" "Fierro Herrería Artesanal" "211234567890" "fierro.herreria@gmail.com" "typo_correct"
fi

# =============================================================================
# CHAT 15: Cervecería Río Negro — Río Negro (MIXED + 6 months old)
# Style: Mixed messages, very young business
# Expected: Semilla ANDE
# Follow-up: "qué gastos reconocen?" + "puedo comprar equipos?"
# =============================================================================
CHAT_NUM=15
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Cervecería Río Negro — Río Negro [MIXED + 6 months]${NC}"
log "Profile: Cervecería artesanal 6 meses, 3 personas, Río Negro, $30k/mes"
log "Expected: Semilla ANDE"
log "Follow-up: gastos reconocidos + compra equipos"
log "Lead: Cervecería Río Negro SRL / 219876543210 / cervezarionegro@gmail.com"
hr
PHONE="+5989910000015"
clear_session "$PHONE"

send_msg "$PHONE" "hola qué tal" "greeting"
send_msg "$PHONE" "Cervecería Río Negro, hacemos cerveza artesanal acá en Fray Bentos, Río Negro" "nombre+rubro+dept"
send_msg "$PHONE" "somos 3 socios y recién arrancamos hace 6 meses" "empleados+antiguedad"
send_msg "$PHONE" "facturamos poco todavía, unos 30 mil" "facturacion"
send_msg "$PHONE" "necesitamos financiamiento para comprar tanques de fermentación más grandes y mejorar el equipamiento" "need: financiamiento equipamiento"

verify "1. Antigüedad: 1 (6 meses → rounds to 1 year or 0)"
verify "2. Programa: Semilla ANDE"
log ""

send_msg "$PHONE" "qué gastos reconocen dentro del programa?" "follow-up 1: gastos"
send_msg "$PHONE" "puedo comprar equipos con esa plata?" "follow-up 2: equipos"

verify "3. Gastos reconocidos del programa Semilla (de docs)"
verify "4. Info sobre si equipos están incluidos"
log ""

do_lead_export "$PHONE" "Cervecería Río Negro SRL" "219876543210" "cervezarionegro@gmail.com" "all_at_once"
fi

# =============================================================================
# CHAT 16: DevHouse UY — Treinta y Tres (DUMP + mentions RUNAEV)
# Style: Developer style, direct, mentions RUNAEV
# Expected: Asistencia Técnica RUNAEV
# Follow-up: "incluye visita presencial?"
# =============================================================================
CHAT_NUM=16
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: DevHouse UY — Treinta y Tres [DUMP + RUNAEV]${NC}"
log "Profile: Software house 1.5 años, 4 devs, Treinta y Tres, $60k/mes, RUNAEV"
log "Expected: Asistencia Técnica RUNAEV"
log "Follow-up: visita presencial?"
log "Lead: DevHouse Uruguay SRL / 217654321098 / devhouse@gmail.com"
hr
PHONE="+5989910000016"
clear_session "$PHONE"

send_msg "$PHONE" "buenas, somos DevHouse UY de Treinta y Tres, 4 desarrolladores, año y medio en el mercado, facturamos 60 mil al mes, estamos registrados en el RUNAEV y necesitamos asistencia técnica para armar el modelo de negocios y la estrategia comercial" "DUMP: todo junto + RUNAEV"

verify "1. Entities extracted from single dump message"
verify "2. Programa: Asistencia Técnica RUNAEV"
verify "3. Detecta mención RUNAEV"
log ""

send_msg "$PHONE" "la asistencia incluye visita presencial o es todo virtual?" "follow-up: modalidad"

verify "4. Info sobre modalidad del programa"
log ""

do_lead_export "$PHONE" "DevHouse Uruguay SRL" "217654321098" "devhouse@gmail.com" "mixed"
fi

# =============================================================================
# CHAT 17: Vivero Los Aromos — Cerro Largo (GRADUAL + expansion)
# Style: Classic gradual, wants to form a network
# Expected: Redes Empresariales
# Follow-up: "cuántas empresas necesito para la red?"
# =============================================================================
CHAT_NUM=17
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Vivero Los Aromos — Cerro Largo [GRADUAL + expansion]${NC}"
log "Profile: Vivero 10 años, 5 empleados, Cerro Largo, $100k/mes"
log "Expected: Redes Empresariales"
log "Follow-up: cuántas empresas para la red?"
log "Lead: Vivero Los Aromos / 212109876543 / viveroaromos@gmail.com"
hr
PHONE="+5989910000017"
clear_session "$PHONE"

send_msg "$PHONE" "buen día" "greeting"
send_msg "$PHONE" "soy de Vivero Los Aromos, producimos plantas nativas y ornamentales" "nombre+rubro"
send_msg "$PHONE" "estamos en Melo, Cerro Largo" "departamento"
send_msg "$PHONE" "5 empleados" "empleados"
send_msg "$PHONE" "10 años" "antiguedad"
send_msg "$PHONE" "facturamos 100 mil por mes" "facturacion"
send_msg "$PHONE" "queremos juntarnos con otros viveros de la zona para vender juntos al mercado grande de Montevideo, hacer compras de sustrato en volumen y compartir transporte" "need: asociatividad/redes"

verify "1. Departamento: Cerro Largo (Melo)"
verify "2. Programa: Redes Empresariales"
log ""

send_msg "$PHONE" "cuántas empresas necesito como mínimo para armar la red?" "follow-up: requisito mínimo"

verify "3. Número mínimo de empresas para red (de docs oficiales)"
log ""

do_lead_export "$PHONE" "Vivero Los Aromos" "212109876543" "viveroaromos@gmail.com" "one_by_one"
fi

# =============================================================================
# CHAT 18: Clínica Vet Patitas — San José (MIXED + decline + re-search)
# Style: Mixed, declines first program, asks for another
# Expected: 1st → Apoyos (capacitación) → decline → 2nd: Kits Digitales
# Follow-up: "la asistencia técnica incluye software?"
# =============================================================================
CHAT_NUM=18
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Clínica Vet Patitas — San José [MIXED + decline + re-search]${NC}"
log "Profile: Veterinaria 8 años, 4 empleados, San José, $180k/mes"
log "Expected: 1st Apoyos → decline → 2nd Kits Digitales"
log "Follow-up: asistencia incluye software?"
log "Lead: Clínica Veterinaria Patitas SRL / 218012345678 / patitas.vet@gmail.com"
hr
PHONE="+5989910000018"
clear_session "$PHONE"

send_msg "$PHONE" "hola buenas" "greeting"
send_msg "$PHONE" "Clínica Veterinaria Patitas, en San José de Mayo" "nombre+dept"
send_msg "$PHONE" "4 empleados, 8 años, facturamos 180 mil al mes" "empleados+antiguedad+facturacion"
send_msg "$PHONE" "necesitamos capacitar al personal en cirugías especializadas" "need 1: capacitación"

verify "1. Primer programa: Apoyos a Empresas INEFOP (capacitación)"
log ""

send_msg "$PHONE" "mm no, eso lo hacemos por otro lado ya, lo que realmente necesitamos es digitalizar la clínica, historias clínicas electrónicas, turnos online" "DECLINE + new need: digitalización"

verify "2. Ana acepta rechazo y busca alternativa"
verify "3. Segundo programa: Kits Digitales (digitalización)"
log ""

send_msg "$PHONE" "la asistencia técnica del kit incluye implementar software específico para veterinarias?" "follow-up: software específico"

verify "4. Respuesta sobre alcance de asistencia técnica"
log ""

do_lead_export "$PHONE" "Clínica Veterinaria Patitas SRL" "218012345678" "patitas.vet@gmail.com" "typo_correct"
fi

# =============================================================================
# CHAT 19: Panadería Don Fermín — Salto (GRADUAL + deadlines)
# Style: Classic gradual, very focused on deadlines
# Expected: Semilla ANDE
# Follow-up: "cuándo cierra la convocatoria?" + "cuánto demoran en evaluar?"
# =============================================================================
CHAT_NUM=19
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Panadería Don Fermín — Salto [GRADUAL + deadlines]${NC}"
log "Profile: Panadería 2 años, 3 empleados, Salto, $55k/mes"
log "Expected: Semilla ANDE"
log "Follow-up: cierre convocatoria + tiempo evaluación"
log "Lead: Panadería Don Fermín / 216321098765 / donfermin.salto@gmail.com"
hr
PHONE="+5989910000019"
clear_session "$PHONE"

send_msg "$PHONE" "buenas tardes" "greeting"
send_msg "$PHONE" "soy Fermín, tengo una panadería en Salto, Panadería Don Fermín" "nombre+dept"
send_msg "$PHONE" "somos 3" "empleados"
send_msg "$PHONE" "2 años" "antiguedad"
send_msg "$PHONE" "55 mil por mes facturo" "facturacion"
send_msg "$PHONE" "necesito plata para comprar un horno nuevo y una amasadora industrial" "need: financiamiento equipamiento"

verify "1. Programa: Semilla ANDE"
log ""

send_msg "$PHONE" "cuándo cierra la convocatoria? estoy a tiempo todavía?" "follow-up 1: fecha cierre"
send_msg "$PHONE" "y una vez que postulo, cuánto demoran en evaluar y darme una respuesta?" "follow-up 2: tiempo evaluación"

verify "2. Fecha de cierre de convocatoria (de docs o structured data)"
verify "3. Tiempo de evaluación"
log ""

do_lead_export "$PHONE" "Panadería Don Fermín" "216321098765" "donfermin.salto@gmail.com" "one_by_one"
fi

# =============================================================================
# CHAT 20: ReciclAR Uruguay — Montevideo (DUMP + circular economy)
# Style: Professional dump, circular economy focus
# Expected: Oportunidades Circulares
# Follow-up: "qué documentos necesito?" + "puedo tener otro proyecto ANDE?"
# =============================================================================
CHAT_NUM=20
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: ReciclAR Uruguay — Montevideo [DUMP + circular]${NC}"
log "Profile: Reciclaje industrial 5 años, 12 empleados, Montevideo, $600k/mes"
log "Expected: Oportunidades Circulares"
log "Follow-up: documentos + otro proyecto ANDE simultáneo"
log "Lead: ReciclAR Uruguay SA / 210987654321 / info@reciclar.com.uy"
hr
PHONE="+5989910000020"
clear_session "$PHONE"

send_msg "$PHONE" "buen día, somos ReciclAR Uruguay, nos dedicamos al reciclaje industrial de plásticos y cartón en Montevideo, tenemos 12 empleados, 5 años operando y facturamos unos 600 mil pesos al mes" "DUMP: perfil completo"
send_msg "$PHONE" "queremos implementar un proceso de economía circular para revalorizar los residuos plásticos y convertirlos en materia prima para otras industrias, es un proyecto de bioeconomía" "need: economía circular"

verify "1. All entities extracted from dump"
verify "2. Programa: Oportunidades Circulares"
verify "3. Need: SOSTENIBILIDAD / economía circular"
log ""

send_msg "$PHONE" "qué documentos necesito presentar para postular?" "follow-up 1: documentos"
send_msg "$PHONE" "y si ya tengo otro proyecto con ANDE en marcha, puedo postular a este también?" "follow-up 2: simultaneidad"

verify "4. Lista de documentos del programa (de docs oficiales)"
verify "5. Info sobre simultaneidad de proyectos ANDE"
log ""

do_lead_export "$PHONE" "ReciclAR Uruguay SA" "210987654321" "info@reciclar.com.uy" "all_at_once"
fi

# =============================================================================
# SUMMARY
# =============================================================================
hr
log ""
log "${BOLD}╔══════════════════════════════════════════════════════════════════════════╗${NC}"
log "${BOLD}║                     COMPREHENSIVE TEST SUMMARY                         ║${NC}"
log "${BOLD}╚══════════════════════════════════════════════════════════════════════════╝${NC}"
log ""
log "  Total chats executed: $((END_CHAT - START_CHAT + 1))"
log "  Automated checks: ${GREEN}PASS=$PASS${NC}  ${RED}FAIL=$FAIL${NC}  ${YELLOW}WARN=$WARN${NC}"
log "  Results saved to: ${CYAN}$RESULTS_FILE${NC}"
log ""
log "${BOLD}  CHAT INDEX:${NC}"
log "   1. Carnicería Don Pepe — Tacuarembó (DUMP/voice) → Apoyos a Empresas"
log "   2. UruTech Labs — Montevideo (GRADUAL/typo) → Herramientas Innovación"
log "   3. Coop. Los Ceibos — Soriano (MIXED/slang) → Redes Empresariales"
log "   4. Peluquería Estilo — Maldonado (CHAOTIC/confused) → Kits Digitales"
log "   5. Carpintería El Roble — Paysandú (GRADUAL/change mind) → Impl. Innovación"
log "   6. Bodega Santa Rosa — Canelones (MIXED) → Oport. Circulares"
log "   7. Food Truck La Rueda — Flores (MINIMAL/pre-biz) → VIN"
log "   8. LimpiaMax — Artigas (DUMP/brief) → Apoyos a Empresas"
log "   9. Imprenta Sarandi — Durazno (GRADUAL/knows program) → Kits Digitales"
log "  10. Granja Avícola — Florida (CHAOTIC/typos) → Apoyos a Empresas"
log "  11. Transporte Ruta 5 — Rivera (MIXED/multiline) → Apoyos a Empresas"
log "  12. Boutique Mar y Sol — Rocha (GRADUAL/seasonal) → Kits Digitales"
log "  13. EcoConsult UY — Colonia (GRADUAL/wants ANII) → Emprend. Innovadores"
log "  14. Herrería Fierro — Lavalleja (CHAOTIC/chatty) → Semilla ANDE"
log "  15. Cervecería Río Negro — Río Negro (MIXED/6 months) → Semilla ANDE"
log "  16. DevHouse UY — Treinta y Tres (DUMP/RUNAEV) → Asist. Técnica RUNAEV"
log "  17. Vivero Los Aromos — Cerro Largo (GRADUAL/expansion) → Redes Empresariales"
log "  18. Clínica Vet Patitas — San José (MIXED/decline+re-search) → Kits Digitales"
log "  19. Panadería Don Fermín — Salto (GRADUAL/deadlines) → Semilla ANDE"
log "  20. ReciclAR Uruguay — Montevideo (DUMP/circular) → Oport. Circulares"
log ""
log "${BOLD}  DEPARTMENTS COVERED (20/20):${NC}"
log "   Tacuarembó, Montevideo, Soriano, Maldonado, Paysandú,"
log "   Canelones, Flores, Artigas, Durazno, Florida,"
log "   Rivera, Rocha, Colonia, Lavalleja, Río Negro,"
log "   Treinta y Tres, Cerro Largo, San José, Salto, Montevideo"
log ""
log "${BOLD}  INPUT STYLES COVERED:${NC}"
log "   DUMP (voice-to-text): Chats 1, 8, 16, 20"
log "   GRADUAL (one-by-one): Chats 2, 9, 10, 12, 13, 17, 19"
log "   MIXED (combined+separate): Chats 3, 5, 6, 11, 15, 18"
log "   CHAOTIC (typos/corrections): Chats 4, 10, 14"
log "   MINIMAL (brief): Chat 7"
log ""
log "${BOLD}  PROGRAMS TESTED:${NC}"
log "   ANDE Semilla: Chats 14, 15, 19"
log "   ANDE Kits Digitales: Chats 4, 9, 12, 18"
log "   ANDE Redes Empresariales: Chats 3, 17"
log "   ANDE Oportunidades Circulares: Chats 6, 20"
log "   ANDE VIN: Chat 7"
log "   ANII Herramientas Innovación: Chat 2"
log "   ANII Emprendimientos Innovadores: Chat 13"
log "   ANII Implementación Innovación: Chat 5"
log "   INEFOP Apoyos a Empresas: Chats 1, 8, 10, 11"
log "   ANDE Asistencia Técnica RUNAEV: Chat 16"
log "   Decline + Re-search: Chat 18"
log ""
log "${BOLD}  LEAD EXPORT STYLES:${NC}"
log "   all_at_once: Chats 1, 6, 8, 15, 20"
log "   one_by_one: Chats 2, 4, 7, 10, 12, 17, 19"
log "   mixed: Chats 3, 5, 9, 11, 13, 16"
log "   typo_correct: Chats 14, 18"
log ""
log "${BOLD}  VERIFICATION CHECKLIST:${NC}"
log ""
log "  ${BOLD}Per Chat (all 20):${NC}"
log "    [ ] Correct program recommended"
log "    [ ] Follow-up answered from real data (not hallucinated)"
log "    [ ] Lead export triggered (LEAD-XXXX ref generated)"
log "    [ ] Session has: razonSocial, rut, email"
log "    [ ] Airtable Leads: record with correct data"
log "    [ ] Airtable Companies: record with correct data"
log "    [ ] Airtable Matches: at least 1 match record"
log ""
log "  ${BOLD}ANDE Guardrails:${NC}"
log "    [ ] No invented programs or amounts"
log "    [ ] No promises of approval"
log "    [ ] Uruguayan voseo in all responses"
log "    [ ] Professional tone maintained"
log ""
hr
log ""
log "To generate clean results file:"
log "  sed 's/\\x1b\\[[0-9;]*m//g' $RESULTS_FILE > docs/test-e2e-comprehensive-results.txt"
log ""
