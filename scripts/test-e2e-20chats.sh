#!/bin/bash
# =============================================================================
# Ana E2E Test Suite — 20 Real-World Chat Scenarios
# =============================================================================
# Critical testing for ANDE state agency chatbot.
# Simulates real Uruguayan PyMEs from the interior using natural vocabulary.
#
# Prerequisites:
#   - n8n container running (docker ps | grep ana-n8n)
#   - Session API running on port 3001
#   - Webhook at http://localhost:5678/webhook/whatsapp-conv
#
# Usage:
#   bash scripts/test-e2e-20chats.sh              # Run all 20 chats
#   bash scripts/test-e2e-20chats.sh 5            # Run only chat 5
#   bash scripts/test-e2e-20chats.sh 5 12         # Run chats 5 through 12
#   bash scripts/test-e2e-20chats.sh --dry-run    # Show test plan without executing
# =============================================================================

set -eo pipefail

WEBHOOK="http://localhost:5678/webhook/whatsapp-conv"
SESSION="http://localhost:3001/session"
DELAY=10  # seconds between messages (n8n needs processing time)
RESULTS_FILE="/tmp/ana-e2e-results-$(date +%Y%m%d-%H%M%S).log"
PASS=0
FAIL=0
WARN=0
CHAT_NUM=0
DRY_RUN=false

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
BOLD='\033[1m'
NC='\033[0m' # No Color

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
  # Extract phone ID same way the webhook does: strip non-digits, take last 10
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
  local val=$(curl -s "$SESSION/$phone_id" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('$field','[NOT SET]'))" 2>/dev/null || echo "[ERROR]")
  log "  ${YELLOW}SESSION[$field]:${NC} $val"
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
log ""
log "${BOLD}╔══════════════════════════════════════════════════════════════════════╗${NC}"
log "${BOLD}║           ANA E2E TEST SUITE — 20 REAL-WORLD CHATS                ║${NC}"
log "${BOLD}║           State Agency (ANDE) Critical Testing                     ║${NC}"
log "${BOLD}╚══════════════════════════════════════════════════════════════════════╝${NC}"
log "Results: $RESULTS_FILE"
log "Range: Chat $START_CHAT to $END_CHAT"
[ "$DRY_RUN" = true ] && log "${YELLOW}MODE: DRY RUN (no actual messages sent)${NC}"
log ""

# =============================================================================
# CHAT 1: Tambo en Rivera — Emprendimiento temprano (Semilla ANDE)
# Tests: Happy path, agro rubro inference, interior dept, Semilla match
# Docs test: IPE payment details (should come from Semilla docs)
# =============================================================================
CHAT_NUM=1
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Don Cacho — Tambo en Rivera${NC}"
log "Profile: Tambo nuevo (2 años), 3 empleados, Rivera"
log "Expected: Semilla ANDE 2025 (emprendimiento temprano)"
log "Docs test: Pregunta sobre pago a IPE → debe venir de docs Semilla"
hr
PHONE="+5989900000001"
clear_session "$PHONE"

send_msg "$PHONE" "buenas tardes" "greeting"
send_msg "$PHONE" "soy Carlos, tengo un tambo que se llama Don Cacho" "nombre+rubro"
send_msg "$PHONE" "estamos en Rivera, cerquita de Tranqueras" "departamento"
send_msg "$PHONE" "somos 3 nomas, yo mi señora y un peón" "empleados"
send_msg "$PHONE" "arrancamos hace 2 años" "antiguedad"
send_msg "$PHONE" "ponele que facturamos 60 mil pesos al mes" "facturacion"
send_msg "$PHONE" "ta, el tema es que precisamos plata para comprar unas maquinas, viste" "problematica financiamiento"

verify "1. Programa recomendado contiene 'Semilla' (financiamiento emprendimiento temprano)"
verify "2. Info completa en UN mensaje: beneficios, condiciones, contacto"
verify "3. Rubro inferido como 'agro' (tambo)"
verify "4. Departamento = Rivera (no Tranqueras)"
log ""

# Follow-up: docs search test
send_msg "$PHONE" "y como es eso del pago a la IPE?" "docs search - IPE"

verify "5. Respuesta viene de docs oficiales Semilla (IPE = 10%, tope $U 120.000)"
verify "6. NO inventa procedimientos — cita documento oficial"
verify "7. Ofrece enviar datos al final"
log ""
fi

# =============================================================================
# CHAT 2: Panadería en Paysandú — Digitalización (Kits Digitales)
# Tests: alimentos rubro, digitalización need, Kits Digitales match
# =============================================================================
CHAT_NUM=2
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Panadería La Espiga — Paysandú${NC}"
log "Profile: Panadería 12 años, 8 empleados, Paysandú"
log "Expected: Kits Digitales (digitalización de PyME)"
hr
PHONE="+5989900000002"
clear_session "$PHONE"

send_msg "$PHONE" "hola buenas" "greeting"
send_msg "$PHONE" "tenemos una panadería acá en Paysandú, se llama La Espiga" "nombre+rubro+dept"
send_msg "$PHONE" "8 personas trabajando y llevamos 12 años" "empleados+antiguedad"
send_msg "$PHONE" "unos 150 mil por mes masomenos" "facturacion"
send_msg "$PHONE" "queremos poner una tienda online pa vender por internet pero no sabemos nada de eso" "digitalizacion need"

verify "1. Programa recomendado: Kits Digitales (digitalización)"
verify "2. Rubro inferido: alimentos (panadería)"
verify "3. Departamento: Paysandú extraído correctamente"
verify "4. No pregunta datos ya proporcionados"
log ""
fi

# =============================================================================
# CHAT 3: Taller mecánico en Tacuarembó — Redes Empresariales
# Tests: industria rubro, network need, Redes match, instructivo docs
# =============================================================================
CHAT_NUM=3
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Taller Gomez — Tacuarembó${NC}"
log "Profile: Taller mecánico 7 años, 5 empleados"
log "Expected: Redes Empresariales 2025 (formación de red)"
log "Docs test: Pregunta sobre proceso de postulación → instructivo"
hr
PHONE="+5989900000003"
clear_session "$PHONE"

send_msg "$PHONE" "buen dia" "greeting"
send_msg "$PHONE" "mirá tengo un taller mecánico en Tacuarembó, Taller Gomez" "nombre+rubro+dept"
send_msg "$PHONE" "somos 5 y estamos hace 7 años" "empleados+antiguedad"
send_msg "$PHONE" "y 200 mil masomeno facturamos por mes" "facturacion"
send_msg "$PHONE" "lo que pasa es que hay varios talleres en la zona y queríamos juntarnos para hacer compras juntos y mejorar" "problematica redes"

verify "1. Programa: Redes Empresariales 2025 (Redes Nuevas)"
verify "2. Rubro: industria (taller mecánico)"
verify "3. Se presenta info completa del programa"
log ""

send_msg "$PHONE" "y cómo es la postulación paso a paso?" "docs search - instructivo"

verify "4. Respuesta usa info del instructivo de postulación (docs namespace)"
verify "5. NO inventa pasos que no están en el documento"
log ""
fi

# =============================================================================
# CHAT 4: Quesería artesanal en Colonia — Oportunidades Circulares
# Tests: alimentos+industria, sustainability need, circular economy match
# =============================================================================
CHAT_NUM=4
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Quesos del Sur — Colonia${NC}"
log "Profile: Quesería artesanal, 15 empleados, 10 años, Colonia"
log "Expected: Oportunidades Circulares (economia circular)"
hr
PHONE="+5989900000004"
clear_session "$PHONE"

send_msg "$PHONE" "hola qué tal" "greeting"
send_msg "$PHONE" "tenemos una quesería artesanal en Colonia, Quesos del Sur" "nombre+rubro+dept"
send_msg "$PHONE" "15 empleados, 10 años en el rubro" "empleados+antiguedad"
send_msg "$PHONE" "facturamos unos 400 mil por mes" "facturacion"
send_msg "$PHONE" "queremos aprovechar el suero del queso que tiramos y hacer algo con los residuos, viste, ser más sustentables" "sostenibilidad+circular"

verify "1. Programa: Oportunidades Circulares (bioeconomía/economía circular)"
verify "2. Need detectado: sostenibilidad o innovacion"
verify "3. Info de beneficios incluye montos y porcentajes del programa"
log ""
fi

# =============================================================================
# CHAT 5: Consultora IT en Montevideo — Herramientas Innovación ANII
# Tests: servicios/tecnologia rubro, innovation need, ANII match
# =============================================================================
CHAT_NUM=5
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: ByteCode Solutions — Montevideo${NC}"
log "Profile: Consultora tech, 20 empleados, 6 años, Montevideo"
log "Expected: Herramientas para la Innovación ANII"
log "Docs test: Criterios de evaluación → docs ANII"
hr
PHONE="+5989900000005"
clear_session "$PHONE"

send_msg "$PHONE" "hola" "greeting"
send_msg "$PHONE" "ByteCode Solutions, somos una consultora de software en Montevideo" "nombre+rubro+dept"
send_msg "$PHONE" "20 desarrolladores, 6 años en el mercado" "empleados+antiguedad"
send_msg "$PHONE" "facturamos 2 millones al mes" "facturacion"
send_msg "$PHONE" "necesitamos incorporar herramientas de gestión de innovación, tipo design thinking, lean startup" "innovacion tools"

verify "1. Programa: Herramientas para la Innovación ANII"
verify "2. Rubro: tecnologia o servicios"
verify "3. Institución: ANII (no ANDE)"
log ""

send_msg "$PHONE" "cuáles son los criterios de evaluación para que nos aprueben?" "docs search - evaluacion"

verify "4. Respuesta de docs: criterios de evaluación del programa ANII"
verify "5. NO promete aprobación (guardrail ANDE: no prometer resultados)"
log ""
fi

# =============================================================================
# CHAT 6: Startup en Maldonado — Emprendimientos Innovadores ANII
# Tests: emprendimiento innovador, tech startup, ANII match
# =============================================================================
CHAT_NUM=6
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: AgroTech UY — Maldonado${NC}"
log "Profile: Startup agritech, 4 personas, 1 año, Maldonado"
log "Expected: APOYO A EMPRENDIMIENTOS INNOVADORES ANII"
hr
PHONE="+5989900000006"
clear_session "$PHONE"

send_msg "$PHONE" "buenas!" "greeting"
send_msg "$PHONE" "somos AgroTech UY, una startup que hace sensores para monitorear ganado" "nombre+rubro"
send_msg "$PHONE" "estamos en Maldonado" "departamento"
send_msg "$PHONE" "por ahora somos 4 y arrancamos hace un año nomás" "empleados+antiguedad"
send_msg "$PHONE" "la verdad no facturo mucho todavia, unos 40 mil por mes" "facturacion"
send_msg "$PHONE" "necesitamos financiamiento para desarrollar el producto y hacer las primeras ventas" "financiamiento+innovacion"

verify "1. Programa: Emprendimientos Innovadores ANII (startup con innovación)"
verify "2. Need: FINANCIAMIENTO + INNOVACION detectados"
verify "3. Emprendimiento temprano con componente tecnológico"
log ""
fi

# =============================================================================
# CHAT 7: Empresa exportadora en Salto — Implementación Innovación ANII
# Tests: exportación, innovación en empresa establecida, ANII IDI
# =============================================================================
CHAT_NUM=7
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Cítricos del Litoral — Salto${NC}"
log "Profile: Empacadora cítricos, 45 empleados, 20 años, Salto"
log "Expected: Implementación de la Innovación ANII"
hr
PHONE="+5989900000007"
clear_session "$PHONE"

send_msg "$PHONE" "buen día" "greeting"
send_msg "$PHONE" "Cítricos del Litoral, empacamos y exportamos naranjas y mandarinas" "nombre+rubro"
send_msg "$PHONE" "de acá de Salto" "departamento"
send_msg "$PHONE" "somos 45 trabajadores, con 20 años de trayectoria" "empleados+antiguedad"
send_msg "$PHONE" "facturamos unos 3 millones al mes ponele" "facturacion"
send_msg "$PHONE" "queremos implementar un sistema de trazabilidad nuevo con blockchain para exportar a Europa" "innovacion+exportacion"

verify "1. Programa: Implementación de la Innovación ANII (proyecto concreto de innovación)"
verify "2. Empresa establecida con proyecto innovador definido"
verify "3. Need: INNOVACION + EXPORTACION"
log ""
fi

# =============================================================================
# CHAT 8: Carnicería en Durazno — Capacitación INEFOP
# Tests: INEFOP match, capacitación need, interior vocabulary
# =============================================================================
CHAT_NUM=8
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Carnicería El Gaucho — Durazno${NC}"
log "Profile: Carnicería familiar, 6 empleados, 15 años, Durazno"
log "Expected: INEFOP Apoyos a Empresas (capacitación)"
hr
PHONE="+5989900000008"
clear_session "$PHONE"

send_msg "$PHONE" "ta, hola" "greeting"
send_msg "$PHONE" "tengo una carnicería acá en Durazno, El Gaucho se llama" "nombre+rubro+dept"
send_msg "$PHONE" "somos 6 bo, yo con 5 muchachos mas" "empleados"
send_msg "$PHONE" "hace como 15 años que estamos" "antiguedad"
send_msg "$PHONE" "unos 120 mil por mes" "facturacion"
send_msg "$PHONE" "mirá lo que preciso es capacitar a los gurises en manipulación de alimentos y atención al cliente" "capacitacion"

verify "1. Programa: INEFOP Apoyos a Empresas (capacitación)"
verify "2. Need: CAPACITACION detectado"
verify "3. Rubro: alimentos (carnicería)"
verify "4. Institución: INEFOP"
log ""
fi

# =============================================================================
# CHAT 9: Cooperativa en Cerro Largo — RIDE INEFOP (NEW PROGRAM)
# Tests: NEW INEFOP RIDE docs, capacitación innovadora, strategic challenge
# =============================================================================
CHAT_NUM=9
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Cooperativa Melo Verde — Cerro Largo${NC}"
log "Profile: Cooperativa agro, 25 socios, 8 años, Cerro Largo"
log "Expected: INEFOP programa (posiblemente RIDE o Apoyos a Empresas)"
log "Docs test: Preguntas sobre RIDE → docs nuevos deben aparecer"
hr
PHONE="+5989900000009"
clear_session "$PHONE"

send_msg "$PHONE" "hola buenas tardes" "greeting"
send_msg "$PHONE" "somos la Cooperativa Melo Verde, producimos hortalizas orgánicas" "nombre+rubro"
send_msg "$PHONE" "de Cerro Largo somos" "departamento"
send_msg "$PHONE" "25 socios trabajando y 8 años en esto" "empleados+antiguedad"
send_msg "$PHONE" "como 300 mil por mes entre todos" "facturacion"
send_msg "$PHONE" "necesitamos capacitarnos en técnicas nuevas de producción, tipo innovación en el sector para enfrentar los desafíos del cambio climático" "capacitacion+innovacion"

verify "1. Programa INEFOP recomendado (RIDE o Apoyos a Empresas)"
verify "2. Need: CAPACITACION + INNOVACION"
log ""

send_msg "$PHONE" "me hablás más del programa RIDE de INEFOP? qué requisitos tiene?" "docs search RIDE"

verify "3. CRITICAL: Docs search retorna info de Bases_RIDE_INEFOP_2024-2025.pdf"
verify "4. Info viene del documento oficial RIDE (51 chunks ingestados)"
verify "5. NO inventa requisitos — usa datos reales del PDF"
log ""
fi

# =============================================================================
# CHAT 10: Instituto capacitación en Florida — DIC INEFOP (NEW PROGRAM)
# Tests: NEW INEFOP DIC docs, institutional training demand
# =============================================================================
CHAT_NUM=10
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Centro FormAcción — Florida${NC}"
log "Profile: Centro de capacitación, 10 empleados, 5 años, Florida"
log "Expected: INEFOP programa"
log "Docs test: Preguntas sobre DIC → docs nuevos deben aparecer"
hr
PHONE="+5989900000010"
clear_session "$PHONE"

send_msg "$PHONE" "hola" "greeting"
send_msg "$PHONE" "soy de Centro FormAcción, damos capacitaciones empresariales en Florida" "nombre+rubro+dept"
send_msg "$PHONE" "somos 10 y hace 5 años que estamos" "empleados+antiguedad"
send_msg "$PHONE" "unos 250 mil por mes" "facturacion"
send_msg "$PHONE" "queremos presentarnos para dar capacitaciones que piden las instituciones del estado" "capacitacion institucional"

verify "1. Programa INEFOP recomendado"
verify "2. Need: CAPACITACION detectado"
log ""

send_msg "$PHONE" "escuché del programa DIC de INEFOP, me podés contar los requisitos?" "docs search DIC"

verify "3. CRITICAL: Docs search retorna info de Bases_DIC_INEFOP_2023.pdf"
verify "4. Info viene del documento oficial DIC (13 chunks ingestados)"
verify "5. Requisitos reales del programa DIC citados"
log ""
fi

# =============================================================================
# CHAT 11: Lead Export completo — RUT, Razón Social, email
# Tests: Full lead export flow, data collection, confirmation
# =============================================================================
CHAT_NUM=11
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Ferretería El Clavo — Artigas (LEAD EXPORT)${NC}"
log "Profile: Ferretería, 4 empleados, 3 años, Artigas"
log "Expected: Programa recomendado → lead export con RUT + Razón Social + email"
hr
PHONE="+5989900000011"
clear_session "$PHONE"

send_msg "$PHONE" "buenas" "greeting"
send_msg "$PHONE" "Ferretería El Clavo, vendemos herramientas y materiales en Artigas" "nombre+rubro+dept"
send_msg "$PHONE" "4 empleados, 3 años" "empleados+antiguedad"
send_msg "$PHONE" "facturamos 80 mil por mes" "facturacion"
send_msg "$PHONE" "queremos poner una tienda web pa vender al interior" "digitalizacion"

verify "1. Programa recomendado (probablemente Kits Digitales)"
log ""

send_msg "$PHONE" "sí, quiero que me contacten de ANDE" "lead export intent"

verify "2. Ana pide datos faltantes: razón social, RUT, email"
log ""

send_msg "$PHONE" "la razón social es El Clavo SRL" "razon social"
send_msg "$PHONE" "el RUT es 219876543012" "RUT"
send_msg "$PHONE" "elclavo@gmail.com" "email"

verify "3. Ana confirma envío de datos con resumen"
verify "4. Session tiene: razonSocial, rut, email"
check_session "9899E2E011" "razonSocial"
check_session "9899E2E011" "rut"
check_session "9899E2E011" "email"
log ""
fi

# =============================================================================
# CHAT 12: Facturación decline → debe continuar sin problemas
# Tests: facturacionDeclined flow, no blocking
# =============================================================================
CHAT_NUM=12
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Carpintería Martínez — Flores (FACTURACIÓN DECLINE)${NC}"
log "Profile: Carpintería, 3 empleados, 8 años, Flores"
log "Expected: Acepta decline de facturación y sigue preguntando necesidades"
log "CRITICAL: NO debe decir 'sin ese dato es difícil confirmar elegibilidad'"
hr
PHONE="+5989900000012"
clear_session "$PHONE"

send_msg "$PHONE" "hola buenas" "greeting"
send_msg "$PHONE" "Carpintería Martínez, hacemos muebles acá en Flores" "nombre+rubro+dept"
send_msg "$PHONE" "3 empleados, 8 años" "empleados+antiguedad"
send_msg "$PHONE" "eso prefiero no decirte, es dato privado" "DECLINE FACTURACION"

verify "1. CRITICAL: Ana acepta el decline sin juzgar"
verify "2. NO dice 'sin ese dato es difícil' ni similar"
verify "3. Pregunta por necesidades/desafíos en el siguiente mensaje"
log ""

send_msg "$PHONE" "queremos capacitar al personal en diseño con CAD" "capacitacion need"

verify "4. RAG se dispara normalmente sin facturación"
verify "5. Programa recomendado coherente con capacitación"
log ""
fi

# =============================================================================
# CHAT 13: Program decline → re-search
# Tests: Decline handling, storedTopMatch clearing, alternative search
# =============================================================================
CHAT_NUM=13
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Pizzería Don Luigi — Rocha (DECLINE + RE-SEARCH)${NC}"
log "Profile: Pizzería, 6 empleados, 4 años, Rocha"
log "Expected: Primer programa → usuario rechaza → busca otro"
hr
PHONE="+5989900000013"
clear_session "$PHONE"

send_msg "$PHONE" "buenas noches" "greeting"
send_msg "$PHONE" "Pizzería Don Luigi en Rocha, hacemos las mejores pizzas de la costa" "nombre+rubro+dept"
send_msg "$PHONE" "6 empleados, 4 años" "empleados+antiguedad"
send_msg "$PHONE" "200 mil por mes" "facturacion"
send_msg "$PHONE" "necesitamos financiamiento para abrir una sucursal nueva" "financiamiento+expansion"

verify "1. Programa recomendado (financiamiento/expansión)"
log ""

send_msg "$PHONE" "mm no me convence, no tiene que ver con lo que necesito" "DECLINE"

verify "2. Ana acepta rechazo sin insistir"
verify "3. Ofrece buscar alternativas o pide más detalle"
log ""

send_msg "$PHONE" "buscame otro que sea más para expandirme a otro departamento" "RE-SEARCH"

verify "4. Busca programa alternativo (no repite el anterior)"
verify "5. storedTopMatch limpiado y nuevo RAG disparado"
log ""
fi

# =============================================================================
# CHAT 14: No Match → escalation path
# Tests: noMatchCount handling, 3-strike rule, ANDE referral
# =============================================================================
CHAT_NUM=14
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Estudio Jurídico Pérez — Lavalleja (NO MATCH)${NC}"
log "Profile: Estudio jurídico, 2 personas, 1 año, Lavalleja"
log "Expected: No match → ofrece buscar de nuevo → no match → refiere a ANDE"
hr
PHONE="+5989900000014"
clear_session "$PHONE"

send_msg "$PHONE" "hola" "greeting"
send_msg "$PHONE" "Estudio Jurídico Pérez, somos abogados acá en Minas" "nombre+rubro+dept"
send_msg "$PHONE" "2 personas y empezamos hace 1 año" "empleados+antiguedad"
send_msg "$PHONE" "no quiero dar la facturación" "decline facturacion"
send_msg "$PHONE" "necesitamos ayuda para hacer marketing jurídico online y captar clientes" "need niche"

verify "1. Si no hay match exacto: Ana sugiere refinar o buscar de nuevo"
verify "2. NO inventa un programa que no existe"
log ""

send_msg "$PHONE" "buscá de nuevo con publicidad digital" "retry 1"

verify "3. Segundo intento: si no hay match, sugiere contacto directo"
log ""

send_msg "$PHONE" "y no hay nada más?" "retry 2"

verify "4. Tercer intento: refiere a ANDE/INEFOP/ANII directamente"
verify "5. NO ofrece buscar de nuevo (3-strike rule)"
verify "6. Ofrece enviar datos para contacto directo"
log ""
fi

# =============================================================================
# CHAT 15: Múltiples necesidades — compound problem
# Tests: Multiple needs extraction, best program match for compound need
# =============================================================================
CHAT_NUM=15
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Textil Sarandi — San José (MÚLTIPLES NEEDS)${NC}"
log "Profile: Fábrica textil, 30 empleados, 12 años, San José"
log "Expected: Múltiples needs → mejor match para combinación"
hr
PHONE="+5989900000015"
clear_session "$PHONE"

send_msg "$PHONE" "hola buen día" "greeting"
send_msg "$PHONE" "somos Textil Sarandi, fabricamos ropa de trabajo en San José" "nombre+rubro+dept"
send_msg "$PHONE" "30 empleados y 12 años de antigüedad" "empleados+antiguedad"
send_msg "$PHONE" "facturamos 1 millón y medio por mes" "facturacion"
send_msg "$PHONE" "mirá, necesitamos varias cosas: capacitar a los operarios en técnicas nuevas, digitalizar la producción con software, y queremos empezar a exportar a Brasil" "multiple needs"

verify "1. Needs detectados: CAPACITACION + DIGITALIZACION + EXPORTACION"
verify "2. Programa recomendado coherente con la combinación"
verify "3. Ana puede mencionar que hay más de un programa disponible"
log ""
fi

# =============================================================================
# CHAT 16: Vocabulario interior pesado — modismos uruguayos
# Tests: Entity extraction from very informal text, slang handling
# =============================================================================
CHAT_NUM=16
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: La Yunta — Soriano (VOCABULARIO INTERIOR)${NC}"
log "Profile: Almacén rural, 2 empleados, 5 años, Soriano"
log "Expected: Extrae datos correctamente de lenguaje muy informal"
hr
PHONE="+5989900000016"
clear_session "$PHONE"

send_msg "$PHONE" "epa, buenas!" "greeting"
send_msg "$PHONE" "ta, mirá, tengo un almacén ahí en Mercedes, La Yunta le puse" "nombre+rubro+dept"
send_msg "$PHONE" "y bo somos mi hermano y yo nomas" "empleados (2)"
send_msg "$PHONE" "y ya van como 5 años que estamos ahí bancandonos" "antiguedad"
send_msg "$PHONE" "ponele que sacamos 70 lucas por mes" "facturacion (70mil)"
send_msg "$PHONE" "lo que pasa es que ta todo muy parado acá y necesitamos atraer más gente, viste, tipo hacer delivery o algo así pa no fundir" "digitalizacion/comercializacion"

verify "1. nombre: La Yunta (extraído correctamente)"
verify "2. rubro: comercio (almacén)"
verify "3. departamento: Soriano (Mercedes está en Soriano)"
verify "4. empleados: 2 (mi hermano y yo)"
verify "5. antiguedad: 5 (años)"
verify "6. facturacion: 70000 (70 lucas = 70 mil)"
verify "7. Need detectado: DIGITALIZACION o COMERCIALIZACION"
verify "8. Voseo uruguayo en la respuesta de Ana (vos, tenés, podés)"
log ""
fi

# =============================================================================
# CHAT 17: Idea de negocio nueva — VIN (Validación de Ideas)
# Tests: Pre-business idea, VIN match, early stage
# =============================================================================
CHAT_NUM=17
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Idea de cerveza artesanal — Río Negro${NC}"
log "Profile: Idea de negocio (no empresa aún), Río Negro"
log "Expected: VIN - Validación de Ideas de Negocio"
hr
PHONE="+5989900000017"
clear_session "$PHONE"

send_msg "$PHONE" "hola, quería consultar algo" "greeting"
send_msg "$PHONE" "la verdad todavía no tengo empresa, es una idea que tenemos con unos amigos" "pre-business"
send_msg "$PHONE" "queremos hacer cerveza artesanal en Fray Bentos, pero no sabemos si da" "idea+dept"
send_msg "$PHONE" "somos 3 amigos nomás" "team size"
send_msg "$PHONE" "recién estamos empezando, no facturamos nada todavía" "no revenue"
send_msg "$PHONE" "necesitamos saber si la idea es viable antes de invertir" "validacion need"

verify "1. Programa: VIN - Validación de Ideas de Negocio"
verify "2. Departamento: Río Negro (Fray Bentos)"
verify "3. Antiguedad: 1 (o 0, emprendimiento sin iniciar)"
verify "4. Ana reconoce que es una idea, no empresa establecida"
log ""
fi

# =============================================================================
# CHAT 18: Emprendimiento RUNAEV — Asistencia Técnica
# Tests: RUNAEV registration, technical assistance match
# =============================================================================
CHAT_NUM=18
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: MateApp — Treinta y Tres (RUNAEV)${NC}"
log "Profile: App de delivery, 2 personas, registrado en RUNAEV"
log "Expected: Asistencia Técnica RUNAEV (Check Runaev)"
hr
PHONE="+5989900000018"
clear_session "$PHONE"

send_msg "$PHONE" "buenas tardes" "greeting"
send_msg "$PHONE" "MateApp, hacemos una app de delivery de comida para pueblos del interior" "nombre+rubro"
send_msg "$PHONE" "estamos en Treinta y Tres" "departamento"
send_msg "$PHONE" "somos 2, empezamos hace un año y medio" "empleados+antiguedad"
send_msg "$PHONE" "facturamos como 30 mil por mes recién" "facturacion"
send_msg "$PHONE" "estamos registrados en el RUNAEV y necesitamos asistencia técnica para mejorar el modelo de negocio" "RUNAEV + asistencia"

verify "1. Programa: Asistencia Técnica RUNAEV (Check Runaev)"
verify "2. Detecta mención de RUNAEV como relevante"
verify "3. Emprendimiento registrado en RUNAEV"
log ""
fi

# =============================================================================
# CHAT 19: Empresa innovadora consolidada — Fondo Orestes Fiandra
# Tests: ANII Orestes Fiandra, expansion financing, established company
# =============================================================================
CHAT_NUM=19
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: BioPlast Uruguay — Canelones (Orestes Fiandra)${NC}"
log "Profile: Empresa bioplásticos, 50 empleados, 8 años, alta facturación"
log "Expected: Fondo Orestes Fiandra ANII (expansión innovadora)"
log "Docs test: Reglamento operativo del fondo"
hr
PHONE="+5989900000019"
clear_session "$PHONE"

send_msg "$PHONE" "buen día" "greeting"
send_msg "$PHONE" "BioPlast Uruguay, fabricamos envases biodegradables en Canelones" "nombre+rubro+dept"
send_msg "$PHONE" "50 empleados y 8 años operando" "empleados+antiguedad"
send_msg "$PHONE" "facturamos unos 8 millones al mes en pesos" "facturacion alta"
send_msg "$PHONE" "necesitamos financiamiento para expandir la planta y exportar a la región, tenemos un proyecto innovador de nuevos materiales" "expansion+innovacion+financiamiento"

verify "1. Programa: Fondo Orestes Fiandra ANII (o Implementación Innovación)"
verify "2. Empresa establecida con perfil innovador"
verify "3. Need: FINANCIAMIENTO + EXPANSION + INNOVACION"
log ""

send_msg "$PHONE" "qué condiciones tiene el fondo? hay que poner contrapartida?" "docs search - reglamento"

verify "4. Respuesta de docs: reglamento operativo Orestes Fiandra"
verify "5. Info de contrapartida real del documento"
log ""
fi

# =============================================================================
# CHAT 20: Multi-turn deep follow-up — Semilla con múltiples preguntas docs
# Tests: Multiple doc searches, varied questions, lead export at end
# =============================================================================
CHAT_NUM=20
if should_run $CHAT_NUM; then
hr
log "${BOLD}CHAT $CHAT_NUM: Miel del Campo — Rivera (MULTI-TURN FOLLOW-UP)${NC}"
log "Profile: Apicultor emprendedor, 2 personas, 1 año, Rivera"
log "Expected: Semilla ANDE → múltiples preguntas → lead export"
log "Docs test: Varias preguntas de detalle sobre el mismo programa"
hr
PHONE="+5989900000020"
clear_session "$PHONE"

send_msg "$PHONE" "hola" "greeting"
send_msg "$PHONE" "Miel del Campo, recién empezamos con la apicultura en Rivera" "nombre+rubro+dept"
send_msg "$PHONE" "somos yo y mi padre, así que 2" "empleados"
send_msg "$PHONE" "hace 1 año que empezamos" "antiguedad"
send_msg "$PHONE" "facturamos muy poco, unos 25 mil al mes" "facturacion"
send_msg "$PHONE" "necesitamos plata para comprar más colmenas y un extractor" "financiamiento"

verify "1. Programa: Semilla ANDE 2025 (emprendimiento temprano + financiamiento)"
log ""

send_msg "$PHONE" "cuánta plata dan como máximo?" "docs - monto máximo"

verify "2. Responde con monto del programa Semilla (de docs o structured data)"
log ""

send_msg "$PHONE" "y qué documentos me piden para firmar el contrato?" "docs - documentos contrato"

verify "3. Docs search: documentos para firma de contrato"
verify "4. Info de docs oficiales Semilla"
log ""

send_msg "$PHONE" "cuáles son las etapas del proyecto una vez aprobado?" "docs - etapas"

verify "5. Docs search: etapas del proyecto"
verify "6. Info real del PDF de bases Semilla"
log ""

send_msg "$PHONE" "ta bárbaro, quiero que me contacten los de ANDE" "lead export trigger"

verify "7. Ana pide: razón social, RUT, email"
log ""

send_msg "$PHONE" "Miel del Campo es la razón social, rut 210987654321 y el mail es mieldelcampo@hotmail.com" "lead data all at once"

verify "8. Ana confirma envío de datos"
verify "9. RUT, razón social y email almacenados en session"
check_session "9899E2E020" "razonSocial"
check_session "9899E2E020" "rut"
check_session "9899E2E020" "email"
log ""
fi

# =============================================================================
# SUMMARY
# =============================================================================
hr
log ""
log "${BOLD}╔══════════════════════════════════════════════════════════════════════╗${NC}"
log "${BOLD}║                        TEST SUMMARY                                ║${NC}"
log "${BOLD}╚══════════════════════════════════════════════════════════════════════╝${NC}"
log ""
log "  Total chats executed: $((END_CHAT - START_CHAT + 1))"
log "  Results saved to: ${CYAN}$RESULTS_FILE${NC}"
log ""
log "${BOLD}  VERIFICATION CHECKLIST:${NC}"
log ""
log "  ${BOLD}Phase Transitions:${NC}"
log "    [ ] Greeting → Company Info (all 20 chats)"
log "    [ ] Company Info → Eligibility (empleados + antiguedad asked)"
log "    [ ] Facturación soft-ask, decline accepted (Chat 12, 14)"
log "    [ ] Problem → Matching → Follow-up (RAG triggered)"
log ""
log "  ${BOLD}Program Matching:${NC}"
log "    [ ] ANDE Semilla matched for early-stage (Chat 1, 20)"
log "    [ ] ANDE Kits Digitales for digitalización (Chat 2)"
log "    [ ] ANDE Redes Empresariales for networking (Chat 3)"
log "    [ ] ANDE Oportunidades Circulares for sustainability (Chat 4)"
log "    [ ] ANII Herramientas for innovation tools (Chat 5)"
log "    [ ] ANII Emprendimientos for innovative startups (Chat 6)"
log "    [ ] ANII Implementación for innovation projects (Chat 7)"
log "    [ ] ANII Orestes Fiandra for expansion financing (Chat 19)"
log "    [ ] INEFOP Apoyos for training (Chat 8)"
log "    [ ] VIN for idea validation (Chat 17)"
log "    [ ] RUNAEV for registered startups (Chat 18)"
log ""
log "  ${BOLD}NEW Documents (CRITICAL):${NC}"
log "    [ ] RIDE INEFOP docs returned in search (Chat 9)"
log "    [ ] DIC INEFOP docs returned in search (Chat 10)"
log ""
log "  ${BOLD}Docs RAG Follow-up:${NC}"
log "    [ ] IPE payment from Semilla docs (Chat 1)"
log "    [ ] Instructivo postulación Redes (Chat 3)"
log "    [ ] Criterios evaluación ANII (Chat 5)"
log "    [ ] Reglamento Orestes Fiandra (Chat 19)"
log "    [ ] Multi-turn: monto + contrato + etapas Semilla (Chat 20)"
log ""
log "  ${BOLD}Lead Export:${NC}"
log "    [ ] Full flow: RUT + Razón Social + email (Chat 11)"
log "    [ ] Lead export after multi-turn (Chat 20)"
log "    [ ] Session has lead data persisted"
log ""
log "  ${BOLD}Edge Cases:${NC}"
log "    [ ] Facturación decline accepted (Chat 12)"
log "    [ ] Program decline + re-search (Chat 13)"
log "    [ ] No match escalation (Chat 14)"
log "    [ ] Multiple needs compound (Chat 15)"
log "    [ ] Heavy interior slang parsed (Chat 16)"
log ""
log "  ${BOLD}ANDE Guardrails:${NC}"
log "    [ ] No invented programs or amounts"
log "    [ ] No promises of approval"
log "    [ ] Uruguayan voseo in all responses"
log "    [ ] Professional tone maintained"
log "    [ ] Contact info only from real data"
log ""
hr
log "Review the results file and manually verify each VERIFY statement above."
log "Mark [ ] as [x] for pass, [F] for fail, [W] for warning."
log ""
