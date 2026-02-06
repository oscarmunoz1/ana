/**
 * Check what targetProblems each program has in Pinecone
 */
import { Pinecone } from '@pinecone-database/pinecone';

const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY! });
const index = pc.index('ana-programs');

async function main() {
  // Query all programs
  const stats = await index.describeIndexStats();
  console.log(`Total vectors: ${stats.totalRecordCount}`);

  // Fetch all programs by querying with a dummy vector
  const dummyVector = new Array(1536).fill(0);
  dummyVector[0] = 1;

  const results = await index.query({
    vector: dummyVector,
    topK: 20,
    includeMetadata: true
  });

  console.log('\nProgram -> targetProblems mapping:\n');
  console.log('=' .repeat(80));

  for (const match of results.matches || []) {
    const meta = match.metadata as any;
    const programa = meta.programa || 'Unknown';
    const targetProblems = meta.targetProblems || [];
    const institution = meta.institution || 'Unknown';

    console.log(`\n${programa} (${institution})`);
    console.log(`  targetProblems: ${targetProblems.length > 0 ? targetProblems.join(', ') : '(NONE!)'}`);
  }
}

main().catch(console.error);
