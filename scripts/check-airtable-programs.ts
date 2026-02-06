/**
 * Check what targetProblems Airtable has for each program
 */
import { getAllPrograms } from './utils/airtable-client.js';

async function main() {
  const programs = await getAllPrograms();

  console.log(`Found ${programs.length} programs in Airtable:\n`);
  console.log('=' .repeat(80));

  for (const p of programs) {
    console.log(`\n${p.programa} (${p.institution})`);
    console.log(`  targetProblems: ${JSON.stringify(p.targetProblems)}`);
  }
}

main().catch(console.error);
