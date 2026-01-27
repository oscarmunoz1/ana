/**
 * Update Airtable save nodes to include Email, RUT, Razon Social
 */

const fs = require('fs');

const workflowPath = 'workflows/whatsapp-conversational.workflow.json';
const workflow = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));

// Fields to add to Airtable save
const newFields = `
    // Contact info (Phase 2 data)
    ...(entities.email && { Email: entities.email }),
    ...(entities.rut && { RUT: entities.rut }),
    ...(entities.razonSocial && { 'Razon Social': entities.razonSocial }),
    ...(entities.contactName && { 'Contact Name': entities.contactName }),`;

// Update save-airtable node
const saveAirtable = workflow.nodes.find(n => n.id === 'save-airtable');
if (saveAirtable) {
  let code = saveAirtable.parameters.jsCode;

  // Find where to insert the new fields - after Empleados
  if (!code.includes("entities.email && { Email:")) {
    // Find the Empleados line and add after it
    const empleadosPattern = /\.\.\.\(entities\.empleados[^}]+\}\),/;
    if (empleadosPattern.test(code)) {
      code = code.replace(
        empleadosPattern,
        `...(entities.empleados && { Empleados: parseInt(entities.empleados) || entities.empleados }),${newFields}`
      );
      console.log('✅ Added Email, RUT, Razon Social, Contact Name to save-airtable');
    }
  }

  saveAirtable.parameters.jsCode = code;
}

// Update save-company-norag node too
const saveNoRag = workflow.nodes.find(n => n.id === 'save-company-norag');
if (saveNoRag) {
  let code = saveNoRag.parameters.jsCode;

  if (!code.includes("entities.email && { Email:")) {
    const empleadosPattern = /\.\.\.\(entities\.empleados[^}]+\}\),/;
    if (empleadosPattern.test(code)) {
      code = code.replace(
        empleadosPattern,
        `...(entities.empleados && { Empleados: parseInt(entities.empleados) || entities.empleados }),${newFields}`
      );
      console.log('✅ Added Email, RUT, Razon Social, Contact Name to save-company-norag');
    }
  }

  saveNoRag.parameters.jsCode = code;
}

// Validate syntax
try {
  const saveCode = saveAirtable?.parameters?.jsCode || '';
  const noRagCode = saveNoRag?.parameters?.jsCode || '';
  new Function(saveCode.replace(/await /g, ''));
  new Function(noRagCode.replace(/await /g, ''));
  console.log('✅ Syntax validation OK');
} catch (e) {
  console.error('❌ Syntax error:', e.message);
  process.exit(1);
}

// Save workflow
fs.writeFileSync(workflowPath, JSON.stringify(workflow, null, 2));
console.log('\n✅ Workflow updated with Airtable field additions');
