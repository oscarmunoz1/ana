/**
 * Pinecone Vector Database Client
 * Manages embeddings for ANDE program fichas
 */

import { Pinecone } from '@pinecone-database/pinecone';
import { createEmbedding } from './openai-client.js';

// Environment validation
const PINECONE_API_KEY = process.env.PINECONE_API_KEY;
const PINECONE_INDEX_NAME = process.env.PINECONE_INDEX_NAME ?? 'ana-programs';

if (!PINECONE_API_KEY) {
  throw new Error('PINECONE_API_KEY is required');
}

// Initialize Pinecone client
const pinecone = new Pinecone({
  apiKey: PINECONE_API_KEY,
});

// Get index reference
const index = pinecone.index(PINECONE_INDEX_NAME);

// ===========================================
// Type Definitions
// ===========================================

export interface ProgramVector {
  id: string;
  programa: string;
  objetivos: string;
  beneficios: string[];
  condiciones: string[];
  departamentos?: string[]; // Target departments if applicable
  rubros?: string[]; // Target industries if applicable
}

export interface VectorMatch {
  id: string;
  score: number;
  metadata: Record<string, unknown>;
}

export interface QueryResult {
  matches: VectorMatch[];
  totalCount: number;
}

// ===========================================
// Helper Functions
// ===========================================

/**
 * Create a searchable text representation of a program
 * This text is used for embedding generation
 */
function createSearchableText(program: ProgramVector): string {
  const parts = [
    `Programa: ${program.programa}`,
    `Objetivos: ${program.objetivos}`,
    `Beneficios: ${program.beneficios.join('. ')}`,
    `Condiciones: ${program.condiciones.join('. ')}`,
  ];

  if (program.departamentos?.length) {
    parts.push(`Departamentos: ${program.departamentos.join(', ')}`);
  }

  if (program.rubros?.length) {
    parts.push(`Rubros: ${program.rubros.join(', ')}`);
  }

  return parts.join('\n');
}

// ===========================================
// Vector Operations
// ===========================================

/**
 * Upsert a program into the vector database
 */
export async function upsertProgram(program: ProgramVector): Promise<void> {
  const searchableText = createSearchableText(program);
  const embedding = await createEmbedding(searchableText);

  await index.upsert([
    {
      id: program.id,
      values: embedding,
      metadata: {
        programa: program.programa,
        objetivos: program.objetivos,
        beneficios: program.beneficios,
        condiciones: program.condiciones,
        departamentos: program.departamentos ?? [],
        rubros: program.rubros ?? [],
        searchableText,
      },
    },
  ]);

  console.log(`✅ Upserted program: ${program.programa} (${program.id})`);
}

/**
 * Upsert multiple programs in batch
 */
export async function upsertProgramsBatch(programs: ProgramVector[]): Promise<void> {
  // Process in batches of 100 (Pinecone limit)
  const batchSize = 100;

  for (let i = 0; i < programs.length; i += batchSize) {
    const batch = programs.slice(i, i + batchSize);

    // Generate embeddings in parallel
    const vectors = await Promise.all(
      batch.map(async (program) => {
        const searchableText = createSearchableText(program);
        const embedding = await createEmbedding(searchableText);

        return {
          id: program.id,
          values: embedding,
          metadata: {
            programa: program.programa,
            objetivos: program.objetivos,
            beneficios: program.beneficios,
            condiciones: program.condiciones,
            departamentos: program.departamentos ?? [],
            rubros: program.rubros ?? [],
            searchableText,
          },
        };
      })
    );

    await index.upsert(vectors);
    console.log(`✅ Upserted batch ${Math.floor(i / batchSize) + 1} (${vectors.length} programs)`);
  }
}

/**
 * Query programs by semantic similarity
 */
export async function queryPrograms(
  query: string,
  options?: {
    topK?: number;
    filter?: Record<string, unknown>;
  }
): Promise<QueryResult> {
  const queryEmbedding = await createEmbedding(query);

  const results = await index.query({
    vector: queryEmbedding,
    topK: options?.topK ?? 5,
    includeMetadata: true,
    filter: options?.filter,
  });

  const matches: VectorMatch[] = results.matches.map((match) => ({
    id: match.id,
    score: match.score ?? 0,
    metadata: match.metadata ?? {},
  }));

  return {
    matches,
    totalCount: matches.length,
  };
}

/**
 * Query programs with company context for better matching
 */
export async function queryProgramsForCompany(
  userQuery: string,
  companyContext: {
    rubro?: string;
    departamento?: string;
    empleados?: number;
  },
  topK: number = 5
): Promise<QueryResult> {
  // Build enhanced query with company context
  const contextParts = [userQuery];

  if (companyContext.rubro) {
    contextParts.push(`Rubro: ${companyContext.rubro}`);
  }
  if (companyContext.departamento) {
    contextParts.push(`Ubicación: ${companyContext.departamento}`);
  }
  if (companyContext.empleados) {
    const size = companyContext.empleados <= 5 ? 'microempresa' :
                 companyContext.empleados <= 20 ? 'pequeña empresa' : 'mediana empresa';
    contextParts.push(`Tamaño: ${size} (${companyContext.empleados} empleados)`);
  }

  const enhancedQuery = contextParts.join('. ');

  return queryPrograms(enhancedQuery, { topK });
}

/**
 * Delete a program from the vector database
 */
export async function deleteProgram(id: string): Promise<void> {
  await index.deleteOne(id);
  console.log(`🗑️ Deleted program: ${id}`);
}

/**
 * Delete all programs (use with caution!)
 */
export async function deleteAllPrograms(): Promise<void> {
  await index.deleteAll();
  console.log('🗑️ Deleted all programs from index');
}

/**
 * Get index statistics
 */
export async function getIndexStats(): Promise<{
  totalVectors: number;
  dimension: number;
}> {
  const stats = await index.describeIndexStats();

  return {
    totalVectors: stats.totalRecordCount ?? 0,
    dimension: stats.dimension ?? 0,
  };
}

export { pinecone, index };
