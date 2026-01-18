/**
 * Store Program Script
 * Takes extracted program JSON and stores in Airtable, then syncs to Pinecone
 *
 * Usage: npx tsx scripts/store-program.ts '<json>'
 * Or pipe: echo '{"programa":"..."}' | npx tsx scripts/store-program.ts
 */

import { upsertProgram, type Institution, type ProblemCategory } from './utils/airtable-client.js';
import { upsertProgram as upsertToPinecone } from './utils/pinecone-client.js';

interface ExtractedProgram {
  institution?: string;
  programa: string;
  objetivos: string;
  beneficios: string[];
  requisitos: string[];
  contacto?: string;
}

async function main() {
  let jsonInput: string;

  // Get JSON from command line args or stdin
  if (process.argv[2]) {
    jsonInput = process.argv[2];
  } else {
    // Read from stdin
    const chunks: Buffer[] = [];
    for await (const chunk of process.stdin) {
      chunks.push(chunk);
    }
    jsonInput = Buffer.concat(chunks).toString('utf-8');
  }

  if (!jsonInput.trim()) {
    console.error('❌ No JSON input provided');
    console.log('\nUsage:');
    console.log('  npx tsx scripts/store-program.ts \'{"programa":"...", "objetivos":"...", "beneficios":[], "requisitos":[]}\'');
    console.log('  echo \'{"programa":"..."}\' | npx tsx scripts/store-program.ts');
    process.exit(1);
  }

  try {
    const extracted: ExtractedProgram = JSON.parse(jsonInput);

    console.log('📥 Received program data:');
    console.log(`   Programa: ${extracted.programa}`);
    console.log(`   Institution: ${extracted.institution || 'ANDE'}`);

    // Store in Airtable
    console.log('\n📤 Upserting to Airtable...');

    // Use current year for default dates if not provided
    const currentYear = new Date().getFullYear();
    const defaultStart = `${currentYear}-01-01`;
    const defaultEnd = `${currentYear}-12-31`;

    const program = await upsertProgram({
      institution: (extracted.institution as Institution) || 'ANDE',
      programa: extracted.programa,
      objetivos: extracted.objetivos,
      ventanaPostulacionInicio: defaultStart,
      ventanaPostulacionFin: defaultEnd,
      condicionesPostulante: extracted.requisitos || [],
      beneficios: extracted.beneficios || [],
      requisitos: extracted.requisitos || [],
      targetProblems: [] as ProblemCategory[],
      contacto: extracted.contacto || 'ande.org.uy',
    });

    console.log(`✅ Stored in Airtable (ID: ${program.id})`);

    // Sync to Pinecone
    console.log('\n📤 Upserting to Pinecone...');
    await upsertToPinecone({
      id: program.id,
      programa: program.programa,
      objetivos: program.objetivos,
      beneficios: program.beneficios,
      condiciones: program.condicionesPostulante,
    });

    console.log('✅ Synced to Pinecone');

    console.log('\n🎉 Program stored successfully!');
    console.log(JSON.stringify({
      success: true,
      airtableId: program.id,
      programa: program.programa,
    }, null, 2));

  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

main();
