/**
 * VERSION 16: Two-Phase Data Collection - Fixed Update Script
 * Uses direct JavaScript manipulation to avoid template literal escaping issues
 */

const fs = require('fs');

const workflowPath = 'workflows/whatsapp-conversational.workflow.json';
const workflow = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));

// ============================================
// 1. UPDATE "Parse & Extract" NODE
// ============================================
const parseNode = workflow.nodes.find(n => n.id === 'parse');
if (parseNode) {
  let code = parseNode.parameters.jsCode;

  // Update version comment if it exists
  code = code.replace(
    /VERSION \d+(\.\d+)?/,
    'VERSION 16'
  );

  // Add provide_email and provide_rut intents to the extraction prompt
  // Find the INTENTS line and add new intents
  if (!code.includes('provide_email')) {
    code = code.replace(
      /INTENTS: ([^`\n]+)/,
      'INTENTS: $1, provide_email, provide_rut'
    );
  }

  // Add detection instructions for email/RUT
  if (!code.includes('DETECCIÓN DE DATOS DE CONTACTO')) {
    const detectionInstructions = `
DETECCIÓN DE DATOS DE CONTACTO:
- Si el usuario provee un email (contiene @) → intent: "provide_email"
- Si el usuario provee un RUT (12 dígitos) → intent: "provide_rut"`;

    // Insert after INTENTS line
    code = code.replace(
      /(INTENTS: [^`\n]+)/,
      '$1\n' + detectionInstructions
    );
  }

  // Add pendingAction tracking if not present
  if (!code.includes('pendingAction')) {
    // Find where phase is set to 'matching' and add pendingAction tracking after
    const matchingPhasePattern = /} else \{\s*\n\s*phase = 'matching';\s*\n\}/;
    if (matchingPhasePattern.test(code)) {
      code = code.replace(
        matchingPhasePattern,
        `} else {
  phase = 'matching';
}

// VERSION 16: Track pending actions
let pendingAction = savedState.pendingAction || null;
let pendingActionContext = savedState.pendingActionContext || null;`
      );
    }
  }

  parseNode.parameters.jsCode = code;
  console.log('✅ Updated Parse & Extract node');
}

// ============================================
// 2. UPDATE "Build Prompt" NODE
// ============================================
const buildPromptNode = workflow.nodes.find(n => n.id === 'prompt');
if (buildPromptNode) {
  let code = buildPromptNode.parameters.jsCode;

  // Update version comment
  code = code.replace(
    /VERSION \d+(\.\d+)?[^`\n]*/,
    'VERSION 16: Two-Phase Data Collection'
  );

  // Add pendingAction variables if not present
  if (!code.includes('pendingAction')) {
    code = code.replace(
      /const lastOffer = parseData\.lastOffer[^;]+;/,
      `const lastOffer = parseData.lastOffer || entities.lastOffer || null;
const pendingAction = parseData.pendingAction || entities.pendingAction || null;
const pendingActionContext = parseData.pendingActionContext || null;`
    );
  }

  // Update pdf_request handling to ask for email if missing
  // This is the key change for Phase 2 data collection
  const oldPdfRequestPattern = /if \(intent === 'pdf_request'\) \{[\s\S]*?systemPrompt \+= `[\s\S]*?automáticamente después de tu respuesta`;/;

  if (oldPdfRequestPattern.test(code)) {
    const newPdfRequest = `if (intent === 'pdf_request') {
  // VERSION 16: Check if we have email
  if (!entities.email) {
    systemPrompt += \`

⚡ ACCIÓN: El usuario quiere el PDF pero NO tenemos su email.
PREGUNTÁ el email de forma natural:
"¡Perfecto! Para enviarte el informe, ¿a qué email te lo mando?"

IMPORTANTE: Esperá a que te den el email antes de confirmar el envío.\`;
  } else {
    systemPrompt += \`

⚡ ACCIÓN INMEDIATA: El usuario quiere el PDF y TENEMOS su email (\${entities.email}).
- Respondé: "¡Genial! Te envío el informe completo a \${entities.email} 📊"
- El sistema generará el PDF automáticamente\`;
  }`;

    code = code.replace(oldPdfRequestPattern, newPdfRequest);
    console.log('✅ Updated pdf_request handling');
  }

  // Update lead_export handling to ask for email, RUT, razón social
  const oldLeadExportPattern = /} else if \(intent === 'lead_export'\) \{[\s\S]*?NO pidas más confirmación`;/;

  if (oldLeadExportPattern.test(code)) {
    const newLeadExport = `} else if (intent === 'lead_export') {
  // VERSION 16: Check what data we're missing for lead export
  const missingForLead = [];
  if (!entities.email) missingForLead.push('email');
  if (!entities.rut) missingForLead.push('RUT');
  if (!entities.razonSocial) missingForLead.push('razón social');

  if (missingForLead.length > 0) {
    const missingList = missingForLead.join(', ');
    systemPrompt += \`

⚡ ACCIÓN: El usuario quiere que enviemos sus datos a la institución.
Para hacer el envío formal necesitamos algunos datos adicionales.

DATOS FALTANTES: \${missingList}

Preguntá de forma amigable por los datos que faltan. El RUT y razón social son opcionales.\`;
  } else {
    const inst = storedTopMatch?.institucion || 'la institución';
    systemPrompt += \`

⚡ ACCIÓN INMEDIATA: Tenemos todos los datos para el envío.
Confirmá el envío: "¡Listo! Voy a enviar tus datos a \${inst} para que te contacten."\`;
  }`;

    code = code.replace(oldLeadExportPattern, newLeadExport);
    console.log('✅ Updated lead_export handling');
  }

  // Add provide_email intent handling before program_inquiry
  if (!code.includes("intent === 'provide_email'")) {
    const programInquiryPattern = /} else if \(intent === 'program_inquiry'\) \{/;

    if (programInquiryPattern.test(code)) {
      const provideEmailHandler = `} else if (intent === 'provide_email') {
  // VERSION 16: User provided email
  systemPrompt += \`

⚡ EMAIL RECIBIDO: \${entities.email}
Confirmá que recibiste el email y continuá con la acción pendiente (PDF o lead export).\`;
} else if (intent === 'program_inquiry') {`;

      code = code.replace(programInquiryPattern, provideEmailHandler);
      console.log('✅ Added provide_email handler');
    }
  }

  // Update expectedOffer logic for Phase 2
  const oldExpectedOfferEnd = /\/\/ Priority 4: No specific offer[^}]+else \{\s*expectedOffer = null;\s*\}/;

  if (oldExpectedOfferEnd.test(code)) {
    const newExpectedOfferEnd = `// Priority 4: Check for pending actions needing data
else if (intent === 'pdf_request' && !entities.email) {
  expectedOffer = 'request_email';
  expectedOfferContext = 'pdf';
} else if (intent === 'lead_export' && !entities.email) {
  expectedOffer = 'request_contact_info';
  expectedOfferContext = 'lead';
}
// Priority 5: No specific offer expected
else {
  expectedOffer = null;
}`;

    code = code.replace(oldExpectedOfferEnd, newExpectedOfferEnd);
    console.log('✅ Updated expectedOffer logic');
  }

  buildPromptNode.parameters.jsCode = code;
}

// Validate syntax
try {
  const parseCode = parseNode?.parameters?.jsCode || '';
  const promptCode = buildPromptNode?.parameters?.jsCode || '';

  new Function(parseCode.replace(/await /g, '')); // Remove await for validation
  console.log('✅ Parse node syntax OK');

  new Function(promptCode.replace(/await /g, ''));
  console.log('✅ Prompt node syntax OK');
} catch (e) {
  console.error('❌ Syntax error:', e.message);
  process.exit(1);
}

// Save workflow
fs.writeFileSync(workflowPath, JSON.stringify(workflow, null, 2));
console.log('\n✅ VERSION 16 saved to workflow file');
console.log('\n=== TWO-PHASE DATA COLLECTION ===');
console.log('PHASE 1: QUALIFICATION (before RAG)');
console.log('  - nombre, rubro, departamento, empleados, problems');
console.log('PHASE 2: COMMITMENT (when user wants action)');
console.log('  - PDF request → Ask for email if missing');
console.log('  - Lead export → Ask for email, RUT (optional), razón social (optional)');
