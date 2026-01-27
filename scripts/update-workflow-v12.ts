/**
 * VERSION 12: Comprehensive Data Quality Improvements
 *
 * Changes:
 * 1. Separate Contact Name from Company Name in extraction
 * 2. Add new fields: razonSocial, rut, email, antiguedad, facturacionAnual
 * 3. Save the recommended program name to Airtable
 * 4. Add Status field for lead tracking
 * 5. Add lead qualification phase to collect RUT/email before export
 */

import * as fs from 'fs';

// Read current workflow
const workflowPath = 'workflows/whatsapp-conversational.workflow.json';
const workflow = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));

// ============================================
// 1. UPDATE PARSE & EXTRACT NODE
// ============================================
const parseNode = workflow.nodes.find((n: any) => n.id === 'parse');
if (parseNode) {
  parseNode.parameters.jsCode = `// Parse & Extract - VERSION 12: Contact Name vs Company Name + Full Data Capture
// Key changes from v11:
// 1. Separate "contactName" (person) from "nombre" (business)
// 2. Better extraction rules for personal names
// 3. Capture all fields needed for ANDE/ANII submission
// 4. Track recommended program name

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

// === LLM EXTRACTION PROMPT - VERSION 12: Contact Name + Company Name ===
let contextInfo = '';
if (lastOffer) {
  const offerDescriptions = {
    'pdf': 'Ana ofreció enviar un informe con información del programa',
    'requisitos': 'Ana preguntó si quiere saber los REQUISITOS del programa',
    'beneficios': 'Ana preguntó si quiere saber los BENEFICIOS del programa',
    'lead': 'Ana ofreció enviar los datos a la institución',
    'program_info': 'Ana presentó un programa y preguntó si quiere más información',
    'program': 'Ana está buscando un programa'
  };
  contextInfo = \`\\n\\nCONTEXTO IMPORTANTE: \${offerDescriptions[lastOffer] || 'Ana hizo una oferta'}.
Si el usuario responde afirmativamente (si, sí, dale, ok, claro, quiero, quiero saber, me interesa, etc), detectá:
- isConfirmation: true
- intent: según lastOffer (\${lastOffer})\`;
}

const extractionPrompt = \`Sos un extractor de entidades para Ana, asistente de PyMEs uruguayas.
Analizá el mensaje y extraé información en JSON.\${contextInfo}

REGLAS DE EXTRACCIÓN - MUY IMPORTANTE:

1. NOMBRE DE CONTACTO (contactName):
   - Extraer el NOMBRE DE LA PERSONA que escribe
   - "Soy Martin" → contactName: "Martin"
   - "Me llamo Laura" → contactName: "Laura"
   - "Soy Roberto" → contactName: "Roberto"
   - Si dice "Soy ingeniero" sin nombre → contactName: null (ingeniero es profesión, no nombre)

2. NOMBRE DE EMPRESA (nombre):
   - El nombre comercial o descripción del negocio
   - "tengo un almacén" → nombre: "Almacén"
   - "mi empresa se llama TechUY" → nombre: "TechUY"
   - "emprendimiento de delivery ecológico" → nombre: "Delivery Ecológico"
   - "empresa de alimentos, hacemos mermeladas" → nombre: "Empresa de Mermeladas"
   - "startup de tecnología, software de IA" → nombre: "Startup de IA"
   - "comercio de ropa" → nombre: "Comercio de Ropa"
   - "ferretería" → nombre: "Ferretería"
   - "restaurante familiar" → nombre: "Restaurante Familiar"
   - "panadería artesanal" → nombre: "Panadería Artesanal"
   - NUNCA usar "negocio" como nombre genérico

3. RAZÓN SOCIAL (razonSocial):
   - Nombre legal completo si lo mencionan
   - "SRL", "SA", "SAS" al final indica razón social
   - Ej: "Helados Jorge SRL"

4. RUT (rut):
   - 12 dígitos, a veces con guiones
   - Ej: "219999990019", "21-999999-001-9"

5. EMAIL (email):
   - Correo electrónico válido

RUBROS: tecnología, energía, alimentos, comercio, servicios, agro, construcción, transporte, salud, educación, turismo, industria, startup, innovación, otro

DEPARTAMENTOS: Montevideo, Canelones, Maldonado, Salto, Colonia, Paysandú, Rivera, Tacuarembó, Rocha, Florida, Durazno, Artigas, Cerro Largo, Flores, Lavalleja, Río Negro, San José, Soriano, Treinta y Tres

NECESIDADES (solo si EXPLÍCITAMENTE mencionan):
- FINANCIAMIENTO: crédito, préstamo, capital, plata, fondos, inversión, capital semilla
- CAPACITACION: cursos, talleres, formación, aprender
- DIGITALIZACION: software, sistema, tecnología, herramientas digitales
- EXPORTACION: exportar, mercado internacional, vender afuera
- INNOVACION: desarrollar producto nuevo, I+D, innovar
- PATENTES: patentar, registrar invención, propiedad intelectual, marca, proteger invención
- DEUDAS: deudas, clearing, refinanciar, sobreendeudado
- FORMALIZACION: habilitar, RUNAEV, bromatología, registro sanitario, habilitación

INTENTS: greeting, company_info, problem_statement, pdf_request, lead_export, request_requisitos, request_beneficios, request_condiciones, request_postulacion, request_contacto, confirmation, decline, question, conversation

Respondé SOLO JSON válido:
{
  "entities": {
    "contactName": null,
    "nombre": null,
    "razonSocial": null,
    "rut": null,
    "rubro": null,
    "departamento": null,
    "empleados": null,
    "facturacionAnual": null,
    "antiguedad": null,
    "email": null,
    "needs": []
  },
  "intent": "conversation",
  "isConfirmation": false,
  "isDecline": false
}\`;

// === CALL LLM FOR EXTRACTION ===
let llmExtraction = {
  entities: {},
  intent: 'conversation',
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
      max_tokens: 500,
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
    console.log('[LLM EXTRACT v12] Success:', JSON.stringify(llmExtraction));
  }
} catch (error) {
  console.error('[LLM EXTRACT] Error:', error.message);
  const text = userMessage.toLowerCase().trim();
  if (/^(hola|buenas|hey|bo)[!?\\s]*$/i.test(text)) {
    llmExtraction.intent = 'greeting';
  } else if (/^(s[íi]|dale|ok|claro|quiero|acepto|me interesa|quiero saber|si quiero)[!?\\s.,]*$/i.test(text)) {
    llmExtraction.intent = 'confirmation';
    llmExtraction.isConfirmation = true;
  } else if (/^(no|nop|después|luego|ahora no)[!?\\s]*$/i.test(text)) {
    llmExtraction.intent = 'decline';
    llmExtraction.isDecline = true;
  }
}

// === MERGE NEW ENTITIES WITH SAVED STATE ===
const newEntities = llmExtraction.entities || {};
const entities = { ...savedState };

// VERSION 12: Separate contact name from company name
if (newEntities.contactName) entities.contactName = newEntities.contactName;
if (newEntities.nombre) entities.nombre = newEntities.nombre;
if (newEntities.razonSocial) entities.razonSocial = newEntities.razonSocial;
if (newEntities.rut) entities.rut = newEntities.rut;
if (newEntities.rubro) entities.rubro = newEntities.rubro;
if (newEntities.departamento) entities.departamento = newEntities.departamento;
if (newEntities.empleados) entities.empleados = newEntities.empleados;
if (newEntities.facturacionAnual) entities.facturacionAnual = newEntities.facturacionAnual;
if (newEntities.antiguedad !== undefined && newEntities.antiguedad !== null) entities.antiguedad = newEntities.antiguedad;
if (newEntities.email) entities.email = newEntities.email;

// Only add EXPLICIT needs, don't infer from rubro
if (newEntities.needs?.length > 0) {
  const existingProblems = entities.problems || [];
  entities.problems = [...new Set([...existingProblems, ...newEntities.needs])];
}

// === VERSION 12: SMARTER QUALIFICATION (same as v11) ===
const SPECIFIC_NEEDS = ['PATENTES', 'DEUDAS', 'FORMALIZACION', 'PROPIEDAD_INTELECTUAL'];
const GENERIC_NEEDS = ['FINANCIAMIENTO', 'CAPACITACION', 'DIGITALIZACION', 'EXPORTACION', 'INNOVACION'];

const currentProblems = entities.problems || [];
const hasSpecificNeed = currentProblems.some(p => SPECIFIC_NEEDS.includes(p));
const hasGenericNeed = currentProblems.some(p => GENERIC_NEEDS.includes(p));
const hasProblems = currentProblems.length > 0 || entities.problematica;

// Core fields check
const coreQualificationFields = {
  nombre: !!entities.nombre,
  rubro: !!entities.rubro,
  empleados: !!entities.empleados,
  departamento: !!entities.departamento,
  antiguedad: entities.antiguedad !== undefined && entities.antiguedad !== null,
  facturacionAnual: !!entities.facturacionAnual
};
const coreFieldsCompleted = Object.values(coreQualificationFields).filter(Boolean).length;

// Essential fields (minimum for any recommendation)
const hasEssentialFields = entities.rubro && (entities.empleados || entities.departamento);

// Lead qualification fields (needed for lead export)
const leadQualificationFields = {
  razonSocial: !!entities.razonSocial,
  rut: !!entities.rut,
  email: !!entities.email
};
const hasLeadFields = entities.rut || entities.email;

const profileCompleteness = Math.round(((coreFieldsCompleted + (hasProblems ? 1 : 0)) / 7) * 100);

// === QUALIFICATION RULES ===
let hasMinimumQualification = false;

if (hasSpecificNeed && hasEssentialFields && coreFieldsCompleted >= 3) {
  hasMinimumQualification = true;
  console.log('[QUALIFY v12] Fast-track: specific need with 3+ fields');
} else if (hasGenericNeed && coreFieldsCompleted >= 4) {
  hasMinimumQualification = true;
  console.log('[QUALIFY v12] Standard: generic need with 4+ fields');
} else if (hasProblems && coreFieldsCompleted >= 4) {
  hasMinimumQualification = true;
  console.log('[QUALIFY v12] Fallback: any need with 4+ fields');
}

const hasBasicInfo = entities.nombre || entities.rubro;

// === DETERMINE CONVERSATION PHASE - VERSION 12 ===
let phase = savedState.phase || 'greeting';
let needsLeadQualification = false;

// Check if this is a lead export attempt without required info
const isLeadExportAttempt = llmExtraction.intent === 'lead_export' ||
  (llmExtraction.isConfirmation && lastOffer === 'lead');

if (isLeadExportAttempt && !hasLeadFields) {
  needsLeadQualification = true;
  phase = 'lead_qualification';
} else if (hasMinimumQualification && !hasStoredRAG) {
  phase = 'matching';
} else if (llmExtraction.intent === 'greeting' && !savedState.nombre) {
  phase = 'greeting';
} else if (!entities.rubro) {
  phase = 'basic_info';
} else if (!entities.empleados && !entities.departamento) {
  phase = 'qualification';
} else if (!hasProblems) {
  phase = 'problem';
} else if (hasStoredRAG) {
  phase = 'recommendation';
} else if (hasMinimumQualification) {
  phase = 'matching';
} else {
  phase = 'qualification';
}

// === LOOP DETECTION ===
phaseHistory.push(phase);
const recentPhases = phaseHistory.slice(-5);
const phaseCount = recentPhases.filter(p => p === phase).length;
const isLooping = phaseCount >= 3;

let forceRAG = false;
let loopRecovery = null;

if (isLooping && phase !== 'lead_qualification') {
  console.log('[LOOP DETECTED] Phase repeated 3+ times:', phase);

  if (hasStoredRAG && storedTopMatch) {
    loopRecovery = 'offer_pdf';
    phase = 'recommendation';
  } else if (hasBasicInfo && hasProblems && coreFieldsCompleted >= 2) {
    forceRAG = true;
    phase = 'matching';
    console.log('[LOOP RECOVERY] Forcing RAG with 2+ fields');
  } else {
    loopRecovery = 'generic_help';
  }
}

// === INTENT RESOLUTION WITH CONTEXT ===
let intent = llmExtraction.intent;
const isConfirmation = llmExtraction.isConfirmation;
const isDecline = llmExtraction.isDecline;

const confirmedByAny = isConfirmation || intent === 'confirmation';
const msgLower = userMessage.toLowerCase().trim();
const looksLikeConfirmation = /^(s[íi]|dale|ok|claro|quiero|acepto|me interesa|quiero saber|si quiero)[!?\\s.,]*$/i.test(msgLower);

console.log('[CONFIRM] msg:', userMessage, 'isConfirmation:', isConfirmation, 'looksLikeConfirmation:', looksLikeConfirmation, 'lastOffer:', lastOffer);

if (confirmedByAny || looksLikeConfirmation) {
  if (lastOffer === 'pdf') {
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
  } else if ((lastOffer === 'program_info' || lastOffer === 'program') && hasStoredRAG) {
    intent = 'pdf_request';
  }
  console.log('[INTENT RESOLVED] Confirmation + lastOffer=' + lastOffer + ' -> ' + intent);
}

// Override intent if we need lead qualification
if (needsLeadQualification) {
  intent = 'need_lead_info';
}

// === UPDATE OFFER TRACKING ===
let currentOffer = null;
let currentOfferContext = null;

if (intent !== 'pdf_request' && intent !== 'lead_export') {
  currentOffer = lastOffer;
  currentOfferContext = offerContext;
}

// === UPDATE STATE ===
entities.phase = phase;
entities.profileCompleteness = profileCompleteness;
entities.phaseHistory = phaseHistory.slice(-10);
entities.lastOffer = currentOffer;
entities.offerContext = currentOfferContext;
entities.fieldsCompleted = coreFieldsCompleted;

// === BUILD CONTEXT SUMMARY ===
let contextSummary = '';
if (entities.contactName) contextSummary += \`Contacto: \${entities.contactName}. \`;
if (entities.nombre) contextSummary += \`Empresa: \${entities.nombre}. \`;
if (entities.razonSocial) contextSummary += \`Razón Social: \${entities.razonSocial}. \`;
if (entities.rut) contextSummary += \`RUT: \${entities.rut}. \`;
if (entities.email) contextSummary += \`Email: \${entities.email}. \`;
if (entities.rubro) contextSummary += \`Rubro: \${entities.rubro}. \`;
if (entities.departamento) contextSummary += \`Ubicación: \${entities.departamento}. \`;
if (entities.empleados) contextSummary += \`Empleados: \${entities.empleados}. \`;
if (entities.antiguedad !== undefined && entities.antiguedad !== null) contextSummary += \`Antigüedad: \${entities.antiguedad} años. \`;
if (entities.facturacionAnual) contextSummary += \`Facturación anual: \${entities.facturacionAnual}. \`;
if (entities.problems?.length) contextSummary += \`Necesidades: \${entities.problems.join(', ')}. \`;

// === RAG TRIGGER DECISION ===
const needsNewRAG = ((hasMinimumQualification || forceRAG) && !hasStoredRAG);

console.log('[PARSE v12] Phase:', phase, 'Intent:', intent, 'Profile:', profileCompleteness + '%', 'CoreFields:', coreFieldsCompleted);
console.log('[PARSE v12] ContactName:', entities.contactName, 'CompanyName:', entities.nombre);
console.log('[PARSE v12] needsRAG:', needsNewRAG, 'needsLeadQualification:', needsLeadQualification);

return {
  from,
  phoneId,
  body: userMessage,
  intent,
  phase,
  entities,
  contextSummary,
  profileCompleteness,
  fieldsCompleted: coreFieldsCompleted,
  hasContext: contextSummary.length > 0,
  readyForRAG: needsNewRAG,
  hasStoredRAG,
  storedTopMatch,
  isLooping,
  lastOffer: currentOffer,
  forceRAG,
  loopRecovery,
  llmExtraction,
  needsLeadQualification,
  coreQualificationFields,
  leadQualificationFields,
  hasSpecificNeed,
  hasGenericNeed,
  hasLeadFields
};
`;
  console.log('✅ Updated Parse & Extract node to VERSION 12');
}

// ============================================
// 2. UPDATE SAVE TO AIRTABLE NODE
// ============================================
const saveNode = workflow.nodes.find((n: any) => n.name === 'Save to Airtable');
if (saveNode) {
  saveNode.parameters.jsCode = `// Save Company and Match to Airtable - VERSION 12
// Now saves: Contact Name, Razon Social, RUT, Email, Antiguedad, Status, Programa Recomendado
const formatData = $('Format Recommendation').first().json;
const parseData = $('Parse & Extract').first().json;
const entities = formatData.entities || {};
const topMatch = formatData.topMatch;
const phoneId = parseData.phoneId;

const AIRTABLE_API_KEY = 'REDACTED_AIRTABLE_PAT';
const AIRTABLE_BASE_ID = 'appzH0U7PdLfJBmKr';
const headers = { 'Authorization': \`Bearer \${AIRTABLE_API_KEY}\`, 'Content-Type': 'application/json' };

// Map problems to Spanish descriptions
const problemMapping = {
  'FINANCIAMIENTO': 'Falta de acceso a financiamiento',
  'CAPACITACION': 'Capacitación',
  'DIGITALIZACION': 'Digitalización',
  'EXPORTACION': 'Exportación',
  'INNOVACION': 'Innovación',
  'PATENTES': 'Patentes/Propiedad Intelectual',
  'DEUDAS': 'Problemas de deudas',
  'FORMALIZACION': 'Formalización/Habilitación'
};
const mappedProblems = (entities.problems || []).map(p => problemMapping[p]).filter(Boolean);

// Map billing range
let billing = null;
if (entities.facturacionAnual) {
  const f = entities.facturacionAnual;
  if (f < 500000) billing = '0-500k';
  else if (f < 1000000) billing = '500k-1M';
  else if (f < 5000000) billing = '1M-5M';
  else billing = '5M+';
}

let companyId = null;
let airtableSaved = false;

try {
  // Search for existing company by phone
  const searchResp = await this.helpers.httpRequest({
    method: 'GET',
    url: \`https://api.airtable.com/v0/\${AIRTABLE_BASE_ID}/Companies\`,
    qs: { filterByFormula: \`{Phone}='\${phoneId}'\` },
    headers
  });

  // Build company fields - VERSION 12 with all new fields
  const companyFields = {
    Nombre: entities.nombre || 'Sin nombre',
    Rubro: entities.rubro || '',
    ...(entities.contactName && { 'Contact Name': entities.contactName }),
    ...(entities.razonSocial && { 'Razon Social': entities.razonSocial }),
    ...(entities.rut && { 'RUT': entities.rut }),
    ...(entities.email && { 'Email': entities.email }),
    ...(entities.departamento && { Departamento: entities.departamento }),
    ...(entities.empleados && { Empleados: entities.empleados }),
    ...(entities.antiguedad !== undefined && { Antiguedad: entities.antiguedad }),
    ...(billing && { Billing: billing }),
    ...(mappedProblems.length > 0 && { 'Identified Problems': mappedProblems }),
    // VERSION 12: Save recommended program name
    ...(topMatch?.programa && { 'Programa Recomendado': topMatch.programa }),
    // Set status based on context
    Status: topMatch ? 'Matched' : 'Lead'
  };

  if (searchResp.records && searchResp.records.length > 0) {
    // Update existing company
    companyId = searchResp.records[0].id;
    await this.helpers.httpRequest({
      method: 'PATCH',
      url: \`https://api.airtable.com/v0/\${AIRTABLE_BASE_ID}/Companies/\${companyId}\`,
      headers,
      body: { fields: companyFields }
    });
    console.log('[AIRTABLE v12] Updated company:', companyId);
  } else {
    // Create new company
    companyFields.Phone = phoneId;
    const createResp = await this.helpers.httpRequest({
      method: 'POST',
      url: \`https://api.airtable.com/v0/\${AIRTABLE_BASE_ID}/Companies\`,
      headers,
      body: { fields: companyFields }
    });
    companyId = createResp.id;
    console.log('[AIRTABLE v12] Created company:', companyId);
  }

  // Create match record if we have a program match
  if (topMatch && companyId) {
    const progResp = await this.helpers.httpRequest({
      method: 'GET',
      url: \`https://api.airtable.com/v0/\${AIRTABLE_BASE_ID}/Programs\`,
      qs: { filterByFormula: \`FIND('\${topMatch.programa}',{Programa})>0\` },
      headers
    });

    if (progResp.records && progResp.records.length > 0) {
      const programId = progResp.records[0].id;
      const score = topMatch.score > 1 ? topMatch.score : Math.round(topMatch.score * 100);

      await this.helpers.httpRequest({
        method: 'POST',
        url: \`https://api.airtable.com/v0/\${AIRTABLE_BASE_ID}/Matches\`,
        headers,
        body: {
          fields: {
            Company: [companyId],
            Program: [programId],
            Score: score,
            Status: 'Nuevo'
          }
        }
      });
      console.log('[AIRTABLE v12] Created match for program:', topMatch.programa);
    }
  }
  airtableSaved = true;
} catch (error) {
  console.error('[AIRTABLE v12] Error:', error.message);
}

return { ...formatData, airtableSaved, companyId };`;
  console.log('✅ Updated Save to Airtable node to VERSION 12');
}

// ============================================
// 3. UPDATE SAVE COMPANY (NO RAG) NODE
// ============================================
const saveNoRagNode = workflow.nodes.find((n: any) => n.name === 'Save Company (No RAG)');
if (saveNoRagNode) {
  saveNoRagNode.parameters.jsCode = `// Save Company WITHOUT Match - VERSION 12
// Saves lead even without program recommendation
const parseData = $('Parse & Extract').first().json;
const entities = parseData.entities || {};
const phoneId = parseData.phoneId;

const AIRTABLE_API_KEY = 'REDACTED_AIRTABLE_PAT';
const AIRTABLE_BASE_ID = 'appzH0U7PdLfJBmKr';
const headers = { 'Authorization': \`Bearer \${AIRTABLE_API_KEY}\`, 'Content-Type': 'application/json' };

const problemMapping = {
  'FINANCIAMIENTO': 'Falta de acceso a financiamiento',
  'CAPACITACION': 'Capacitación',
  'DIGITALIZACION': 'Digitalización',
  'EXPORTACION': 'Exportación',
  'INNOVACION': 'Innovación',
  'PATENTES': 'Patentes/Propiedad Intelectual',
  'DEUDAS': 'Problemas de deudas',
  'FORMALIZACION': 'Formalización/Habilitación'
};
const mappedProblems = (entities.problems || []).map(p => problemMapping[p]).filter(Boolean);

let billing = null;
if (entities.facturacionAnual) {
  const f = entities.facturacionAnual;
  if (f < 500000) billing = '0-500k';
  else if (f < 1000000) billing = '500k-1M';
  else if (f < 5000000) billing = '1M-5M';
  else billing = '5M+';
}

let companyId = null;
let airtableSaved = false;

try {
  const searchResp = await this.helpers.httpRequest({
    method: 'GET',
    url: \`https://api.airtable.com/v0/\${AIRTABLE_BASE_ID}/Companies\`,
    qs: { filterByFormula: \`{Phone}='\${phoneId}'\` },
    headers
  });

  const companyFields = {
    Nombre: entities.nombre || 'Sin nombre',
    Rubro: entities.rubro || '',
    ...(entities.contactName && { 'Contact Name': entities.contactName }),
    ...(entities.razonSocial && { 'Razon Social': entities.razonSocial }),
    ...(entities.rut && { 'RUT': entities.rut }),
    ...(entities.email && { 'Email': entities.email }),
    ...(entities.departamento && { Departamento: entities.departamento }),
    ...(entities.empleados && { Empleados: entities.empleados }),
    ...(entities.antiguedad !== undefined && { Antiguedad: entities.antiguedad }),
    ...(billing && { Billing: billing }),
    ...(mappedProblems.length > 0 && { 'Identified Problems': mappedProblems }),
    Status: 'Lead'
  };

  if (searchResp.records && searchResp.records.length > 0) {
    companyId = searchResp.records[0].id;
    await this.helpers.httpRequest({
      method: 'PATCH',
      url: \`https://api.airtable.com/v0/\${AIRTABLE_BASE_ID}/Companies/\${companyId}\`,
      headers,
      body: { fields: companyFields }
    });
  } else {
    companyFields.Phone = phoneId;
    const createResp = await this.helpers.httpRequest({
      method: 'POST',
      url: \`https://api.airtable.com/v0/\${AIRTABLE_BASE_ID}/Companies\`,
      headers,
      body: { fields: companyFields }
    });
    companyId = createResp.id;
  }
  airtableSaved = true;
} catch (error) {
  console.error('[AIRTABLE v12 NoRAG] Error:', error.message);
}

return { ...parseData, airtableSaved, companyId };`;
  console.log('✅ Updated Save Company (No RAG) node to VERSION 12');
}

// ============================================
// 4. UPDATE BUILD PROMPT NODE - Add lead qualification phase
// ============================================
const promptNode = workflow.nodes.find((n: any) => n.id === 'prompt');
if (promptNode) {
  let code = promptNode.parameters.jsCode;

  // Update version marker
  code = code.replace(/Build Prompt - VERSION \d+/g, 'Build Prompt - VERSION 12');

  // Add lead_qualification phase if not present
  if (!code.includes("'lead_qualification'")) {
    // Find the phase instructions object and add lead_qualification
    const phaseInstructionsMatch = code.match(/const phaseInstructions = \{([^}]+)\};/s);
    if (phaseInstructionsMatch) {
      const oldPhaseInstructions = phaseInstructionsMatch[0];
      const newPhaseInstructions = oldPhaseInstructions.replace(
        /const phaseInstructions = \{/,
        `const phaseInstructions = {
  'lead_qualification': \`📋 FASE: DATOS PARA POSTULACIÓN

Para enviarte la información a \${topProgram || 'la institución'}, necesito algunos datos adicionales.

PREGUNTÁ por los datos que faltan:
\${!entities.rut ? '- RUT de la empresa (12 dígitos)' : ''}
\${!entities.email ? '- Email de contacto' : ''}
\${!entities.razonSocial ? '- Razón social (nombre legal de la empresa)' : ''}

EJEMPLO:
"Para completar tu solicitud, necesito el RUT de la empresa y un email de contacto. ¿Me los podés pasar?"

Sé amable y explicá que estos datos son necesarios para que ANDE/ANII pueda contactarlos.\`,
`
      );
      code = code.replace(oldPhaseInstructions, newPhaseInstructions);
    }
  }

  promptNode.parameters.jsCode = code;
  console.log('✅ Updated Build Prompt node to VERSION 12');
}

// ============================================
// SAVE UPDATED WORKFLOW
// ============================================
fs.writeFileSync(workflowPath, JSON.stringify(workflow, null, 2));
console.log('');
console.log('✅ Workflow saved to', workflowPath);
console.log('');
console.log('='.repeat(60));
console.log('VERSION 12 CHANGES SUMMARY');
console.log('='.repeat(60));
console.log('');
console.log('1. EXTRACTION (Parse & Extract):');
console.log('   - Separate contactName (person) from nombre (business)');
console.log('   - Better extraction rules for personal names');
console.log('   - Examples: "Soy Martin" → contactName: "Martin"');
console.log('');
console.log('2. AIRTABLE SAVE:');
console.log('   - New fields: Contact Name, Razon Social, RUT, Email, Antiguedad');
console.log('   - Saves Programa Recomendado (the matched program)');
console.log('   - Saves Status (Lead/Matched)');
console.log('');
console.log('3. LEAD QUALIFICATION PHASE:');
console.log('   - When user wants to submit, Ana asks for RUT/email if missing');
console.log('   - These are required for ANDE/ANII to process applications');
console.log('');
console.log('='.repeat(60));
console.log('NEXT STEPS:');
console.log('='.repeat(60));
console.log('');
console.log('1. Add new fields to Airtable Companies table:');
console.log('   - Contact Name (Single line text)');
console.log('   - Razon Social (Single line text)');
console.log('   - RUT (Single line text)');
console.log('   - Email (Email)');
console.log('   - Antiguedad (Number)');
console.log('   - Programa Recomendado (Single line text)');
console.log('   - Status (Single select: Lead, Matched, Submitted, Approved)');
console.log('');
console.log('2. Deploy workflow to n8n:');
console.log('   docker cp workflows/whatsapp-conversational.workflow.json ana-n8n:/data/');
console.log('   Then import via n8n API or restart n8n');
console.log('');
