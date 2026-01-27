#!/usr/bin/env python3
"""
Comprehensive fix for Ana WhatsApp workflow - Version 17
Addresses:
1. Remove hardcoded programs from exploration (always use RAG)
2. Add proper profile collection (empleados, facturacion, antiguedad)
3. Fix contradictory prompt instructions
4. Improve intent detection for specific needs like "Financiamiento"
"""

import json
import re
import sys

def main():
    workflow_path = '/Users/oscarmunoz/dev/ana/workflows/whatsapp-conversational.workflow.json'

    with open(workflow_path, 'r') as f:
        workflow = json.load(f)

    # Find and update the Parse & Extract node
    for node in workflow['nodes']:
        if node['id'] == 'parse':
            update_parse_extract(node)
        elif node['id'] == 'prompt':
            update_build_prompt(node)
        elif node['id'] == 'prepare-rag-input':
            update_prepare_rag(node)

    # Write back
    with open(workflow_path, 'w') as f:
        json.dump(workflow, f, indent=2, ensure_ascii=False)

    print("✅ Workflow updated successfully!")

def update_parse_extract(node):
    """Update Parse & Extract with better intent detection and profile tracking"""

    code = '''// Parse & Extract - VERSION 5: Comprehensive Fix
// Fixes: exploration without RAG, missing profile collection, need-to-program mapping

const extractData = $('Extract Phone ID').first().json;
const body = extractData.body;
const from = extractData.from;
const phoneId = extractData.phoneId;
const userMessage = body.Body || '';

// === LOAD EXISTING STATE from session API ===
let savedState = { phase: 'greeting' };
try {
  const sessionResponse = $input.first().json;
  if (sessionResponse && typeof sessionResponse === 'object' && !sessionResponse.error) {
    savedState = sessionResponse;
  }
} catch (e) {
  savedState = { phase: 'greeting' };
}

// === CHECK FOR CACHED RAG RESULTS ===
const hasStoredRAG = savedState.hasStoredRAG || !!savedState.storedTopMatch;
const storedTopMatch = savedState.storedTopMatch || null;

// === LOOP DETECTION STATE ===
const phaseHistory = savedState.phaseHistory || [];
const lastOffer = savedState.lastOffer || null;
const offerContext = savedState.offerContext || null;

// === LLM EXTRACTION PROMPT ===
let contextInfo = '';
if (lastOffer) {
  const offerDescriptions = {
    'pdf': 'Ana acaba de ofrecer enviar un PDF/informe con informacion del programa',
    'pdf_email': 'Ana acaba de ofrecer enviar un PDF por email',
    'lead': 'Ana acaba de ofrecer enviar los datos del usuario a la institucion para que lo contacten',
    'requisitos': 'Ana acaba de ofrecer explicar los requisitos del programa',
    'beneficios': 'Ana acaba de ofrecer explicar los beneficios del programa',
    'condiciones': 'Ana acaba de ofrecer explicar las condiciones del programa',
    'postulacion': 'Ana acaba de ofrecer explicar como postularse',
    'program': 'Ana acaba de presentar un programa de apoyo',
    'program_info': 'Ana acaba de dar informacion sobre un programa'
  };
  contextInfo = `\\n\\nCONTEXTO: ${offerDescriptions[lastOffer] || 'Ana acaba de ofrecer algo al usuario'}.\\nSi el usuario responde afirmativamente (si, dale, ok, claro, quiero, etc), detecta intent=confirmation y isConfirmation=true.`;
}

const extractionPrompt = `Sos un clasificador semantico para Ana, asistente de PyMEs uruguayas.
Analiza el mensaje del usuario y clasifica su intencion.${contextInfo}

=== DEFINICIONES DE INTENTS ===

**explore_programs**: El usuario quiere VER o CONOCER que programas existen, sin necesidad especifica. Quiere explorar opciones. Ejemplos: "que programas hay", "quiero ver opciones", "que apoyo existe"

**discovery**: El usuario NO SABE que necesita. Ejemplos: "no se que necesitamos", "no estamos buscando nada especial"

**program_interest**: El usuario menciona un PROGRAMA ESPECIFICO por nombre. Ejemplos: "Semilla", "RUNAEV", "Kits Digitales"

**need_financing**: El usuario quiere FINANCIAMIENTO, dinero, prestamo, capital. Ejemplos: "financiamiento", "necesito plata", "capital", "prestamo", "dinero"

**need_training**: El usuario quiere CAPACITACION, cursos, formacion. Ejemplos: "capacitacion", "cursos", "formacion", "entrenar"

**need_digital**: El usuario quiere DIGITALIZACION, herramientas digitales. Ejemplos: "digitalizar", "herramientas digitales", "tecnologia"

**greeting**: Saludo inicial (hola, buenas).

**company_info**: Da informacion de su empresa (nombre, rubro, ubicacion, empleados).

**problem_statement**: Describe una necesidad especifica.

**confirmation**: Confirma algo ofrecido (si, dale, ok, quiero).

**decline**: Rechaza algo (no, despues).

**pdf_request**: Pide un PDF o informe.

**lead_export**: Quiere que lo contacten.

**request_requisitos/beneficios/condiciones/postulacion/contacto**: Pregunta por esos temas.

**provide_email**: Provee email (contiene @).

**provide_rut**: Provee RUT (12 digitos).

**conversation**: Cualquier otro mensaje.

=== CAMPOS ===

RUBROS: tecnologia, energia, alimentos, comercio, servicios, agro, construccion, transporte, salud, educacion, turismo, industria, otro

DEPARTAMENTOS: Montevideo, Canelones, Maldonado, Salto, Colonia, Paysandu, Rivera, Tacuarembo, Rocha, Florida, Durazno, Artigas, Cerro Largo, Flores, Lavalleja, Rio Negro, San Jose, Soriano, Treinta y Tres

NECESIDADES: FINANCIAMIENTO, CAPACITACION, DIGITALIZACION, EXPORTACION, CERTIFICACION, INNOVACION, MENTORIA

PROGRAMAS: Semilla, RUNAEV, Kits Digitales, INEFOP, ANII, Emprendimientos Innovadores, Patentamiento, Salvavida

=== INSTRUCCIONES ===

1. Determina la INTENCION PRINCIPAL
2. Si menciona programa especifico -> intent: "program_interest", programRequested: "[nombre]"
3. Si quiere ver opciones sin necesidad -> intent: "explore_programs" o "discovery"
4. Si menciona FINANCIAMIENTO/dinero/capital/prestamo -> intent: "need_financing", needs: ["FINANCIAMIENTO"]
5. Si menciona CAPACITACION/cursos -> intent: "need_training", needs: ["CAPACITACION"]
6. Si menciona DIGITALIZACION/herramientas -> intent: "need_digital", needs: ["DIGITALIZACION"]
7. Extrae entidades mencionadas

Responde SOLO JSON valido:
{"entities":{"nombre":null,"rubro":null,"departamento":null,"empleados":null,"facturacionAnual":null,"antiguedad":null,"email":null,"needs":[]},"intent":"conversation","programRequested":null,"isConfirmation":false,"isDecline":false}`;

// === CALL LLM FOR EXTRACTION ===
let llmExtraction = {
  entities: {},
  intent: 'conversation',
  programRequested: null,
  isConfirmation: false,
  isDecline: false
};

try {
  const llmResponse = await this.helpers.httpRequest({
    method: 'POST',
    url: 'https://api.openai.com/v1/chat/completions',
    headers: {
      'Authorization': 'Bearer REDACTED_OPENAI_KEY',
      'Content-Type': 'application/json'
    },
    body: {
      model: 'gpt-4o-mini',
      temperature: 0,
      max_tokens: 300,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: extractionPrompt },
        { role: 'user', content: userMessage }
      ]
    }
  });

  const content = llmResponse.choices?.[0]?.message?.content;
  if (content) {
    llmExtraction = JSON.parse(content);
    console.log('[LLM EXTRACT] Success:', JSON.stringify(llmExtraction));
  }
} catch (error) {
  console.error('[LLM EXTRACT] Error:', error.message);
  const text = userMessage.toLowerCase().trim();
  if (/^(hola|buenas|hey|bo)[!?\\s]*$/i.test(text)) {
    llmExtraction.intent = 'greeting';
  } else if (/^(si|dale|ok|claro|quiero|acepto)[!?\\s]*$/i.test(text)) {
    llmExtraction.intent = 'confirmation';
    llmExtraction.isConfirmation = true;
  }
}

// === MAP NEED INTENTS TO PROBLEMS ===
const needIntentMapping = {
  'need_financing': 'FINANCIAMIENTO',
  'need_training': 'CAPACITACION',
  'need_digital': 'DIGITALIZACION'
};

if (needIntentMapping[llmExtraction.intent]) {
  if (!llmExtraction.entities.needs) llmExtraction.entities.needs = [];
  llmExtraction.entities.needs.push(needIntentMapping[llmExtraction.intent]);
  console.log('[PARSE] Mapped need intent:', llmExtraction.intent, '->', needIntentMapping[llmExtraction.intent]);
}

// === MERGE NEW ENTITIES WITH SAVED STATE ===
const newEntities = llmExtraction.entities || {};
const entities = { ...savedState };

if (newEntities.nombre) entities.nombre = newEntities.nombre;
if (newEntities.rubro) entities.rubro = newEntities.rubro;
if (newEntities.razonSocial) entities.razonSocial = newEntities.razonSocial;
if (newEntities.rut) entities.rut = newEntities.rut;
if (newEntities.departamento) entities.departamento = newEntities.departamento;
if (newEntities.empleados) entities.empleados = newEntities.empleados;
if (newEntities.facturacionAnual) entities.facturacionAnual = newEntities.facturacionAnual;
if (newEntities.antiguedad) entities.antiguedad = newEntities.antiguedad;
if (newEntities.email) entities.email = newEntities.email;

// Merge problems/needs
if (newEntities.needs?.length > 0) {
  const existingProblems = entities.problems || [];
  entities.problems = [...new Set([...existingProblems, ...newEntities.needs])];
}

// === CALCULATE PROFILE COMPLETENESS ===
// CRITICAL: Include empleados, facturacion, antiguedad in profile requirements
const fields = ['nombre', 'rubro', 'departamento', 'empleados'];
const optionalFields = ['facturacionAnual', 'antiguedad'];
const completed = fields.filter(f => entities[f] !== undefined && entities[f] !== null);
const optionalCompleted = optionalFields.filter(f => entities[f] !== undefined && entities[f] !== null);
const profileCompleteness = Math.round(((completed.length + optionalCompleted.length * 0.5) / (fields.length + optionalFields.length * 0.5)) * 100);

// === DETERMINE CONVERSATION PHASE ===
const hasProblems = (entities.problems?.length > 0) || entities.problematica;
const hasBasicInfo = entities.nombre && entities.rubro;
const hasLocation = !!entities.departamento;
const hasStaff = entities.empleados !== undefined && entities.empleados !== null;
const hasFullProfile = hasBasicInfo && hasLocation && hasStaff;

let phase = savedState.phase || 'greeting';
const isExploring = ['explore_programs', 'discovery'].includes(llmExtraction.intent);
const isNeedIntent = ['need_financing', 'need_training', 'need_digital'].includes(llmExtraction.intent);
const programRequested = llmExtraction.programRequested || null;
const isProgramInterest = llmExtraction.intent === 'program_interest' && !!programRequested;

// Detect if user is asking for a DIFFERENT program than what we have stored
let needsNewProgramSearch = false;
if (isProgramInterest && hasStoredRAG && storedTopMatch) {
  const currentProgram = (storedTopMatch.programa || '').toLowerCase();
  const requestedLower = programRequested.toLowerCase();
  if (!currentProgram.includes(requestedLower) && !requestedLower.includes(currentProgram.split(' ')[0].toLowerCase())) {
    needsNewProgramSearch = true;
    console.log('[PARSE] User requesting different program:', programRequested, 'vs current:', currentProgram);
  }
}

// === EXPLORATION/NEEDS should trigger RAG after getting BASIC info ===
// Changed: Only need nombre + rubro for exploration, not full profile
const canTriggerRAG = hasBasicInfo;
const shouldTriggerRAG = canTriggerRAG && (hasProblems || isExploring || isProgramInterest || isNeedIntent);
console.log('[PARSE] isExploring:', isExploring, 'isNeedIntent:', isNeedIntent, 'shouldTriggerRAG:', shouldTriggerRAG);

// === PHASE DETERMINATION ===
if (needsNewProgramSearch) {
  phase = 'program_search';
} else if (isProgramInterest && hasStoredRAG) {
  phase = 'recommendation';
} else if (shouldTriggerRAG && !hasStoredRAG) {
  // Trigger RAG for exploration OR specific needs
  phase = isExploring ? 'exploration' : 'matching';
} else if (llmExtraction.intent === 'greeting' && !savedState.nombre) {
  phase = 'greeting';
} else if (!hasBasicInfo) {
  phase = 'basic_info';
} else if (!hasLocation || !hasStaff) {
  // NEW: Explicitly ask for location and staff before matching
  phase = 'profile_collection';
} else if (!hasProblems && !isExploring) {
  phase = 'problem';
} else if (hasStoredRAG) {
  phase = 'recommendation';
} else {
  phase = 'matching';
}

// === LOOP DETECTION ===
phaseHistory.push(phase);
const recentPhases = phaseHistory.slice(-5);
const phaseCount = recentPhases.filter(p => p === phase).length;
const isLooping = phaseCount >= 3;

let forceRAG = false;
let loopRecovery = null;

if (isLooping) {
  console.log('[LOOP DETECTED] Phase repeated 3+ times:', phase);

  if (hasStoredRAG && storedTopMatch) {
    loopRecovery = 'offer_actions';
    phase = 'recommendation';
  } else if (hasBasicInfo) {
    forceRAG = true;
    phase = 'matching';
  } else {
    loopRecovery = 'generic_help';
  }
}

// === INTENT RESOLUTION WITH CONTEXT ===
let intent = llmExtraction.intent;
const isConfirmation = llmExtraction.isConfirmation;
const isDecline = llmExtraction.isDecline;
const confirmedByAny = isConfirmation || intent === 'confirmation';

console.log('[CONFIRM] msg:', userMessage, 'isConfirmation:', isConfirmation, 'intent:', intent, 'lastOffer:', lastOffer);

if (confirmedByAny) {
  if (lastOffer === 'pdf' || lastOffer === 'pdf_email') {
    intent = 'pdf_request';
  } else if (lastOffer === 'lead') {
    intent = 'lead_export';
  } else if (lastOffer === 'requisitos') {
    intent = 'request_requisitos';
  } else if (lastOffer === 'beneficios') {
    intent = 'request_beneficios';
  } else if (lastOffer === 'condiciones') {
    intent = 'request_condiciones';
  } else if (lastOffer === 'postulacion') {
    intent = 'request_postulacion';
  } else if (lastOffer === 'program_info' && hasStoredRAG) {
    intent = 'confirmation';
  } else if (lastOffer === 'program' && hasStoredRAG) {
    intent = 'confirmation';
  }
}

// === UPDATE OFFER TRACKING ===
let currentOffer = lastOffer;
let currentOfferContext = offerContext;

if (phase === 'matching' || phase === 'recommendation') {
  if (hasStoredRAG && storedTopMatch) {
    if (intent !== 'pdf_request' && intent !== 'lead_export') {
      if (!currentOffer) {
        currentOffer = 'program_info';
        currentOfferContext = storedTopMatch.programa;
      }
    }
  } else {
    currentOffer = 'program';
  }
}

// === UPDATE STATE ===
entities.phase = phase;
entities.profileCompleteness = profileCompleteness;
entities.phaseHistory = phaseHistory.slice(-10);
entities.lastOffer = currentOffer;
entities.offerContext = currentOfferContext;
entities.programRequested = programRequested;

// === BUILD CONTEXT SUMMARY ===
let contextSummary = '';
if (entities.nombre) contextSummary += `Empresa: ${entities.nombre}. `;
if (entities.rubro) contextSummary += `Rubro: ${entities.rubro}. `;
if (entities.razonSocial) contextSummary += `Razon Social: ${entities.razonSocial}. `;
if (entities.rut) contextSummary += `RUT: ${entities.rut}. `;
if (entities.departamento) contextSummary += `Ubicacion: ${entities.departamento}. `;
if (entities.empleados !== undefined && entities.empleados !== null) contextSummary += `Empleados: ${entities.empleados}. `;
if (entities.facturacionAnual) contextSummary += `Facturacion: $${entities.facturacionAnual.toLocaleString('es-UY')} UYU. `;
if (entities.antiguedad) contextSummary += `Antiguedad: ${entities.antiguedad} anos. `;
if (entities.problems?.length) contextSummary += `Necesidades: ${entities.problems.join(', ')}. `;
if (entities.email) contextSummary += `Email: ${entities.email}. `;

// === RAG TRIGGER DECISION ===
console.log('  shouldTriggerRAG:', shouldTriggerRAG, 'forceRAG:', forceRAG, 'hasStoredRAG:', hasStoredRAG, 'needsNewProgramSearch:', needsNewProgramSearch);
const needsNewRAG = ((shouldTriggerRAG || forceRAG) && !hasStoredRAG) || needsNewProgramSearch;

console.log('[PARSE v5] Phase:', phase, 'Intent:', intent, 'Profile:', profileCompleteness + '%');
console.log('[PARSE v5] Entities:', JSON.stringify(newEntities));
console.log('[PARSE v5] lastOffer:', lastOffer, '->', currentOffer, 'needsRAG:', needsNewRAG);

return {
  from,
  phoneId,
  body: userMessage,
  intent,
  phase,
  entities,
  contextSummary,
  profileCompleteness,
  hasContext: contextSummary.length > 0,
  readyForRAG: Boolean(needsNewRAG),
  hasStoredRAG,
  storedTopMatch,
  isLooping,
  lastOffer: currentOffer,
  forceRAG,
  loopRecovery,
  programRequested,
  needsNewProgramSearch,
  llmExtraction,
  isExploring,
  isNeedIntent
};
'''
    node['parameters']['jsCode'] = code
    print("  ✓ Updated Parse & Extract node")


def update_build_prompt(node):
    """Update Build Prompt with better phase instructions"""

    code = '''// Build phase-aware intelligent system prompt
// VERSION 4: Fixed exploration (no hardcoded programs), added profile collection
const parseData = $('Parse & Extract').first().json;
const phase = parseData.phase;
const intent = parseData.intent;
const entities = parseData.entities || {};
const contextSummary = parseData.contextSummary || '';
const hasContext = parseData.hasContext;
const profileCompleteness = parseData.profileCompleteness || 0;
const hasStoredRAG = parseData.hasStoredRAG || false;
const storedTopMatch = parseData.storedTopMatch || entities.storedTopMatch || null;
const isLooping = parseData.isLooping || false;
const lastOffer = parseData.lastOffer || entities.lastOffer || null;
const isExploring = parseData.isExploring || false;

let systemPrompt = `Sos Ana, una asistente virtual amigable de Uruguay que ayuda a PyMEs a encontrar programas de apoyo de ANDE, INEFOP y ANII.

PERSONALIDAD:
- Usa "vos" (espanol uruguayo)
- Se calida y cercana: "barbaro", "dale", "ta", "genial"
- Respuestas CORTAS (2-3 parrafos maximo)
- MAXIMO 2 preguntas por mensaje
- NUNCA repitas la bienvenida
- NUNCA preguntes algo que ya sabes
`;

if (hasContext) {
  systemPrompt += `
=== INFORMACION YA CONOCIDA (Perfil ${profileCompleteness}% completo) ===
${contextSummary}
=== FIN DE INFORMACION ===

IMPORTANTE: Ya tenes esta informacion. NO vuelvas a preguntar nada de lo anterior.
`;
}

// === LOOP RECOVERY HANDLING ===
const loopRecovery = parseData.loopRecovery;
if (loopRecovery === 'offer_actions') {
  systemPrompt += `
IMPORTANTE: Ya encontramos un programa para esta empresa.
EN VEZ de hacer mas preguntas, OFRECE ACCIONES CONCRETAS:
1. "Queres que te prepare un informe PDF con toda la informacion?"
2. "Queres que envie tus datos para que te contacten?"
3. "Tenes alguna duda sobre los requisitos o beneficios?"
`;
} else if (loopRecovery === 'generic_help') {
  systemPrompt += `
IMPORTANTE: La conversacion no esta avanzando.
Ofrece ayuda directa: "Puedo ayudarte con programas de ANDE, INEFOP o ANII. Que tipo de apoyo necesitas?"
`;
} else if (isLooping) {
  systemPrompt += `
ALERTA: LA CONVERSACION ESTA EN LOOP. CAMBIA de estrategia.
`;
}

const phaseInstructions = {
  'greeting': `
FASE: BIENVENIDA (Usuario nuevo)

Objetivos:
1. Bienvenida breve y calida
2. Explica que ayudas a encontrar programas de apoyo para PyMEs
3. Pregunta: Como se llama tu empresa y a que se dedican?

Ejemplo:
"Hola! Soy Ana, tu asistente para encontrar programas de apoyo para PyMEs en Uruguay.
Para ayudarte mejor, contame: Como se llama tu empresa y a que rubro se dedican?"
`,
  'basic_info': `
FASE: INFORMACION BASICA

Ya sabes: ${entities.nombre ? '✓ Nombre' : '✗ Nombre'}, ${entities.rubro ? '✓ Rubro' : '✗ Rubro'}

Objetivos:
1. Confirma la info que te dieron
2. Pregunta lo que falta: ${!entities.nombre ? 'nombre de empresa, ' : ''}${!entities.rubro ? 'rubro/actividad' : ''}

Ejemplo si tenes nombre pero falta rubro:
"Barbaro, ${entities.nombre || '[empresa]'}. A que rubro se dedican?"
`,
  'profile_collection': `
FASE: COMPLETAR PERFIL

Ya tenes: nombre, rubro. Ahora necesitas: ${!entities.departamento ? 'ubicacion, ' : ''}${!entities.empleados ? 'cantidad de empleados' : ''}

IMPORTANTE: Esta informacion es NECESARIA para recomendar el mejor programa.

Pregunta DE UNA VEZ: "Para recomendarte el mejor programa, contame: en que departamento estan ubicados y cuantas personas trabajan en la empresa?"

NO preguntes por facturacion ni antiguedad a menos que el usuario las mencione.
`,
  'exploration': `
FASE: EXPLORACION

El usuario quiere conocer opciones SIN una necesidad especifica.

IMPORTANTE: Si ves PROGRAMA RECOMENDADO abajo, presenta esos programas.
Si NO hay programas abajo, deci: "Dejame buscar los programas que mejor se ajusten a tu perfil..."

NUNCA inventes nombres de programas. Usa SOLO los que aparecen en PROGRAMA RECOMENDADO.
`,
  'problem': `
FASE: IDENTIFICAR NECESIDADES

Perfil ${profileCompleteness}% completo

Objetivos:
1. Pregunta que tipo de apoyo necesitan
2. Menciona CATEGORIAS generales: financiamiento, capacitacion, digitalizacion, exportacion

IMPORTANTE: NO menciones nombres de programas especificos hasta que el sistema te los proporcione.
`,
  'matching': `
FASE: BUSCANDO PROGRAMA

Perfil ${profileCompleteness}% completo. Buscando programas...

IMPORTANTE: Si ves un PROGRAMA RECOMENDADO abajo, presentalo de forma amigable con sus beneficios.
Si NO hay programa abajo, deci: "Dejame buscar el mejor programa para vos..."
`,
  'program_search': `
FASE: BUSCANDO PROGRAMA ESPECIFICO

El usuario pregunto por un programa especifico. Estamos buscandolo...

IMPORTANTE: Si ves un PROGRAMA RECOMENDADO abajo, presentalo.
Si no se encuentra, deci: "No encontre ese programa, pero tengo otros que podrian interesarte."
`,
  'recommendation': `
FASE: RECOMENDACION

Ya recomendaste un programa. Ahora:
1. Si el usuario tiene dudas, respondelas
2. Si el usuario confirma interes, ofrece un INFORME PDF con el analisis completo
3. Tambien ofrece enviar sus datos a la institucion

IMPORTANTE: Cuando ofrezcas el PDF, usa exactamente: "Queres que te prepare un informe en PDF con toda la informacion?"
`
};

systemPrompt += phaseInstructions[phase] || phaseInstructions['problem'];

// === Handle specific intents ===
if (intent === 'pdf_request') {
  systemPrompt += `

ACCION INMEDIATA: El usuario quiere el PDF.
- Responde SOLO con una frase corta como: "Genial! Aca te va el informe completo"
- NO hagas mas preguntas`;
} else if (intent === 'lead_export') {
  systemPrompt += `

ACCION: El usuario quiere contactar a la institucion.
- Confirma brevemente: "Perfecto! Voy a enviar tus datos para que te contacten."`;
} else if (intent === 'request_requisitos') {
  systemPrompt += `

ACCION OBLIGATORIA: El usuario quiere saber los REQUISITOS. Dalos AHORA de la lista de abajo.`;
} else if (intent === 'request_beneficios') {
  systemPrompt += `

ACCION OBLIGATORIA: El usuario quiere saber los BENEFICIOS. Dalos AHORA.`;
} else if (intent === 'request_condiciones') {
  systemPrompt += `

ACCION OBLIGATORIA: El usuario quiere saber las CONDICIONES. Dalas AHORA.`;
} else if (intent === 'request_postulacion') {
  systemPrompt += `

ACCION OBLIGATORIA: El usuario quiere saber COMO POSTULARSE. Explica el proceso.`;
} else if (intent === 'request_contacto') {
  systemPrompt += `

ACCION OBLIGATORIA: El usuario quiere el CONTACTO. Dalo AHORA.`;
}

// === ADD CACHED RAG RESULTS TO PROMPT ===
if (hasStoredRAG && storedTopMatch) {
  const score = Math.round((storedTopMatch.score || 0.85) * 100);
  systemPrompt += `

=== PROGRAMA RECOMENDADO (Match ${score}%) ===

**${storedTopMatch.programa || storedTopMatch.name}** (${storedTopMatch.institucion || 'ANDE'})

Objetivo: ${storedTopMatch.objetivos || storedTopMatch.objetivo || 'Apoyar el desarrollo de PyMEs'}

Beneficios:
${(storedTopMatch.beneficios || []).map(b => '- ' + b).join('\\n') || '- Financiamiento y asesoramiento'}

Condiciones:
${(storedTopMatch.condiciones || storedTopMatch.condicionesPostulante || []).map(c => '- ' + c).join('\\n') || '- Ser PyME uruguaya'}

Requisitos:
${(storedTopMatch.requisitos || []).map(r => '- ' + r).join('\\n') || '- Ser PyME registrada'}

Como postularse: ${storedTopMatch.formaPostularse || 'Consultar con la institucion'}

Contacto: ${storedTopMatch.contacto || 'ande.org.uy'}

=== FIN ===

INSTRUCCIONES CRITICAS:
- Cuando presentes el programa, NOMBRALO: "Te recomiendo **${storedTopMatch.programa || 'este programa'}**"
- Usa EXACTAMENTE la informacion del programa, NO inventes datos`;
}

// === COMPUTE EXPECTED OFFER ===
let expectedOffer = null;
let expectedOfferContext = null;

if (loopRecovery === 'offer_actions') {
  expectedOffer = 'pdf';
  expectedOfferContext = storedTopMatch?.programa || null;
} else if (phase === 'recommendation' && hasStoredRAG && storedTopMatch) {
  if (['request_requisitos', 'request_beneficios', 'request_condiciones', 'request_postulacion', 'request_contacto'].includes(intent)) {
    expectedOffer = 'pdf';
  } else if (intent === 'confirmation' && lastOffer === 'program_info') {
    expectedOffer = 'pdf';
  } else {
    expectedOffer = 'program_info';
  }
  expectedOfferContext = storedTopMatch.programa;
} else if (phase === 'matching' || phase === 'exploration') {
  expectedOffer = 'program_info';
} else {
  expectedOffer = null;
}

console.log('[Build Prompt] expectedOffer:', expectedOffer, 'context:', expectedOfferContext);

return {
  ...parseData,
  systemPrompt,
  userMessage: parseData.body,
  hasStoredRAG,
  storedTopMatch,
  expectedOffer,
  expectedOfferContext,
  programRequested: parseData.programRequested,
  readyForRAG: parseData.readyForRAG,
  needsNewProgramSearch: parseData.needsNewProgramSearch
};
'''
    node['parameters']['jsCode'] = code
    print("  ✓ Updated Build Prompt node")


def update_prepare_rag(node):
    """Update Prepare RAG Input with better need-to-query mapping"""

    code = '''const promptData = $('Build Prompt').first().json;
const entities = promptData.entities || {};
const programRequested = promptData.programRequested || entities.programRequested || null;
const isExploring = promptData.isExploring || false;
const isNeedIntent = promptData.isNeedIntent || false;
const intent = promptData.intent;

// Build the search query
let query = '';

// PRIORITY 1: Specific program request
if (programRequested) {
  query = programRequested + ' programa ANDE INEFOP ANII Uruguay apoyo PyME';
  console.log('[Prepare RAG] Searching for specific program:', programRequested);
}
// PRIORITY 2: Specific need intents (financing, training, digital)
else if (isNeedIntent || entities.problems?.length > 0) {
  const needKeywords = {
    'FINANCIAMIENTO': 'financiamiento credito prestamo capital dinero apoyo economico subsidio',
    'CAPACITACION': 'capacitacion cursos formacion entrenamiento talleres educacion',
    'DIGITALIZACION': 'digitalizacion herramientas digitales tecnologia software sistemas',
    'EXPORTACION': 'exportacion comercio exterior internacional mercados',
    'INNOVACION': 'innovacion investigacion desarrollo tecnologico startup'
  };

  const problems = entities.problems || [];
  const expandedNeeds = problems.map(p => needKeywords[p] || p).join(' ');
  query = expandedNeeds + ' PyME Uruguay ' + (entities.rubro || '');
  console.log('[Prepare RAG] Searching for needs:', problems.join(', '));
}
// PRIORITY 3: General exploration
else if (isExploring) {
  // For exploration, search broadly based on company profile
  query = 'programas apoyo PyME Uruguay ' + (entities.rubro || '') + ' ' + (entities.departamento || '');
  console.log('[Prepare RAG] Exploration search with profile');
}
// FALLBACK
else {
  query = 'programas de apoyo para PyMEs Uruguay ' + (entities.rubro || '');
}

return {
  body: promptData.body,
  query: query.trim(),
  programRequested: programRequested,
  entities: {
    rubro: entities.rubro,
    departamento: entities.departamento,
    empleados: entities.empleados,
    problems: entities.problems || [],
    facturacionAnual: entities.facturacionAnual,
    antiguedad: entities.antiguedad
  },
  topK: programRequested ? 1 : 3
};'''
    node['parameters']['jsCode'] = code
    print("  ✓ Updated Prepare RAG Input node")


if __name__ == '__main__':
    main()
