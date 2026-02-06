/**
 * Test that enriched vectors improve semantic search
 * Queries use natural user language that previously failed
 */
import { Pinecone } from '@pinecone-database/pinecone';
import OpenAI from 'openai';

const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY! });
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY! });
const index = pc.index('ana-programs');

interface TestQuery {
  query: string;
  expectedProgram: string;
  description: string;
}

const testQueries: TestQuery[] = [
  {
    query: 'quiero exportar a Europa',
    expectedProgram: 'Implementación de la Innovación',
    description: 'Export need - should match innovation/export programs'
  },
  {
    query: 'implementar blockchain para trazabilidad',
    expectedProgram: 'Implementación de la Innovación',
    description: 'Tech implementation - should match Implementación'
  },
  {
    query: 'necesito plata para comprar maquinas',
    expectedProgram: 'Semilla ANDE',
    description: 'Financing need - should match Semilla'
  },
  {
    query: 'quiero aprovechar el suero del queso',
    expectedProgram: 'Oportunidades Circulares',
    description: 'Circular economy - should match Oportunidades Circulares'
  },
  {
    query: 'tengo una idea pero no sé si da',
    expectedProgram: 'VIN',
    description: 'Pre-business validation - should match VIN'
  },
  {
    query: 'capacitar a los gurises en manipulación de alimentos',
    expectedProgram: 'Apoyos a Empresas',
    description: 'Training need - should match INEFOP'
  },
  {
    query: 'estamos registrados en el RUNAEV',
    expectedProgram: 'RUNAEV',
    description: 'RUNAEV mention - should match RUNAEV program'
  }
];

async function runTest(test: TestQuery) {
  const embResponse = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: test.query
  });
  const embedding = embResponse.data[0].embedding;

  const results = await index.query({
    vector: embedding,
    topK: 5,
    includeMetadata: true
  });

  const matches = results.matches || [];
  const top = matches[0];
  const topProgram = (top?.metadata?.programa as string) || 'None';
  const topScore = ((top?.score || 0) * 100).toFixed(1);

  const found = topProgram.toLowerCase().includes(test.expectedProgram.toLowerCase()) ||
                test.expectedProgram.toLowerCase().includes(topProgram.toLowerCase().split(' ')[0]);

  console.log(`\n${found ? '✓' : '✗'} ${test.description}`);
  console.log(`  Query: "${test.query}"`);
  console.log(`  Expected: ${test.expectedProgram}`);
  console.log(`  Got: ${topProgram} (${topScore}%)`);

  if (!found) {
    console.log('  Top 3 results:');
    for (let i = 0; i < Math.min(3, matches.length); i++) {
      const m = matches[i];
      console.log(`    ${i+1}. ${m.metadata?.programa} (${((m.score || 0) * 100).toFixed(1)}%)`);
    }
  }

  return found;
}

async function main() {
  console.log('Testing enriched semantic search...\n');
  console.log('=' .repeat(60));

  let passed = 0;
  let failed = 0;

  for (const test of testQueries) {
    const ok = await runTest(test);
    if (ok) passed++; else failed++;
  }

  console.log('\n' + '='.repeat(60));
  console.log(`RESULTS: ${passed} passed, ${failed} failed out of ${testQueries.length}`);
  console.log('='.repeat(60));
}

main().catch(console.error);
