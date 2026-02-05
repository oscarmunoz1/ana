#!/bin/bash
# Test script for bad_chats.md scenarios
# Simulates Twilio WhatsApp webhook calls and captures responses

WEBHOOK="http://localhost:5678/webhook/whatsapp-conv"
SESSION="http://localhost:3001/session"
DELAY=8  # seconds between messages to allow n8n processing

send_msg() {
  local phone="$1"
  local body="$2"
  local label="$3"

  echo "  USER: $body"

  RESPONSE=$(curl -s -X POST "$WEBHOOK" \
    -d "Body=$body" \
    -d "From=whatsapp:$phone" \
    -d "To=whatsapp:+14155238886" \
    --max-time 30 2>&1)

  # Extract text from TwiML: <Message>...</Message>
  ANA=$(echo "$RESPONSE" | sed -n 's/.*<Message>\(.*\)<\/Message>.*/\1/p')

  if [ -z "$ANA" ]; then
    echo "  ANA: [ERROR - No response or bad format]"
    echo "  RAW: $RESPONSE"
  else
    echo "  ANA: $ANA"
  fi
  echo ""
  sleep $DELAY
}

clear_session() {
  local phone="$1"
  curl -s -X DELETE "$SESSION/$phone" > /dev/null 2>&1
  sleep 1
}

echo "============================================"
echo "CHAT 1: Los Boneitos (BUG 3 - facturacion optional)"
echo "Expected: Ana should CONTINUE after user refuses revenue"
echo "============================================"
PHONE1="+59899TEST01"
clear_session "$PHONE1"

send_msg "$PHONE1" "hola" "greeting"
send_msg "$PHONE1" "Plantacion de yerba mate, se llama Los Boneitos" "company info"
send_msg "$PHONE1" "Rivera" "departamento"
send_msg "$PHONE1" "Tiene 10 empleados y hace 30 años que estamos" "eligibility"
send_msg "$PHONE1" "y la verdad que no quiero darte ese dato" "DECLINE FACTURACION"

echo ">>> VERDICT CHAT 1: Check if Ana continued to ask about needs/problems"
echo ">>> (NOT: 'sin ese dato es difícil confirmar la elegibilidad')"
echo ""

echo "============================================"
echo "CHAT 2: Ricardito (BUG 1+6 - search hang + direct ask)"
echo "Expected: 'que planes hay' should return actual programs"
echo "============================================"
PHONE2="+59899TEST02"
clear_session "$PHONE2"

send_msg "$PHONE2" "hola" "greeting"
send_msg "$PHONE2" "se llama Ricardito y hacemos bombones" "company info"
send_msg "$PHONE2" "En salto estamos" "departamento"
send_msg "$PHONE2" "el numero exacto de empleados no tengo pero somos como 15" "empleados"
send_msg "$PHONE2" "y estamos hace 4 años" "antiguedad"
send_msg "$PHONE2" "facturamos mensuales 100000 pesos" "facturacion"
send_msg "$PHONE2" "que planes hay que nos pueda servir?" "DIRECT ASK"

echo ">>> VERDICT CHAT 2: Check if Ana returned actual program recommendations"
echo ">>> (NOT: 'Dame un momento que busco...' dead-end)"
echo ""

echo "============================================"
echo "CHAT 3: Marruco (BUG 1 - search hang on expansion)"
echo "Expected: Should return programs for expansion need"
echo "============================================"
PHONE3="+59899TEST03"
clear_session "$PHONE3"

send_msg "$PHONE3" "hola" "greeting"
send_msg "$PHONE3" "se llama Marruco y hacemos alfajores" "company info"
send_msg "$PHONE3" "en salto pero queremos comenzar a vender en montevideo" "departamento+need"
send_msg "$PHONE3" "somos 4 por ahora y estamos hace 1 año" "eligibility"
send_msg "$PHONE3" "y facturamos por mes 80000 pesos" "facturacion"

echo ">>> VERDICT CHAT 3: Check if Ana asked about needs or returned programs"
echo ">>> (NOT: 'Dame un momento que busco...' dead-end)"
echo ""

echo "============================================"
echo "CHAT 4: Alf (BUG 2+7+8 - wrong program + decline recovery)"
echo "Expected: 'financiamiento' should NOT get RUNAEV"
echo "============================================"
PHONE4="+59899TEST04"
clear_session "$PHONE4"

send_msg "$PHONE4" "hola" "greeting"
send_msg "$PHONE4" "se llama Alf y vendemos pizzas" "company info"
send_msg "$PHONE4" "en salto y Estamos hace 3 años" "departamento+antiguedad"
send_msg "$PHONE4" "5 empleados y mensuales facturamos 200000" "eligibility"
send_msg "$PHONE4" "queremos financiamiento" "FINANCING NEED"

echo ">>> VERDICT CHAT 4a: Check if program is about FINANCING (not RUNAEV tech assistance)"
echo ""

# Test decline recovery
echo "--- Testing decline recovery ---"
send_msg "$PHONE4" "pero yo quiero financiamiento, y ninguno de los beneficios es plata, puede ser?" "CHALLENGE"
send_msg "$PHONE4" "si, buscame otro programa" "DECLINE + RE-SEARCH"

echo ">>> VERDICT CHAT 4b: Check if Ana offered to search for alternatives"
echo ">>> (NOT: looping on same program)"
echo ""

echo "============================================"
echo "ALL TESTS COMPLETE"
echo "============================================"
