/**
 * VERSION 12.1: Robust save logic that handles missing Airtable fields
 *
 * This version will:
 * 1. Try to save all new fields
 * 2. If a field doesn't exist, retry without that field
 * 3. Works even if Airtable fields haven't been added yet
 */

import * as fs from 'fs';

const workflowPath = 'workflows/whatsapp-conversational.workflow.json';
const workflow = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));

// Update Save to Airtable node with robust field handling
const saveNode = workflow.nodes.find((n: any) => n.name === 'Save to Airtable');
if (saveNode) {
  saveNode.parameters.jsCode = `// Save Company and Match to Airtable - VERSION 12.1 (Robust)
// Handles missing fields gracefully - saves what it can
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
let savedFields = [];
let skippedFields = [];

// Helper function to try saving with field removal on error
async function saveWithRetry(existingId, baseFields, optionalFields) {
  let fieldsToSave = { ...baseFields };

  // Try adding optional fields one by one
  for (const [key, value] of Object.entries(optionalFields)) {
    if (value !== null && value !== undefined && value !== '') {
      fieldsToSave[key] = value;
    }
  }

  try {
    if (existingId) {
      await this.helpers.httpRequest({
        method: 'PATCH',
        url: \`https://api.airtable.com/v0/\${AIRTABLE_BASE_ID}/Companies/\${existingId}\`,
        headers,
        body: { fields: fieldsToSave }
      });
      return { success: true, savedFields: Object.keys(fieldsToSave), skippedFields: [] };
    } else {
      const resp = await this.helpers.httpRequest({
        method: 'POST',
        url: \`https://api.airtable.com/v0/\${AIRTABLE_BASE_ID}/Companies\`,
        headers,
        body: { fields: fieldsToSave }
      });
      return { success: true, id: resp.id, savedFields: Object.keys(fieldsToSave), skippedFields: [] };
    }
  } catch (error) {
    // If unknown field error, try to remove the problematic field
    if (error.message?.includes('UNKNOWN_FIELD_NAME')) {
      const match = error.message.match(/Unknown field name: "([^"]+)"/);
      if (match) {
        const badField = match[1];
        console.log('[AIRTABLE] Field not found, skipping:', badField);
        delete fieldsToSave[badField];

        // Recursive retry without the bad field
        try {
          if (existingId) {
            await this.helpers.httpRequest({
              method: 'PATCH',
              url: \`https://api.airtable.com/v0/\${AIRTABLE_BASE_ID}/Companies/\${existingId}\`,
              headers,
              body: { fields: fieldsToSave }
            });
            return { success: true, savedFields: Object.keys(fieldsToSave), skippedFields: [badField] };
          } else {
            const resp = await this.helpers.httpRequest({
              method: 'POST',
              url: \`https://api.airtable.com/v0/\${AIRTABLE_BASE_ID}/Companies\`,
              headers,
              body: { fields: fieldsToSave }
            });
            return { success: true, id: resp.id, savedFields: Object.keys(fieldsToSave), skippedFields: [badField] };
          }
        } catch (retryError) {
          // If still failing, recursively retry
          if (retryError.message?.includes('UNKNOWN_FIELD_NAME')) {
            return saveWithRetry.call(this, existingId, fieldsToSave, {});
          }
          throw retryError;
        }
      }
    }
    throw error;
  }
}

try {
  // Search for existing company by phone
  const searchResp = await this.helpers.httpRequest({
    method: 'GET',
    url: \`https://api.airtable.com/v0/\${AIRTABLE_BASE_ID}/Companies\`,
    qs: { filterByFormula: \`{Phone}='\${phoneId}'\` },
    headers
  });

  // Base fields (always exist)
  const baseFields = {
    Nombre: entities.nombre || 'Sin nombre',
    Rubro: entities.rubro || ''
  };
  if (!searchResp.records?.length) {
    baseFields.Phone = phoneId;
  }

  // Optional fields (may not exist in Airtable yet)
  const optionalFields = {
    ...(entities.contactName && { 'Contact Name': entities.contactName }),
    ...(entities.razonSocial && { 'Razon Social': entities.razonSocial }),
    ...(entities.rut && { 'RUT': entities.rut }),
    ...(entities.email && { 'Email': entities.email }),
    ...(entities.departamento && { Departamento: entities.departamento }),
    ...(entities.empleados && { Empleados: entities.empleados }),
    ...(entities.antiguedad !== undefined && { Antiguedad: entities.antiguedad }),
    ...(billing && { Billing: billing }),
    ...(mappedProblems.length > 0 && { 'Identified Problems': mappedProblems }),
    ...(topMatch?.programa && { 'Programa Recomendado': topMatch.programa }),
    Status: topMatch ? 'Matched' : 'Lead'
  };

  const existingId = searchResp.records?.[0]?.id || null;
  const result = await saveWithRetry.call(this, existingId, baseFields, optionalFields);

  if (result.success) {
    companyId = result.id || existingId;
    savedFields = result.savedFields;
    skippedFields = result.skippedFields;
    airtableSaved = true;
    console.log('[AIRTABLE v12.1] Saved fields:', savedFields.join(', '));
    if (skippedFields.length > 0) {
      console.log('[AIRTABLE v12.1] Skipped (not in schema):', skippedFields.join(', '));
    }
  }

  // Create match record if we have a program match
  if (topMatch && companyId) {
    try {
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
        console.log('[AIRTABLE v12.1] Match created for:', topMatch.programa);
      }
    } catch (matchError) {
      console.log('[AIRTABLE v12.1] Match error (non-fatal):', matchError.message);
    }
  }

} catch (error) {
  console.error('[AIRTABLE v12.1] Error:', error.message);
}

return { ...formatData, airtableSaved, companyId, savedFields, skippedFields };`;
  console.log('✅ Updated Save to Airtable node with robust field handling');
}

// Update Save Company (No RAG) node similarly
const saveNoRagNode = workflow.nodes.find((n: any) => n.name === 'Save Company (No RAG)');
if (saveNoRagNode) {
  saveNoRagNode.parameters.jsCode = `// Save Company WITHOUT Match - VERSION 12.1 (Robust)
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

// Robust save function that handles missing fields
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
        console.log('[AIRTABLE NoRAG] Skipping unknown field:', badField);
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

  const fields = {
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

  if (!searchResp.records?.length) {
    fields.Phone = phoneId;
  }

  const existingId = searchResp.records?.[0]?.id || null;
  companyId = await robustSave.call(this, existingId, fields);
  airtableSaved = true;

} catch (error) {
  console.error('[AIRTABLE NoRAG v12.1] Error:', error.message);
}

return { ...parseData, airtableSaved, companyId };`;
  console.log('✅ Updated Save Company (No RAG) node with robust field handling');
}

// Save workflow
fs.writeFileSync(workflowPath, JSON.stringify(workflow, null, 2));
console.log('');
console.log('✅ Workflow saved with robust field handling');
console.log('');
console.log('The workflow will now:');
console.log('1. Try to save all new fields');
console.log('2. If a field doesn\'t exist in Airtable, skip it and continue');
console.log('3. Log which fields were saved and which were skipped');
