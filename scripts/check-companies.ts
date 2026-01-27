import Airtable from 'airtable';

Airtable.configure({ apiKey: process.env.AIRTABLE_API_KEY! });
const base = Airtable.base(process.env.AIRTABLE_BASE_ID!);

base('Companies').select({
  maxRecords: 15,
  view: 'Grid view'
}).firstPage((err, records) => {
  if (err) { console.error(err); return; }
  if (!records) { console.log('No records found'); return; }

  console.log('=== LAST 15 COMPANIES IN AIRTABLE ===\n');
  console.log('Total records:', records.length);
  console.log('');

  // Track issues
  const issues = {
    missingNombre: 0,
    genericNombre: 0,
    missingRubro: 0,
    missingDepartamento: 0,
    missingEmpleados: 0,
    missingProblems: 0,
    missingMatches: 0
  };

  records.forEach((r, i) => {
    const f = r.fields as Record<string, any>;
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('COMPANY', (i+1) + ':', f['Nombre'] || '❌ NO NAME');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('  Phone:', f['Phone'] || '❌ MISSING');
    console.log('  Nombre:', f['Nombre'] || '❌ MISSING');
    console.log('  Rubro:', f['Rubro'] || '❌ MISSING');
    console.log('  Departamento:', f['Departamento'] || '❌ MISSING');
    console.log('  Empleados:', f['Empleados'] !== undefined ? f['Empleados'] : '❌ MISSING');
    console.log('  Identified Problems:', f['Identified Problems'] ? JSON.stringify(f['Identified Problems']) : '❌ MISSING');
    console.log('  Matches:', f['Matches'] ? f['Matches'].length + ' match(es)' : '❌ MISSING');
    console.log('');

    // Track issues
    if (!f['Nombre']) issues.missingNombre++;
    const nombre = (f['Nombre'] || '').toLowerCase();
    if (nombre === 'negocio' || nombre === 'empresa' || nombre === 'empresa de alimentos') issues.genericNombre++;
    if (!f['Rubro']) issues.missingRubro++;
    if (!f['Departamento']) issues.missingDepartamento++;
    if (f['Empleados'] === undefined) issues.missingEmpleados++;
    if (!f['Identified Problems'] || f['Identified Problems'].length === 0) issues.missingProblems++;
    if (!f['Matches'] || f['Matches'].length === 0) issues.missingMatches++;
  });

  console.log('');
  console.log('═══════════════════════════════════════════');
  console.log('SUMMARY OF DATA QUALITY ISSUES');
  console.log('═══════════════════════════════════════════');
  console.log('Missing Nombre:', issues.missingNombre);
  console.log('Generic Nombre (Negocio/Empresa):', issues.genericNombre);
  console.log('Missing Rubro:', issues.missingRubro);
  console.log('Missing Departamento:', issues.missingDepartamento);
  console.log('Missing Empleados:', issues.missingEmpleados);
  console.log('Missing Identified Problems:', issues.missingProblems);
  console.log('Missing Matches:', issues.missingMatches);
  console.log('');
  console.log('═══════════════════════════════════════════');
  console.log('FIELDS THAT DO NOT EXIST IN SCHEMA:');
  console.log('═══════════════════════════════════════════');
  console.log('❌ RUT - Not in schema');
  console.log('❌ Razon Social - Not in schema');
  console.log('❌ Contact Name - Not in schema');
  console.log('❌ Billing/Facturación - Not in schema');
  console.log('❌ Status - Not in schema');
  console.log('❌ Created Date - Not in schema');
  console.log('❌ Email - Not in schema');
  console.log('❌ Needs/Necesidades - Not in schema');
});
