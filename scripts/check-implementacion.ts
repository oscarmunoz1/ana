import { Pinecone } from '@pinecone-database/pinecone';
import OpenAI from 'openai';

const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY! });
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY! });
const index = pc.index('ana-programs');

async function main() {
  // Query for Implementación de la Innovación
  const embResponse = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: 'Implementación de la Innovación ANII'
  });
  const embedding = embResponse.data[0].embedding;

  const results = await index.query({
    vector: embedding,
    topK: 5,
    includeMetadata: true
  });

  console.log('Results for "Implementación de la Innovación":');
  for (const match of results.matches || []) {
    const meta = match.metadata as any;
    console.log(`\n${meta.programa} (${(match.score! * 100).toFixed(1)}%)`);
    console.log(`  ID: ${match.id}`);
    console.log(`  targetProblems: ${JSON.stringify(meta.targetProblems)}`);
  }
}

main().catch(console.error);
