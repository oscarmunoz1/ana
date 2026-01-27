/**
 * Fix ANII program's targetProblems to use consistent format
 * The issue: ANII uses English lowercase, others use Spanish uppercase
 */
import { Pinecone } from '@pinecone-database/pinecone';
import OpenAI from 'openai';

const pinecone = new Pinecone({ apiKey: process.env.PINECONE_API_KEY! });
const index = pinecone.index('ana-programs');
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY! });

async function updateAniiProgram() {
  // Search for ANII program
  const response = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: 'Apoyo a Emprendimientos Innovadores ANII capital semilla innovacion'
  });

  const results = await index.query({
    vector: response.data[0].embedding,
    topK: 1,
    includeMetadata: true,
    filter: { institution: 'ANII' }
  });

  if (!results.matches || results.matches.length === 0) {
    console.log('ANII program not found!');
    return;
  }

  const match = results.matches[0];
  const meta = match.metadata as Record<string, unknown>;

  console.log('Found ANII program:', meta.programa);
  console.log('Current targetProblems:', meta.targetProblems);
  console.log('');

  // Update with corrected targetProblems (Spanish uppercase to match LLM extraction)
  const updatedMeta = {
    ...meta,
    targetProblems: ['FINANCIAMIENTO', 'INNOVACION', 'CAPACITACION', 'EXPORTACION']
  };

  // Create new embedding for the searchable text
  const searchText = meta.searchableText as string;
  const embedding = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: searchText
  });

  // Upsert with corrected metadata
  await index.upsert([{
    id: match.id,
    values: embedding.data[0].embedding,
    metadata: updatedMeta
  }]);

  console.log('✅ Updated ANII program with corrected targetProblems:');
  console.log(updatedMeta.targetProblems);
}

updateAniiProgram().catch(console.error);
