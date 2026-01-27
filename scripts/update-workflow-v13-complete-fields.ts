/**
 * VERSION 13: Complete Field Extraction & Save
 *
 * Fixes TWO issues:
 * 1. LLM extraction prompt doesn't ask for RUT, Razon Social, Contact Name
 * 2. Airtable save doesn't include all extracted fields
 *
 * Fields to add:
 * - RUT (empresa)
 * - Razon Social
 * - Contact Name (persona de contacto)
 * - Facturacion Anual (already extracted, just not saved)
 * - Antiguedad (already extracted, just not saved)
 * - Email (already extracted, just not saved)
 */

import * as fs from 'fs';

const workflowPath = 'workflows/whatsapp-conversational.workflow.json';
const workflow = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));

// ============================================
// 1. UPDATE "Parse & Extract" NODE
//    Add RUT, razonSocial, contactName to extraction
// ============================================
const parseNode = workflow.nodes.find((n: any) => n.id === 'parse');
if (parseNode) {
  // Get current code
  let code = parseNode.parameters.jsCode;

  // Update the extraction prompt JSON schema
  const oldSchema = `{"entities":{"nombre":null,"rubro":null,"departamento":null,"empleados":null,"facturacionAnual":null,"antiguedad":null,"email":null,"needs":[]},"intent":"conversation","isConfirmation":false,"isDecline":false}`;

  const newSchema = `{"entities":{"nombre":null,"rubro":null,"departamento":null,"empleados":null,"facturacionAnual":null,"antiguedad":null,"email":null,"rut":null,"razonSocial":null,"contactName":null,"needs":[]},"intent":"conversation","isConfirmation":false,"isDecline":false}`;

  code = code.replace(oldSchema, newSchema);

  // Also add explanation in the prompt about what these fields mean
  // Find the extraction prompt and add context
  const oldPromptStart = `Sos un extractor de entidades para Ana, asistente de PyMEs uruguayas.
Analizá el mensaje y extraé información en JSON.`;

  const newPromptStart = `Sos un extractor de entidades para Ana, asistente de PyMEs uruguayas.
Analizá el mensaje y extraé información en JSON.

CAMPOS A EXTRAER:
- nombre: Nombre comercial de la empresa
- rubro: Sector/actividad de la empresa
- departamento: Ubicación en Uruguay
- empleados: Cantidad de empleados (número)
- facturacionAnual: Facturación anual en pesos uruguayos (número)
- antiguedad: Años de la empresa (número)
- email: Email de contacto
- rut: RUT de la empresa (12 dígitos)
- razonSocial: Razón social legal de la empresa
- contactName: Nombre de la persona de contacto (ej: "Soy Martin" -> "Martin")
- needs: Necesidades detectadas`;

  code = code.replace(oldPromptStart, newPromptStart);

  // Add merge logic for new fields (after existing merge block)
  const oldMergeEnd = `if (newEntities.email) entities.email = newEntities.email;`;
  const newMergeEnd = `if (newEntities.email) entities.email = newEntities.email;
if (newEntities.rut) entities.rut = newEntities.rut;
if (newEntities.razonSocial) entities.razonSocial = newEntities.razonSocial;
if (newEntities.contactName) entities.contactName = newEntities.contactName;`;

  code = code.replace(oldMergeEnd, newMergeEnd);

  // Add to context summary
  const oldContextEnd = `if (entities.email) contextSummary += \`Email: \${entities.email}. \`;`;
  const newContextEnd = `if (entities.email) contextSummary += \`Email: \${entities.email}. \`;
if (entities.rut) contextSummary += \`RUT: \${entities.rut}. \`;
if (entities.razonSocial) contextSummary += \`Razón Social: \${entities.razonSocial}. \`;
if (entities.contactName) contextSummary += \`Contacto: \${entities.contactName}. \`;`;

  code = code.replace(oldContextEnd, newContextEnd);

  // Update version comment
  code = code.replace('// Parse & Extract - VERSION 4:', '// Parse & Extract - VERSION 5: Complete Field Extraction');

  parseNode.parameters.jsCode = code;
  console.log('✅ Updated Parse & Extract node (VERSION 5)');
}

// ============================================
// 2. UPDATE "Save to Airtable" NODE (RAG branch)
// ============================================
const saveAirtableNode = workflow.nodes.find((n: any) => n.id === 'save-airtable');
if (saveAirtableNode) {
  saveAirtableNode.parameters.jsCode = `// Save Company and Match to Airtable - VERSION 13 (Complete Fields)
// Saves ALL extracted fields including RUT, Razon Social, Contact Name
const formatData = $('Format Recommendation').first().json;
const parseData = $('Parse & Extract').first().json;
const entities = formatData.entities || {};
const topMatch = formatData.topMatch;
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
        console.log('[AIRTABLE v13] Skipping unknown field:', badField);
        delete fields[badField];
        return robustSave.call(this, existingId, fields);
      }
    }
    throw error;
  }
}

try {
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

    // Business details (NEW - were extracted but not saved)
    ...(entities.facturacionAnual && { 'Facturacion Anual': parseInt(entities.facturacionAnual) || entities.facturacionAnual }),
    ...(entities.antiguedad && { Antiguedad: parseInt(entities.antiguedad) || entities.antiguedad }),

    // Legal/Contact info (NEW fields)
    ...(entities.rut && { RUT: entities.rut }),
    ...(entities.razonSocial && { 'Razon Social': entities.razonSocial }),
    ...(entities.contactName && { 'Contact Name': entities.contactName }),
    ...(entities.email && { Email: entities.email }),

    // Problems & Program
    ...(mappedProblems.length > 0 && { 'Identified Problems': mappedProblems }),
    ...(topMatch?.programa && { 'Programa Recomendado': topMatch.programa }),

    // Status
    Status: topMatch ? 'Matched' : 'Lead'
  };

  if (!searchResp.records?.length) {
    fields.Phone = phoneId;
  }

  const existingId = searchResp.records?.[0]?.id || null;
  companyId = await robustSave.call(this, existingId, fields);
  airtableSaved = true;
  console.log('[AIRTABLE v13] Company saved:', companyId, 'Fields:', Object.keys(fields).join(', '));

  // Create match record if we have a program match
  if (topMatch && companyId) {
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
        console.log('[AIRTABLE v13] Match created for:', topMatch.programa);
      }
    } catch (matchError) {
      console.log('[AIRTABLE v13] Match error (non-fatal):', matchError.message);
    }
  }

} catch (error) {
  console.error('[AIRTABLE v13] Error:', error.message);
}

return { ...formatData, airtableSaved, companyId };`;
  console.log('✅ Updated Save to Airtable node (VERSION 13)');
}

// ============================================
// 3. UPDATE "Save Company (No RAG)" NODE
// ============================================
const saveNoRagNode = workflow.nodes.find((n: any) => n.id === 'save-company-norag');
if (saveNoRagNode) {
  saveNoRagNode.parameters.jsCode = `// Save Company WITHOUT Match - VERSION 13 (Complete Fields)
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

let companyId = null;
let airtableSaved = false;

// Robust save function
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
        console.log('[AIRTABLE NoRAG v13] Skipping unknown field:', badField);
        delete fields[badField];
        return robustSave.call(this, existingId, fields);
      }
    }
    throw error;
  }
}

try {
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

    // Problems
    ...(mappedProblems.length > 0 && { 'Identified Problems': mappedProblems }),

    // Status
    Status: 'Lead'
  };

  if (!searchResp.records?.length) {
    fields.Phone = phoneId;
  }

  const existingId = searchResp.records?.[0]?.id || null;
  companyId = await robustSave.call(this, existingId, fields);
  airtableSaved = true;
  console.log('[AIRTABLE NoRAG v13] Company saved:', companyId, 'Fields:', Object.keys(fields).join(', '));

} catch (error) {
  console.error('[AIRTABLE NoRAG v13] Error:', error.message);
}

// CRITICAL: Must return GPT response (with choices) for Merge Responses node
const gptResponse = $input.first().json;
return { ...gptResponse, airtableSaved, companyId };`;
  console.log('✅ Updated Save Company (No RAG) node (VERSION 13)');
}

// Save workflow
fs.writeFileSync(workflowPath, JSON.stringify(workflow, null, 2));
console.log('\n✅ VERSION 13 saved to workflow file');
console.log('\nChanges made:');
console.log('1. Parse & Extract: Now extracts RUT, razonSocial, contactName');
console.log('2. Airtable saves: Now include ALL fields:');
console.log('   - RUT');
console.log('   - Razon Social');
console.log('   - Contact Name');
console.log('   - Facturacion Anual (was extracted but not saved)');
console.log('   - Antiguedad (was extracted but not saved)');
console.log('   - Email (was extracted but not saved)');
console.log('\nNext: Deploy to n8n with:');
console.log('docker cp workflows/whatsapp-conversational.workflow.json ana-n8n:/data/v13.json');
console.log('docker exec ana-n8n n8n import:workflow --input=/data/v13.json');
console.log('docker restart ana-n8n');
