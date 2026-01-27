import Airtable from 'airtable';

Airtable.configure({ apiKey: process.env.AIRTABLE_API_KEY! });
const base = Airtable.base(process.env.AIRTABLE_BASE_ID!);

// Test phone numbers from test-all-programs.sh
const testPhones = [
  '9899100001', '9899100002', '9899100003', '9899100004',
  '9899100005', '9899100006', '9899100007', '9899100008',
  '9899100009', '9899100010', '9899100011', '9899100012'
];

const expectedResults = [
  { test: 1, phone: '9899100001', expectedName: 'Martin (delivery ecológico)', expectedProgram: 'Semilla ANDE 2025' },
  { test: 2, phone: '9899100002', expectedName: 'Startup IA', expectedProgram: 'APOYO A EMPRENDIMIENTOS INNOVADORES' },
  { test: 3, phone: '9899100003', expectedName: 'Almacén familiar', expectedProgram: 'Kits Digitales' },
  { test: 4, phone: '9899100004', expectedName: 'Laura (mermeladas)', expectedProgram: 'Asistencia Técnica RUNAEV' },
  { test: 5, phone: '9899100005', expectedName: 'Roberto (comercio ropa)', expectedProgram: 'Salvavida de Deudas' },
  { test: 6, phone: '9899100006', expectedName: 'Ingeniero (innovación tech)', expectedProgram: 'Apoyo al Patentamiento' },
  { test: 7, phone: '9899100007', expectedName: 'Lucía (repostería)', expectedProgram: 'Semilla ANDE 2025' },
  { test: 8, phone: '9899100008', expectedName: 'Restaurante familiar', expectedProgram: 'Kits Digitales' },
  { test: 9, phone: '9899100009', expectedName: 'Startup biotecnología', expectedProgram: 'APOYO A EMPRENDIMIENTOS INNOVADORES' },
  { test: 10, phone: '9899100010', expectedName: 'Panadería artesanal', expectedProgram: 'Asistencia Técnica RUNAEV' },
  { test: 11, phone: '9899100011', expectedName: 'Carlos (ferretería)', expectedProgram: 'Salvavida de Deudas' },
  { test: 12, phone: '9899100012', expectedName: 'TechUY (software)', expectedProgram: 'Apoyo al Patentamiento' },
];

base('Companies').select({
  maxRecords: 100,
  view: 'Grid view'
}).firstPage(async (err, records) => {
  if (err) { console.error(err); return; }
  if (!records) { console.log('No records found'); return; }

  console.log('═══════════════════════════════════════════════════════════════════');
  console.log('   ANALYSIS: TEST COMPANIES DATA QUALITY');
  console.log('═══════════════════════════════════════════════════════════════════');
  console.log('');

  // Filter to only test companies
  const testCompanies = records.filter(r => {
    const phone = r.fields['Phone'] as string;
    return testPhones.includes(phone);
  });

  console.log(`Found ${testCompanies.length} of 12 test companies in Airtable\n`);

  if (testCompanies.length === 0) {
    console.log('⚠️  NO TEST COMPANIES FOUND!');
    console.log('The 12 test conversations may not have been saved to Airtable.');
    console.log('This suggests the workflow is not properly saving company data.\n');
  }

  // Show what we found
  testCompanies.forEach((r, i) => {
    const f = r.fields as Record<string, any>;
    const expected = expectedResults.find(e => e.phone === f['Phone']);

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`TEST ${expected?.test || '?'}: Phone ${f['Phone']}`);
    console.log(`Expected: ${expected?.expectedName} → ${expected?.expectedProgram}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

    // Check each field
    const nombre = f['Nombre'] || '';
    const isGenericName = ['negocio', 'empresa', 'empresa de alimentos'].includes(nombre.toLowerCase());

    console.log('  Nombre:', nombre || '❌ MISSING', isGenericName ? '⚠️ GENERIC NAME!' : '');
    console.log('  Rubro:', f['Rubro'] || '❌ MISSING');
    console.log('  Departamento:', f['Departamento'] || '❌ MISSING');
    console.log('  Empleados:', f['Empleados'] !== undefined ? f['Empleados'] : '❌ MISSING');
    console.log('  Identified Problems:', f['Identified Problems'] ? JSON.stringify(f['Identified Problems']) : '❌ MISSING');
    console.log('  Matches:', f['Matches'] ? `${f['Matches'].length} match(es)` : '❌ MISSING');
    console.log('');
  });

  // Summary
  console.log('');
  console.log('═══════════════════════════════════════════════════════════════════');
  console.log('   EXPERT ANALYSIS: WHAT ANDE/ANII NEEDS TO PROCESS APPLICATIONS');
  console.log('═══════════════════════════════════════════════════════════════════');
  console.log('');
  console.log('CURRENT SCHEMA (what we capture):');
  console.log('  ✅ Phone - Good for contact');
  console.log('  ⚠️  Nombre - Often generic/missing');
  console.log('  ✅ Rubro - Good for program matching');
  console.log('  ✅ Departamento - Good for eligibility');
  console.log('  ⚠️  Empleados - Sometimes missing');
  console.log('  ⚠️  Identified Problems - Sometimes missing');
  console.log('  ⚠️  Matches - Sometimes missing');
  console.log('');
  console.log('MISSING FIELDS (critical for ANDE/ANII submission):');
  console.log('  ❌ Contact Name (Nombre de contacto) - WHO is the person');
  console.log('  ❌ Razon Social - Official business name for paperwork');
  console.log('  ❌ RUT/CI - Tax ID, REQUIRED for all applications');
  console.log('  ❌ Email - For formal communications');
  console.log('  ❌ Facturación Anual - Many programs filter by this');
  console.log('  ❌ Antigüedad Empresa - How long in operation');
  console.log('  ❌ Status (lead/qualified/submitted/approved)');
  console.log('  ❌ Created/Updated timestamps');
  console.log('  ❌ Necesidades (detailed needs description)');
  console.log('  ❌ Recommended Program (the actual match)');
  console.log('');
  console.log('═══════════════════════════════════════════════════════════════════');
  console.log('   RECOMMENDATIONS');
  console.log('═══════════════════════════════════════════════════════════════════');
  console.log('');
  console.log('1. ADD FIELDS TO AIRTABLE SCHEMA:');
  console.log('   - Contact Name (texto)');
  console.log('   - Razon Social (texto)');
  console.log('   - RUT (texto, 12 dígitos)');
  console.log('   - Email (email)');
  console.log('   - Facturacion Anual (número o select)');
  console.log('   - Antiguedad (número, años)');
  console.log('   - Status (select: lead/qualified/submitted/approved/rejected)');
  console.log('   - Programa Recomendado (texto o linked record)');
  console.log('   - Necesidades (texto largo)');
  console.log('   - Created (fecha, automático)');
  console.log('');
  console.log('2. UPDATE EXTRACTION PROMPT to capture:');
  console.log('   - Contact name vs company name');
  console.log('   - Ask for RUT when ready to submit');
  console.log('   - Ask for email for formal communication');
  console.log('');
  console.log('3. UPDATE WORKFLOW to save:');
  console.log('   - The recommended program name');
  console.log('   - Detailed needs description');
  console.log('   - Lead status tracking');
});
