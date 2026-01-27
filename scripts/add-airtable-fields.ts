/**
 * Add new fields to Airtable Companies table
 *
 * New fields:
 * - Contact Name (text)
 * - Razon Social (text)
 * - RUT (text)
 * - Email (email)
 * - Antiguedad (number)
 * - Programa Recomendado (text)
 * - Status (select)
 */

import Airtable from 'airtable';

const AIRTABLE_API_KEY = process.env.AIRTABLE_API_KEY!;
const AIRTABLE_BASE_ID = process.env.AIRTABLE_BASE_ID!;

Airtable.configure({ apiKey: AIRTABLE_API_KEY });
const base = Airtable.base(AIRTABLE_BASE_ID);

// Test adding fields by creating a test record with all new fields
// Airtable will auto-create fields that don't exist when using the API

async function addFieldsViaTestRecord() {
  console.log('Adding new fields to Companies table...\n');

  // First, let's check existing fields
  console.log('Checking existing fields...');

  const records = await base('Companies').select({ maxRecords: 1 }).firstPage();
  if (records.length > 0) {
    console.log('Current fields:', Object.keys(records[0].fields));
  }

  // Create a test record with all fields we want
  // Note: Airtable will create the fields if they don't exist
  console.log('\nCreating test record with new fields...');

  try {
    const testRecord = await base('Companies').create({
      'Nombre': '_TEST_FIELD_CREATION_',
      'Phone': '0000000000',
      'Rubro': 'test',
      'Contact Name': 'Test Contact',
      'Razon Social': 'Test SRL',
      'RUT': '000000000000',
      'Email': 'test@test.com',
      'Antiguedad': 0,
      'Programa Recomendado': 'Test Program',
      'Status': 'Lead',
      'Departamento': 'Montevideo',
      'Empleados': 1,
      'Billing': '0-500k'
    });

    console.log('✅ Test record created with ID:', testRecord.id);
    console.log('Fields created:', Object.keys(testRecord.fields));

    // Delete the test record
    console.log('\nDeleting test record...');
    await base('Companies').destroy(testRecord.id);
    console.log('✅ Test record deleted');

    console.log('\n✅ All new fields should now be available in Airtable!');
    console.log('\nNew fields added:');
    console.log('  - Contact Name');
    console.log('  - Razon Social');
    console.log('  - RUT');
    console.log('  - Email');
    console.log('  - Antiguedad');
    console.log('  - Programa Recomendado');
    console.log('  - Status');

  } catch (error: any) {
    if (error.message?.includes('INVALID_VALUE_FOR_COLUMN')) {
      console.log('Note: Some fields may need to be created manually in Airtable UI');
      console.log('Error details:', error.message);
    } else {
      throw error;
    }
  }
}

addFieldsViaTestRecord().catch(console.error);
