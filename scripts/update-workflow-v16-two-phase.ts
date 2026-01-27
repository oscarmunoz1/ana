/**
 * VERSION 16: Two-Phase Data Collection (Expert Best Practices)
 *
 * Phase 1: QUALIFICATION (before RAG) - minimal friction
 *   - nombre, rubro, departamento, empleados
 *   - antigüedad (years in business) - helpful for matching
 *   - problems/needs
 *
 * Phase 2: COMMITMENT (when user wants action)
 *   - PDF request → ask for email
 *   - Lead export → ask for email, RUT, razón social
 *   - These are formal identifiers users won't have ready in casual chat
 *
 * Key principle: "Collect what you need, when you need it"
 */

import * as fs from 'fs';

const workflowPath = 'workflows/whatsapp-conversational.workflow.json';
const workflow = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));

// ============================================
// 1. UPDATE "Parse & Extract" NODE
// ============================================
const parseNode = workflow.nodes.find((n: any) => n.id === 'parse');
if (parseNode) {
  let code = parseNode.parameters.jsCode;

  // === Update version comment ===
  code = code.replace(
    '// Parse & Extract - VERSION 15: Complete Data Collection Before RAG',
    '// Parse & Extract - VERSION 16: Two-Phase Data Collection'
  );

  // === Add new intents for commitment phase ===
  // Update the INTENTS list in the extraction prompt
  const oldIntents = `INTENTS: greeting, company_info, problem_statement, explore_programs, discovery, program_inquiry, pdf_request, lead_export, request_requisitos, request_beneficios, request_condiciones, request_postulacion, request_contacto, confirmation, decline, question, conversation`;

  const newIntents = `INTENTS: greeting, company_info, problem_statement, explore_programs, discovery, program_inquiry, pdf_request, lead_export, provide_email, provide_rut, request_requisitos, request_beneficios, request_condiciones, request_postulacion, request_contacto, confirmation, decline, question, conversation

DETECCIÓN DE DATOS DE CONTACTO:
- Si el usuario provee un email → intent: "provide_email", entities.email: "[email]"
- Si el usuario provee un RUT (12 dígitos) → intent: "provide_rut", entities.rut: "[rut]"
- Si el usuario provee razón social → entities.razonSocial: "[razón social]"`;

  code = code.replace(oldIntents, newIntents);

  // === Add phase tracking for commitment stage ===
  // After the phase determination logic, add pendingAction tracking
  const oldPhaseLogicEnd = `} else {
  phase = 'matching';
}`;

  const newPhaseLogicEnd = `} else {
  phase = 'matching';
}

// === VERSION 16: Track pending actions that need more data ===
let pendingAction = savedState.pendingAction || null;
let pendingActionContext = savedState.pendingActionContext || null;

// If user provided email/RUT after we asked for it
if (intent === 'provide_email' && pendingAction) {
  console.log('[V16] Email provided for pending action:', pendingAction);
}
if (intent === 'provide_rut' && pendingAction === 'lead_export') {
  console.log('[V16] RUT provided for lead export');
}`;

  code = code.replace(oldPhaseLogicEnd, newPhaseLogicEnd);

  // === Update entities to track pending action ===
  const oldEntitiesUpdate = `entities.lastOffer = currentOffer;
entities.offerContext = currentOfferContext;`;

  const newEntitiesUpdate = `entities.lastOffer = currentOffer;
entities.offerContext = currentOfferContext;
entities.pendingAction = pendingAction;
entities.pendingActionContext = pendingActionContext;`;

  code = code.replace(oldEntitiesUpdate, newEntitiesUpdate);

  // === Add pendingAction to return statement ===
  const oldReturnEnd = `programMentioned: llmExtraction.programMentioned, // Program name user is asking about
  llmExtraction // Include for debugging
};`;

  const newReturnEnd = `programMentioned: llmExtraction.programMentioned, // Program name user is asking about
  llmExtraction, // Include for debugging
  pendingAction,
  pendingActionContext
};`;

  code = code.replace(oldReturnEnd, newReturnEnd);

  parseNode.parameters.jsCode = code;
  console.log('✅ Updated Parse & Extract node (VERSION 16)');
}

// ============================================
// 2. UPDATE "Build Prompt" NODE
// ============================================
const buildPromptNode = workflow.nodes.find((n: any) => n.id === 'prompt');
if (buildPromptNode) {
  let code = buildPromptNode.parameters.jsCode;

  // === Update version comment ===
  code = code.replace(
    '// Build phase-aware intelligent system prompt - VERSION 15: Complete Data Collection',
    '// Build phase-aware intelligent system prompt - VERSION 16: Two-Phase Data Collection'
  );

  // === Add pendingAction variables ===
  const oldVariables = `const isLooping = parseData.isLooping || false;
const lastOffer = parseData.lastOffer || entities.lastOffer || null;`;

  const newVariables = `const isLooping = parseData.isLooping || false;
const lastOffer = parseData.lastOffer || entities.lastOffer || null;
const pendingAction = parseData.pendingAction || entities.pendingAction || null;
const pendingActionContext = parseData.pendingActionContext || null;`;

  code = code.replace(oldVariables, newVariables);

  // === Update PDF request handling - ask for email if missing ===
  const oldPdfRequest = `if (intent === 'pdf_request') {
  systemPrompt += \`

⚡ ACCIÓN INMEDIATA: El usuario quiere el PDF.
- Respondé SOLO con una frase corta como: "¡Genial! Acá te va el informe completo 📊"
- NO hagas más preguntas
- NO pidas email ni confirmaciones
- El sistema generará el PDF automáticamente después de tu respuesta\`;`;

  const newPdfRequest = `if (intent === 'pdf_request') {
  // VERSION 16: Check if we have email
  if (!entities.email) {
    systemPrompt += \\\`

⚡ ACCIÓN: El usuario quiere el PDF pero NO tenemos su email.
PREGUNTÁ el email de forma natural:
"¡Perfecto! Para enviarte el informe, ¿a qué email te lo mando?"

IMPORTANTE: Esperá a que te den el email antes de confirmar el envío.\\\`;
  } else {
    systemPrompt += \\\`

⚡ ACCIÓN INMEDIATA: El usuario quiere el PDF y TENEMOS su email (\\\${entities.email}).
- Respondé: "¡Genial! Te envío el informe completo a \\\${entities.email} 📊"
- El sistema generará el PDF automáticamente\\\`;
  }`;

  code = code.replace(oldPdfRequest, newPdfRequest);

  // === Update lead export handling - ask for email, RUT, razón social ===
  const oldLeadExport = `} else if (intent === 'lead_export') {
  systemPrompt += \`

⚡ ACCIÓN: El usuario quiere contactar a la institución.
- Confirmá brevemente: "¡Perfecto! Voy a enviar tus datos a [institución] para que te contacten."
- NO pidas más confirmación\`;`;

  const newLeadExport = `} else if (intent === 'lead_export') {
  // VERSION 16: Check what data we're missing for lead export
  const missingForLead = [];
  if (!entities.email) missingForLead.push('email');
  if (!entities.rut) missingForLead.push('RUT');
  if (!entities.razonSocial) missingForLead.push('razón social');

  if (missingForLead.length > 0) {
    const missingList = missingForLead.join(', ');
    systemPrompt += \\\`

⚡ ACCIÓN: El usuario quiere que enviemos sus datos a la institución.
Para hacer el envío formal necesitamos algunos datos adicionales.

DATOS FALTANTES: \\\${missingList}

Preguntá de forma amigable:
"¡Perfecto! Para enviar tus datos a [institución], necesito algunos datos más:
\\\${!entities.email ? '📧 ¿Cuál es tu email de contacto?' : ''}
\\\${!entities.rut ? '🔢 ¿Tenés el RUT de la empresa? (si lo tenés a mano)' : ''}
\\\${!entities.razonSocial ? '🏢 ¿Cuál es la razón social? (si es diferente al nombre comercial)' : ''}"

NOTA: El RUT y razón social son opcionales pero ayudan a agilizar el proceso.\\\`;
  } else {
    const inst = storedTopMatch?.institucion || 'la institución';
    systemPrompt += \\\`

⚡ ACCIÓN INMEDIATA: Tenemos todos los datos para el envío.
- Email: \\\${entities.email}
- RUT: \\\${entities.rut || 'No proporcionado'}
- Razón Social: \\\${entities.razonSocial || entities.nombre}

Confirmá el envío:
"¡Listo! Voy a enviar tus datos a \\\${inst} para que te contacten. Te avisarán pronto por email."\\\`;
  }`;

  code = code.replace(oldLeadExport, newLeadExport);

  // === Add handling for provide_email intent ===
  const oldProgramInquiry = `} else if (intent === 'program_inquiry') {`;

  const newProgramInquiry = `} else if (intent === 'provide_email' && pendingAction) {
  // User provided email for a pending action
  if (pendingAction === 'pdf_request') {
    systemPrompt += \\\`

⚡ EMAIL RECIBIDO para PDF: \\\${entities.email}
Confirmá y enviá: "¡Perfecto! Te envío el informe a \\\${entities.email} 📊"\\\`;
  } else if (pendingAction === 'lead_export') {
    systemPrompt += \\\`

⚡ EMAIL RECIBIDO para lead export.
Si aún faltan RUT o razón social, preguntá. Si no, confirmá el envío.\\\`;
  }
} else if (intent === 'program_inquiry') {`;

  code = code.replace(oldProgramInquiry, newProgramInquiry);

  // === Update expectedOffer logic for pending actions ===
  const oldExpectedOfferEnd = `// Priority 4: No specific offer expected (gathering info)
else {
  expectedOffer = null;
}`;

  const newExpectedOfferEnd = `// Priority 4: Check for pending actions needing data
else if (intent === 'pdf_request' && !entities.email) {
  expectedOffer = 'request_email';
  expectedOfferContext = 'pdf';
} else if (intent === 'lead_export' && (!entities.email || !entities.rut)) {
  expectedOffer = 'request_contact_info';
  expectedOfferContext = 'lead';
}
// Priority 5: No specific offer expected (gathering info)
else {
  expectedOffer = null;
}`;

  code = code.replace(oldExpectedOfferEnd, newExpectedOfferEnd);

  buildPromptNode.parameters.jsCode = code;
  console.log('✅ Updated Build Prompt node (VERSION 16)');
}

// ============================================
// 3. UPDATE "Save to Airtable" NODE
// ============================================
const saveAirtableNode = workflow.nodes.find((n: any) => n.id === 'save-airtable');
if (saveAirtableNode) {
  let code = saveAirtableNode.parameters.jsCode;

  // Update version comment
  code = code.replace(/VERSION \d+(\.\d+)?/, 'VERSION 16');

  saveAirtableNode.parameters.jsCode = code;
  console.log('✅ Updated Save to Airtable version comment');
}

// Save workflow
fs.writeFileSync(workflowPath, JSON.stringify(workflow, null, 2));
console.log('\n✅ VERSION 16 saved to workflow file');
console.log('\n=== TWO-PHASE DATA COLLECTION ===');
console.log('\nPHASE 1: QUALIFICATION (before RAG)');
console.log('  ✓ nombre');
console.log('  ✓ rubro');
console.log('  ✓ departamento');
console.log('  ✓ empleados');
console.log('  ✓ problems/needs');
console.log('\nPHASE 2: COMMITMENT (when user wants action)');
console.log('  → PDF request: Ask for email');
console.log('  → Lead export: Ask for email, RUT (optional), razón social (optional)');
console.log('\n=== KEY PRINCIPLE ===');
console.log('"Collect what you need, when you need it"');
console.log('- RUT/Razón Social are formal IDs - users don\'t have them ready');
console.log('- Ask ONLY when sending data to ANDE');
console.log('\nNext: Deploy to n8n');
