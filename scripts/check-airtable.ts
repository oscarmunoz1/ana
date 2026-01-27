import Airtable from 'airtable';

const AIRTABLE_API_KEY = process.env.AIRTABLE_API_KEY || '';
const AIRTABLE_BASE_ID = process.env.AIRTABLE_BASE_ID || '';

Airtable.configure({ apiKey: AIRTABLE_API_KEY });
const base = Airtable.base(AIRTABLE_BASE_ID);

async function main() {
  console.log('=== Airtable Full Data Check ===\n');

  // Check Programs
  try {
    const programs = await base('Programs').select({ maxRecords: 10 }).all();
    console.log(`✅ Programs table: ${programs.length} records`);
    programs.forEach(r => console.log(`   - ${r.fields['Programa']} (${r.fields['Institucion']})`));
  } catch (e: any) {
    console.log(`❌ Programs: ${e.message}`);
  }

  console.log('');

  // Check Companies with full details
  try {
    const companies = await base('Companies').select({ maxRecords: 10 }).all();
    console.log(`✅ Companies table: ${companies.length} records\n`);
    companies.forEach(r => {
      const f = r.fields;
      console.log(`   📌 ${f['Nombre'] || 'Sin nombre'}`);
      console.log(`      Phone: ${f['Phone'] || '-'}`);
      console.log(`      Rubro: ${f['Rubro'] || '-'}`);
      console.log(`      Departamento: ${f['Departamento'] || '-'}`);
      console.log(`      Empleados: ${f['Empleados'] || '-'}`);
      console.log(`      Problems: ${JSON.stringify(f['Identified Problems']) || '-'}`);
      console.log('');
    });
  } catch (e: any) {
    console.log(`❌ Companies: ${e.message}`);
  }

  // Check Matches
  try {
    const matches = await base('Matches').select({ maxRecords: 5 }).all();
    console.log(`✅ Matches table: ${matches.length} records`);
    matches.forEach(r => {
      const f = r.fields;
      console.log(`   - Score: ${f['Score']}, Status: ${f['Status']}`);
    });
  } catch (e: any) {
    console.log(`❌ Matches: ${e.message}`);
  }

  console.log('');

  // Check Leads
  try {
    const leads = await base('Leads').select({ maxRecords: 3 }).all();
    console.log(`✅ Leads table: ${leads.length} records`);
  } catch (e: any) {
    console.log(`❌ Leads: ${e.message}`);
  }
}

main();
