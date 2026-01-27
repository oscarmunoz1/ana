/**
 * VERSION 12 MINIMAL: Only update Airtable save logic
 *
 * Changes:
 * 1. Add robust save that handles missing Airtable fields
 * 2. Save Programa Recomendado field
 * 3. Save Status field
 *
 * DOES NOT modify Parse & Extract or Build Prompt (they work fine)
 */

import * as fs from 'fs';

const workflowPath = 'workflows/whatsapp-conversational.workflow.json';
const workflow = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));

// ============================================
// 1. UPDATE "Save to Airtable" NODE (RAG branch)
// ============================================
const saveAirtableNode = workflow.nodes.find((n: any) => n.id === 'save-airtable');
if (saveAirtableNode) {
  saveAirtableNode.parameters.jsCode = `// Save Company and Match to Airtable - VERSION 12.2 (Minimal Robust)
// Only adds: Programa Recomendado, Status, robust field handling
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
        console.log('[AIRTABLE] Skipping unknown field:', badField);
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

  // Build fields - only include fields that should exist
  const fields = {
    Nombre: entities.nombre || 'Sin nombre',
    Rubro: entities.rubro || '',
    ...(entities.departamento && { Departamento: entities.departamento }),
    ...(entities.empleados && { Empleados: entities.empleados }),
    ...(mappedProblems.length > 0 && { 'Identified Problems': mappedProblems }),
    // New fields (will be skipped if not in schema)
    ...(topMatch?.programa && { 'Programa Recomendado': topMatch.programa }),
    Status: topMatch ? 'Matched' : 'Lead'
  };

  if (!searchResp.records?.length) {
    fields.Phone = phoneId;
  }

  const existingId = searchResp.records?.[0]?.id || null;
  companyId = await robustSave.call(this, existingId, fields);
  airtableSaved = true;
  console.log('[AIRTABLE v12.2] Company saved:', companyId);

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
        console.log('[AIRTABLE v12.2] Match created for:', topMatch.programa);
      }
    } catch (matchError) {
      console.log('[AIRTABLE v12.2] Match error (non-fatal):', matchError.message);
    }
  }

} catch (error) {
  console.error('[AIRTABLE v12.2] Error:', error.message);
}

return { ...formatData, airtableSaved, companyId };`;
  console.log('✅ Updated Save to Airtable node');
}

// ============================================
// 2. UPDATE "Save Company (No RAG)" NODE
// ============================================
const saveNoRagNode = workflow.nodes.find((n: any) => n.id === 'save-company-norag');
if (saveNoRagNode) {
  saveNoRagNode.parameters.jsCode = `// Save Company WITHOUT Match - VERSION 12.2 (Minimal Robust)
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
    ...(entities.departamento && { Departamento: entities.departamento }),
    ...(entities.empleados && { Empleados: entities.empleados }),
    ...(mappedProblems.length > 0 && { 'Identified Problems': mappedProblems }),
    Status: 'Lead'
  };

  if (!searchResp.records?.length) {
    fields.Phone = phoneId;
  }

  const existingId = searchResp.records?.[0]?.id || null;
  companyId = await robustSave.call(this, existingId, fields);
  airtableSaved = true;
  console.log('[AIRTABLE NoRAG v12.2] Company saved:', companyId);

} catch (error) {
  console.error('[AIRTABLE NoRAG v12.2] Error:', error.message);
}

// CRITICAL: Must return GPT response (with choices) for Merge Responses node
const gptResponse = $input.first().json;
return { ...gptResponse, airtableSaved, companyId };`;
  console.log('✅ Updated Save Company (No RAG) node');
}

// Save workflow
fs.writeFileSync(workflowPath, JSON.stringify(workflow, null, 2));
console.log('\n✅ VERSION 12.2 MINIMAL saved');
console.log('\nThis update only:');
console.log('1. Adds robust save that handles unknown Airtable fields');
console.log('2. Saves Programa Recomendado when available');
console.log('3. Saves Status field (Lead or Matched)');
console.log('\nDoes NOT modify extraction logic (which is working fine)');
