/**
 * Pinecone Vector Database Client
 * Manages embeddings for program data from ANDE, INEFOP, and ANII
 */

import { Pinecone } from '@pinecone-database/pinecone';
import { createEmbedding } from './openai-client.js';
import type { Institution, ProblemCategory, BillingRange } from './airtable-client.js';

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
  institution: string;                    // ANDE, INEFOP, or ANII
  programa: string;
  objetivos: string;
  beneficios: string[];
  condiciones: string[];
  targetProblems: string[];               // Problem categories this program addresses
  targetBillingRange?: string[];          // Eligible billing ranges
  departamentos?: string[];               // Target departments if applicable
  rubros?: string[];                      // Target industries if applicable
  // Comprehensive financial fields
  contrapartida?: string;                 // Counter-part contribution
  aporteEquipoDedicacion?: string;        // Team dedication payment (critical!)
  gastosReconocidos?: string[];           // Recognized expenses
  gastosExcluidos?: string[];             // Excluded expenses
  negociosExcluidos?: string[];           // Excluded business types
  cronogramaDesembolsos?: string[];       // Disbursement schedule
  videoPitch?: string;                    // Video pitch requirement
  criteriosEvaluacion?: string[];         // Evaluation criteria
  pagoIPE?: string;                       // IPE payment
  etapasProyecto?: string[];              // Project stages
  plazosEjecucion?: string;               // Execution deadlines
  // Additional important fields
  evaluacionIntermedia?: string[];        // Intermediate evaluation indicators
  urlsRelevantes?: string[];              // Important URLs
  definicionesEspeciales?: string[];      // Special definitions
  restriccionesFinancieras?: string[];    // Financial restrictions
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
    `Institution: ${program.institution || 'ANDE'}`,
    `Program: ${program.programa}`,
    `Objectives: ${program.objetivos}`,
    `Benefits: ${(program.beneficios || []).join('. ')}`,
    `Conditions: ${(program.condiciones || []).join('. ')}`,
  ];

  if (program.targetProblems?.length) {
    parts.push(`Problems addressed: ${program.targetProblems.join(', ')}`);
  }

  if (program.targetBillingRange?.length) {
    parts.push(`Billing eligibility: ${program.targetBillingRange.join(', ')}`);
  }

  if (program.departamentos?.length) {
    parts.push(`Departments: ${program.departamentos.join(', ')}`);
  }

  if (program.rubros?.length) {
    parts.push(`Industries: ${program.rubros.join(', ')}`);
  }

  // New comprehensive fields for better search
  if (program.contrapartida) {
    parts.push(`Contrapartida: ${program.contrapartida}`);
  }

  if (program.gastosReconocidos?.length) {
    parts.push(`Gastos reconocidos: ${program.gastosReconocidos.join(', ')}`);
  }

  if (program.gastosExcluidos?.length) {
    parts.push(`Gastos excluidos: ${program.gastosExcluidos.join(', ')}`);
  }

  if (program.negociosExcluidos?.length) {
    parts.push(`Negocios excluidos: ${program.negociosExcluidos.join(', ')}`);
  }

  if (program.cronogramaDesembolsos?.length) {
    parts.push(`Cronograma desembolsos: ${program.cronogramaDesembolsos.join(', ')}`);
  }

  if (program.videoPitch) {
    parts.push(`Video pitch: ${program.videoPitch}`);
  }

  if (program.criteriosEvaluacion?.length) {
    parts.push(`Criterios evaluación: ${program.criteriosEvaluacion.join(', ')}`);
  }

  if (program.pagoIPE) {
    parts.push(`Pago IPE: ${program.pagoIPE}`);
  }

  if (program.etapasProyecto?.length) {
    parts.push(`Etapas proyecto: ${program.etapasProyecto.join(', ')}`);
  }

  if (program.plazosEjecucion) {
    parts.push(`Plazos ejecución: ${program.plazosEjecucion}`);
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

  const institution = program.institution || 'ANDE';

  await index.upsert([
    {
      id: program.id,
      values: embedding,
      metadata: {
        institution,
        programa: program.programa,
        objetivos: program.objetivos,
        beneficios: program.beneficios || [],
        condiciones: program.condiciones || [],
        targetProblems: program.targetProblems || [],
        targetBillingRange: program.targetBillingRange ?? [],
        departamentos: program.departamentos ?? [],
        rubros: program.rubros ?? [],
        // New comprehensive fields
        contrapartida: program.contrapartida ?? '',
        aporteEquipoDedicacion: program.aporteEquipoDedicacion ?? '',
        gastosReconocidos: program.gastosReconocidos ?? [],
        gastosExcluidos: program.gastosExcluidos ?? [],
        negociosExcluidos: program.negociosExcluidos ?? [],
        cronogramaDesembolsos: program.cronogramaDesembolsos ?? [],
        videoPitch: program.videoPitch ?? '',
        criteriosEvaluacion: program.criteriosEvaluacion ?? [],
        pagoIPE: program.pagoIPE ?? '',
        etapasProyecto: program.etapasProyecto ?? [],
        plazosEjecucion: program.plazosEjecucion ?? '',
        // Additional important fields
        evaluacionIntermedia: program.evaluacionIntermedia ?? [],
        urlsRelevantes: program.urlsRelevantes ?? [],
        definicionesEspeciales: program.definicionesEspeciales ?? [],
        restriccionesFinancieras: program.restriccionesFinancieras ?? [],
        searchableText,
      },
    },
  ]);

  console.log(`✅ Upserted program: ${program.programa} (${institution})`);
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
            institution: program.institution,
            programa: program.programa,
            objetivos: program.objetivos,
            beneficios: program.beneficios,
            condiciones: program.condiciones,
            targetProblems: program.targetProblems,
            targetBillingRange: program.targetBillingRange ?? [],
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
    billing?: BillingRange;
    identifiedProblems?: ProblemCategory[];
    preferredInstitutions?: Institution[];
  },
  topK: number = 5
): Promise<QueryResult> {
  // Build enhanced query with company context
  const contextParts = [userQuery];

  if (companyContext.rubro) {
    contextParts.push(`Industry: ${companyContext.rubro}`);
  }
  if (companyContext.departamento) {
    contextParts.push(`Location: ${companyContext.departamento}`);
  }
  if (companyContext.empleados) {
    const size = companyContext.empleados <= 5 ? 'microenterprise' :
                 companyContext.empleados <= 20 ? 'small business' : 'medium business';
    contextParts.push(`Size: ${size} (${companyContext.empleados} employees)`);
  }
  if (companyContext.identifiedProblems?.length) {
    contextParts.push(`Needs: ${companyContext.identifiedProblems.join(', ')}`);
  }

  const enhancedQuery = contextParts.join('. ');

  // Build filter for metadata
  const filter: Record<string, unknown> = {};

  // Filter by institution if preferred
  if (companyContext.preferredInstitutions?.length) {
    filter.institution = { $in: companyContext.preferredInstitutions };
  }

  // Filter by billing range if specified
  if (companyContext.billing) {
    filter.targetBillingRange = { $in: [companyContext.billing] };
  }

  return queryPrograms(enhancedQuery, {
    topK,
    filter: Object.keys(filter).length > 0 ? filter : undefined,
  });
}

/**
 * Query programs by problem category
 */
export async function queryProgramsByProblems(
  problems: ProblemCategory[],
  options?: {
    topK?: number;
    institution?: Institution;
    billingRange?: BillingRange;
  }
): Promise<QueryResult> {
  const query = `Programs that help with: ${problems.join(', ')}`;

  const filter: Record<string, unknown> = {
    targetProblems: { $in: problems },
  };

  if (options?.institution) {
    filter.institution = options.institution;
  }

  if (options?.billingRange) {
    filter.targetBillingRange = { $in: [options.billingRange] };
  }

  return queryPrograms(query, {
    topK: options?.topK ?? 5,
    filter,
  });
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

// ===========================================
// Documentation Search (docs namespace)
// ===========================================

export interface DocChunk {
  text: string;
  score: number;
  sectionTitle: string;
  programa: string;
  institution: string;
  pageNumber: number;
}

export interface DocQueryResult {
  chunks: DocChunk[];
}

/**
 * Query documentation chunks from the "docs" namespace
 * Used for procedural questions about recommended programs
 */
export async function queryDocs(
  query: string,
  options?: {
    topK?: number;
    institution?: string;
    programa?: string;
  }
): Promise<DocQueryResult> {
  const embedding = await createEmbedding(query);
  const docsIndex = index.namespace('docs');

  const filter: Record<string, unknown> = {};
  if (options?.institution) filter.institution = options.institution;
  if (options?.programa) filter.programa = options.programa;

  const result = await docsIndex.query({
    vector: embedding,
    topK: options?.topK ?? 3,
    includeMetadata: true,
    filter: Object.keys(filter).length > 0 ? filter : undefined,
  });

  return {
    chunks: result.matches?.map(m => ({
      text: (m.metadata?.text as string) ?? '',
      score: m.score ?? 0,
      sectionTitle: (m.metadata?.sectionTitle as string) ?? '',
      programa: (m.metadata?.programa as string) ?? '',
      institution: (m.metadata?.institution as string) ?? '',
      pageNumber: (m.metadata?.pageNumber as number) ?? 0,
    })) ?? [],
  };
}

export { pinecone, index };
