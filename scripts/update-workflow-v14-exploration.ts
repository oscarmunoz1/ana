/**
 * VERSION 14: Early Save + Exploration Support
 *
 * Two key changes:
 * 1. Add "Save Company Always" node EARLY in flow (after Parse & Extract)
 *    - Guarantees data capture before any branching
 *    - No path can skip saving
 *
 * 2. Support exploratory users who don't have a specific problem
 *    - New intent: explore_programs
 *    - RAG triggers with nombre + rubro (no problem required)
 *    - Ana presents 3 matching programs
 */

import * as fs from 'fs';

const workflowPath = 'workflows/whatsapp-conversational.workflow.json';
const workflow = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));

console.log('=== VERSION 14: Early Save + Exploration Support ===\n');

// ============================================
// 1. ADD "Save Company Always" NODE
// ============================================
const saveCompanyAlwaysNode = {
  "id": "save-company-always",
  "name": "Save Company Always",
  "type": "n8n-nodes-base.code",
  "typeVersion": 2,
  "position": [580, 300], // After Parse & Extract, before Save Session
  "parameters": {
    "jsCode": `// Save Company Always - VERSION 14
// MUST save: Captures data IMMEDIATELY, before any branching
// This ensures no data is lost even if GPT/RAG fails

const parseData = $input.first().json;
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

let companyId = null;
let airtableSaved = false;

// Robust save function - removes unknown fields and retries
async function robustSave(existingId, fields) {
  try {
    if (existingId) {
      await this.helpers.httpRequest({
        method: 'PATCH',
        url: \`https://api.airtable.com/v0/\${AIRTABLE_BASE_ID}/Companies/\${existingId}\`,
        headers,
        body: { fields }
      });
      return existingId;
    } else {
      const resp = await this.helpers.httpRequest({
        method: 'POST',
        url: \`https://api.airtable.com/v0/\${AIRTABLE_BASE_ID}/Companies\`,
        headers,
        body: { fields }
      });
      return resp.id;
    }
  } catch (error) {
    if (error.message?.includes('UNKNOWN_FIELD_NAME')) {
      const match = error.message.match(/Unknown field name: "([^"]+)"/);
      if (match) {
        const badField = match[1];
        console.log('[SAVE-ALWAYS] Skipping unknown field:', badField);
        delete fields[badField];
        return robustSave.call(this, existingId, fields);
      }
    }
    throw error;
  }
}

try {
  // Search for existing record by phone
  const searchResp = await this.helpers.httpRequest({
    method: 'GET',
    url: \`https://api.airtable.com/v0/\${AIRTABLE_BASE_ID}/Companies\`,
    qs: { filterByFormula: \`{Phone}='\${phoneId}'\` },
    headers
  });

  // Build fields - include ALL extracted data
  const fields = {
    // Core fields
    Nombre: entities.nombre || 'Sin nombre',
    Rubro: entities.rubro || '',

    // Location & Size
    ...(entities.departamento && { Departamento: entities.departamento }),
    ...(entities.empleados && { Empleados: parseInt(entities.empleados) || entities.empleados }),

    // Business details
    ...(entities.facturacionAnual && { 'Facturacion Anual': parseInt(entities.facturacionAnual) || entities.facturacionAnual }),
    ...(entities.antiguedad && { Antiguedad: parseInt(entities.antiguedad) || entities.antiguedad }),

    // Legal/Contact info
    ...(entities.rut && { RUT: entities.rut }),
    ...(entities.razonSocial && { 'Razon Social': entities.razonSocial }),
    ...(entities.contactName && { 'Contact Name': entities.contactName }),
    ...(entities.email && { Email: entities.email }),

    // Problems (without program - that comes later)
    ...(mappedProblems.length > 0 && { 'Identified Problems': mappedProblems }),

    // Initial status - will be updated to 'Matched' after RAG
    Status: 'Lead'
  };

  // Only set Phone on new records
  if (!searchResp.records?.length) {
    fields.Phone = phoneId;
  }

  const existingId = searchResp.records?.[0]?.id || null;
  companyId = await robustSave.call(this, existingId, fields);
  airtableSaved = true;
  console.log('[SAVE-ALWAYS v14] Company saved EARLY:', companyId, 'Fields:', Object.keys(fields).join(', '));

} catch (error) {
  console.error('[SAVE-ALWAYS v14] Error:', error.message);
}

// Pass through all data plus save status
return { ...parseData, companyId, airtableSaved };`
  }
};

// Check if node already exists
const existingNode = workflow.nodes.find((n: any) => n.id === 'save-company-always');
if (existingNode) {
  // Update existing node
  Object.assign(existingNode, saveCompanyAlwaysNode);
  console.log('✅ Updated existing Save Company Always node');
} else {
  // Add new node
  workflow.nodes.push(saveCompanyAlwaysNode);
  console.log('✅ Added Save Company Always node');
}

// ============================================
// 2. UPDATE CONNECTIONS: Parse → SaveCompanyAlways → SaveSession
// ============================================

// Update connection from Parse & Extract
if (workflow.connections['Parse & Extract']) {
  // Change Parse & Extract to point to Save Company Always
  workflow.connections['Parse & Extract'] = {
    "main": [[{ "node": "Save Company Always", "type": "main", "index": 0 }]]
  };
  console.log('✅ Updated Parse & Extract → Save Company Always connection');
}

// Add connection from Save Company Always to Save Session
workflow.connections['Save Company Always'] = {
  "main": [[{ "node": "Save Session", "type": "main", "index": 0 }]]
};
console.log('✅ Added Save Company Always → Save Session connection');

// ============================================
// 3. UPDATE "Parse & Extract" NODE
//    - Add explore_programs intent
//    - Update RAG trigger logic
// ============================================
const parseNode = workflow.nodes.find((n: any) => n.id === 'parse');
if (parseNode) {
  let code = parseNode.parameters.jsCode;

  // Add explore_programs to INTENTS list in extraction prompt
  const oldIntents = 'INTENTS: greeting, company_info, problem_statement, pdf_request, lead_export, request_requisitos, request_beneficios, request_condiciones, request_postulacion, request_contacto, confirmation, decline, question, conversation';
  const newIntents = 'INTENTS: greeting, company_info, problem_statement, explore_programs, discovery, pdf_request, lead_export, request_requisitos, request_beneficios, request_condiciones, request_postulacion, request_contacto, confirmation, decline, question, conversation';
  code = code.replace(oldIntents, newIntents);

  // Add exploration detection guidance to prompt
  const oldPromptEnd = 'NECESIDADES: FINANCIAMIENTO, CAPACITACION, DIGITALIZACION, EXPORTACION, CERTIFICACION, INNOVACION, MENTORIA';
  const newPromptEnd = `NECESIDADES: FINANCIAMIENTO, CAPACITACION, DIGITALIZACION, EXPORTACION, CERTIFICACION, INNOVACION, MENTORIA

DETECCIÓN DE EXPLORACIÓN:
Si el usuario dice cosas como:
- "No sé qué necesitamos" → intent: "explore_programs"
- "Quiero ver qué programas hay" → intent: "explore_programs"
- "Qué opciones tienen" → intent: "explore_programs"
- "Me gustaría saber qué apoyo existe" → intent: "explore_programs"
- "Quiero conocer los programas" → intent: "explore_programs"
- "Qué tipos de apoyo hay" → intent: "explore_programs"
Esto indica que el usuario quiere EXPLORAR sin tener una necesidad específica.`;
  code = code.replace(oldPromptEnd, newPromptEnd);

  // Update RAG trigger logic to include exploration
  const oldTriggerLogic = 'const shouldTriggerRAG = hasBasicInfo && hasProblems;';
  const newTriggerLogic = `// Check if user is exploring (wants to see programs without specific problem)
const isExploring = ['explore_programs', 'discovery'].includes(llmExtraction.intent);

// RAG triggers with: (basic info + problem) OR (basic info + exploration)
const shouldTriggerRAG = hasBasicInfo && (hasProblems || isExploring);`;
  code = code.replace(oldTriggerLogic, newTriggerLogic);

  // Update phase determination to include exploration
  const oldPhaseBlock = `if (shouldTriggerRAG && !hasStoredRAG) {
  phase = 'matching';
} else if (llmExtraction.intent === 'greeting' && !savedState.nombre) {
  phase = 'greeting';
} else if (!hasBasicInfo) {
  phase = 'basic_info';
} else if (!hasLocationOrStaff && !hasProblems) {
  phase = 'location_staff';
} else if (!hasProblems) {
  phase = 'problem';
} else if (hasStoredRAG) {
  phase = 'recommendation';
} else {
  phase = 'matching';
}`;

  const newPhaseBlock = `if (shouldTriggerRAG && !hasStoredRAG) {
  // Either has problem OR is exploring - trigger RAG
  phase = isExploring ? 'exploration' : 'matching';
} else if (llmExtraction.intent === 'greeting' && !savedState.nombre) {
  phase = 'greeting';
} else if (!hasBasicInfo) {
  phase = 'basic_info';
} else if (!hasLocationOrStaff && !hasProblems && !isExploring) {
  phase = 'location_staff';
} else if (!hasProblems && !isExploring) {
  phase = 'problem';
} else if (hasStoredRAG) {
  phase = 'recommendation';
} else {
  phase = 'matching';
}`;
  code = code.replace(oldPhaseBlock, newPhaseBlock);

  // Add isExploring to return object
  const oldReturn = `return {
  from,
  phoneId,
  body: userMessage,
  intent,
  phase,
  entities,
  contextSummary,
  profileCompleteness,
  hasContext: contextSummary.length > 0,
  readyForRAG: needsNewRAG,
  hasStoredRAG,
  storedTopMatch,
  isLooping,
  lastOffer: currentOffer,
  forceRAG,
  loopRecovery,
  llmExtraction // Include for debugging
};`;

  const newReturn = `return {
  from,
  phoneId,
  body: userMessage,
  intent,
  phase,
  entities,
  contextSummary,
  profileCompleteness,
  hasContext: contextSummary.length > 0,
  readyForRAG: needsNewRAG,
  hasStoredRAG,
  storedTopMatch,
  isLooping,
  lastOffer: currentOffer,
  forceRAG,
  loopRecovery,
  isExploring, // NEW: true if user wants to explore without specific problem
  llmExtraction // Include for debugging
};`;
  code = code.replace(oldReturn, newReturn);

  // Update version comment
  code = code.replace('// Parse & Extract - VERSION 5:', '// Parse & Extract - VERSION 6: Exploration Support');
  code = code.replace('// Parse & Extract - VERSION 4:', '// Parse & Extract - VERSION 6: Exploration Support');

  parseNode.parameters.jsCode = code;
  console.log('✅ Updated Parse & Extract node (VERSION 6 with exploration)');
}

// ============================================
// 4. UPDATE "Build Prompt" NODE
//    - Add exploration phase instructions
// ============================================
const promptNode = workflow.nodes.find((n: any) => n.id === 'prompt');
if (promptNode) {
  let code = promptNode.parameters.jsCode;

  // Add exploration phase to phaseInstructions
  const oldRecommendationPhase = `'recommendation': \`
🎯 FASE: RECOMENDACIÓN

Ya recomendaste un programa. Ahora:
1. Si el usuario tiene dudas, respondelas
2. Si el usuario confirma interés, ofrecé un INFORME PDF con el análisis completo
3. También ofrecé enviar sus datos a la institución

IMPORTANTE: Cuando ofrezcas el PDF, usá exactamente: "¿Querés que te prepare un informe en PDF con toda la información?"
\``;

  const newRecommendationPhase = `'recommendation': \`
🎯 FASE: RECOMENDACIÓN

Ya recomendaste un programa. Ahora:
1. Si el usuario tiene dudas, respondelas
2. Si el usuario confirma interés, ofrecé un INFORME PDF con el análisis completo
3. También ofrecé enviar sus datos a la institución

IMPORTANTE: Cuando ofrezcas el PDF, usá exactamente: "¿Querés que te prepare un informe en PDF con toda la información?"
\`,
  'exploration': \`
🎯 FASE: EXPLORACIÓN

El usuario quiere conocer opciones sin tener una necesidad específica.
Esto es VÁLIDO y VALIOSO - ayudalos a descubrir oportunidades.

Objetivos:
1. Presentá los 3 PROGRAMAS que mejor encajan con su perfil
2. Explicá brevemente cada uno (1 línea por programa)
3. Preguntá cuál le interesa más

FORMATO OBLIGATORIO:
"Basándome en tu perfil, estos programas podrían interesarte:

📋 **[Programa 1]** - [Beneficio principal]
📋 **[Programa 2]** - [Beneficio principal]
📋 **[Programa 3]** - [Beneficio principal]

¿Cuál te gustaría conocer más? ¿O hay algún área específica que te interese?"

IMPORTANTE:
- NO pidas más información antes de mostrar opciones
- Usá la información del programa REAL de abajo
- Sé conciso pero informativo
\``;
  code = code.replace(oldRecommendationPhase, newRecommendationPhase);

  // Update version comment
  code = code.replace('// Build phase-aware intelligent system prompt', '// Build phase-aware intelligent system prompt - VERSION 14 with Exploration');

  promptNode.parameters.jsCode = code;
  console.log('✅ Updated Build Prompt node with exploration phase');
}

// ============================================
// 5. UPDATE "Prepare RAG Input" NODE
//    - Build exploration query when no specific problem
// ============================================
const prepareRagNode = workflow.nodes.find((n: any) => n.id === 'prepare-rag-input');
if (prepareRagNode) {
  let code = prepareRagNode.parameters.jsCode;

  // Check current implementation and update
  const oldQueryBuild = `// Build semantic search query
let query = '';
if (entities.problematica) {
  query = entities.problematica;
} else if (problems.length > 0) {
  query = problems.join(' ');
} else {
  query = 'apoyo para PyME';
}`;

  const newQueryBuild = `// Build semantic search query
const isExploring = parseData.isExploring || false;
let query = '';

if (isExploring && problems.length === 0) {
  // EXPLORATION MODE: Build profile-based query
  const parts = [];
  if (entities.rubro) parts.push(\`empresa de \${entities.rubro}\`);
  if (entities.departamento) parts.push(\`en \${entities.departamento}\`);
  if (entities.empleados) parts.push(\`con \${entities.empleados} empleados\`);
  parts.push('buscando programas de apoyo para PyME');
  query = parts.join(' ');
  console.log('[RAG v14] Exploration query:', query);
} else if (entities.problematica) {
  query = entities.problematica;
} else if (problems.length > 0) {
  query = problems.join(' ');
} else {
  query = 'apoyo para PyME';
}`;

  // Try to replace, but if the exact string isn't found, add exploration handling
  if (code.includes(oldQueryBuild)) {
    code = code.replace(oldQueryBuild, newQueryBuild);
  } else {
    // Add exploration handling at the beginning of query building
    const queryStart = code.indexOf("let query = ''");
    if (queryStart > -1) {
      // Find and update the query building section
      code = code.replace(
        /let query = ['"].*?['"];/,
        `// Check for exploration mode
const isExploring = parseData.isExploring || false;
let query = '';`
      );

      // Add exploration logic before the query assignment
      const queryAssignment = code.indexOf("if (entities.problematica)");
      if (queryAssignment > -1) {
        const beforeQuery = code.substring(0, queryAssignment);
        const afterQuery = code.substring(queryAssignment);
        code = beforeQuery + `
if (isExploring && (!entities.problems || entities.problems.length === 0)) {
  // EXPLORATION MODE: Build profile-based query
  const parts = [];
  if (entities.rubro) parts.push(\`empresa de \${entities.rubro}\`);
  if (entities.departamento) parts.push(\`en \${entities.departamento}\`);
  if (entities.empleados) parts.push(\`con \${entities.empleados} empleados\`);
  parts.push('buscando programas de apoyo para PyME');
  query = parts.join(' ');
  console.log('[RAG v14] Exploration query:', query);
} else ` + afterQuery;
      }
    }
  }

  // Increase topK for exploration to get more options
  const oldTopK = 'topK: 3';
  const newTopK = 'topK: isExploring ? 5 : 3 // More options for exploration';
  if (code.includes(oldTopK)) {
    code = code.replace(oldTopK, newTopK);
  }

  prepareRagNode.parameters.jsCode = code;
  console.log('✅ Updated Prepare RAG Input node for exploration');
}

// ============================================
// 6. UPDATE "Save to Airtable" NODE (RAG branch)
//    - Now only updates with match info (Status, Programa)
// ============================================
const saveAirtableNode = workflow.nodes.find((n: any) => n.id === 'save-airtable');
if (saveAirtableNode) {
  saveAirtableNode.parameters.jsCode = `// Update Company with Match - VERSION 14
// This now UPDATES the record (created by Save Company Always)
// Only adds: Status=Matched, Programa Recomendado, Match record

const formatData = $('Format Recommendation').first().json;
const parseData = $('Parse & Extract').first().json;
const entities = formatData.entities || {};
const topMatch = formatData.topMatch;
const phoneId = parseData.phoneId;
const existingCompanyId = parseData.companyId; // From Save Company Always

const AIRTABLE_API_KEY = 'REDACTED_AIRTABLE_PAT';
const AIRTABLE_BASE_ID = 'appzH0U7PdLfJBmKr';
const headers = { 'Authorization': \`Bearer \${AIRTABLE_API_KEY}\`, 'Content-Type': 'application/json' };

let companyId = existingCompanyId;
let airtableUpdated = false;

try {
  // If we don't have the company ID, look it up
  if (!companyId) {
    const searchResp = await this.helpers.httpRequest({
      method: 'GET',
      url: \`https://api.airtable.com/v0/\${AIRTABLE_BASE_ID}/Companies\`,
      qs: { filterByFormula: \`{Phone}='\${phoneId}'\` },
      headers
    });
    companyId = searchResp.records?.[0]?.id;
  }

  if (companyId && topMatch) {
    // Update with match info
    const updateFields = {
      Status: 'Matched',
      'Programa Recomendado': topMatch.programa
    };

    await this.helpers.httpRequest({
      method: 'PATCH',
      url: \`https://api.airtable.com/v0/\${AIRTABLE_BASE_ID}/Companies/\${companyId}\`,
      headers,
      body: { fields: updateFields }
    });
    airtableUpdated = true;
    console.log('[AIRTABLE v14] Updated company with match:', topMatch.programa);

    // Create match record
    try {
      const progResp = await this.helpers.httpRequest({
        method: 'GET',
        url: \`https://api.airtable.com/v0/\${AIRTABLE_BASE_ID}/Programs\`,
        qs: { filterByFormula: \`FIND('\${topMatch.programa}',{Programa})>0\` },
        headers
      });

      if (progResp.records?.length > 0) {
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
        console.log('[AIRTABLE v14] Match created for:', topMatch.programa);
      }
    } catch (matchError) {
      console.log('[AIRTABLE v14] Match error (non-fatal):', matchError.message);
    }
  }

} catch (error) {
  console.error('[AIRTABLE v14] Error:', error.message);
}

return { ...formatData, airtableUpdated, companyId };`;
  console.log('✅ Updated Save to Airtable node (now UPDATE only)');
}

// ============================================
// 7. REMOVE "Save Company (No RAG)" NODE
//    - No longer needed since Save Company Always handles it
// ============================================
const saveNoRagNode = workflow.nodes.find((n: any) => n.id === 'save-company-norag');
if (saveNoRagNode) {
  // Keep the node but simplify it - just pass through data
  saveNoRagNode.parameters.jsCode = `// Pass Through - VERSION 14
// Data already saved by "Save Company Always" node
// This node just passes through the GPT response

const gptResponse = $input.first().json;
const parseData = $('Parse & Extract').first().json;

console.log('[NO-RAG v14] Data already saved early, passing through');

return { ...gptResponse, companyId: parseData.companyId };`;
  console.log('✅ Simplified Save Company (No RAG) node (data saved earlier)');
}

// Save workflow
fs.writeFileSync(workflowPath, JSON.stringify(workflow, null, 2));
console.log('\n✅ VERSION 14 saved to workflow file');
console.log('\n=== CHANGES SUMMARY ===');
console.log('1. Added "Save Company Always" node - saves data EARLY (MUST save)');
console.log('2. Added "explore_programs" intent detection');
console.log('3. RAG now triggers with: hasBasicInfo && (hasProblems || isExploring)');
console.log('4. Added "exploration" phase to present 3 programs');
console.log('5. Updated Prepare RAG Input for profile-based exploration queries');
console.log('6. Simplified existing save nodes (early save handles data)');

console.log('\n=== DEPLOYMENT ===');
console.log('Run these commands to deploy:');
console.log('docker cp workflows/whatsapp-conversational.workflow.json ana-n8n:/data/v14.json');
console.log('docker exec ana-n8n n8n import:workflow --input=/data/v14.json');
console.log('docker restart ana-n8n');
