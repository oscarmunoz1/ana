/**
 * Pinecone Vector Database Client
 * Manages embeddings for program data from ANDE, INEFOP, and ANII
 */

import { Pinecone } from '@pinecone-database/pinecone';
import OpenAI from 'openai';
import { createEmbedding } from './openai-client.js';
import type { Institution, ProblemCategory, BillingRange } from './airtable-client.js';
import * as fs from 'fs';
import * as path from 'path';

// Separate OpenAI client for LLM user example generation
// Uses base gpt-4o-mini (not fine-tuned) for reliable JSON mode
const openaiForExamples = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Cache file for LLM-generated user examples (avoids regenerating on every sync)
const CACHE_DIR = path.join(process.cwd(), '.cache');
const USER_EXAMPLES_CACHE_FILE = path.join(CACHE_DIR, 'user-examples-cache.json');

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
// LLM-Based User Example Generation (Scalable)
// ===========================================

interface UserExamplesCache {
  version: number;
  programs: Record<string, {
    examples: string[];
    generatedAt: string;
    programHash: string;  // Hash of program data to detect changes
  }>;
}

/**
 * Simple hash function to detect program changes
 */
function hashProgram(program: ProgramVector): string {
  const data = `${program.programa}|${program.objetivos}|${(program.beneficios || []).join(',')}`;
  let hash = 0;
  for (let i = 0; i < data.length; i++) {
    const char = data.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return hash.toString(16);
}

/**
 * Load cached user examples from disk
 */
function loadExamplesCache(): UserExamplesCache {
  try {
    if (fs.existsSync(USER_EXAMPLES_CACHE_FILE)) {
      const data = fs.readFileSync(USER_EXAMPLES_CACHE_FILE, 'utf-8');
      return JSON.parse(data);
    }
  } catch (e) {
    console.warn('⚠️ Could not load user examples cache, will regenerate');
  }
  return { version: 1, programs: {} };
}

/**
 * Save user examples cache to disk
 */
function saveExamplesCache(cache: UserExamplesCache): void {
  try {
    if (!fs.existsSync(CACHE_DIR)) {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
    }
    fs.writeFileSync(USER_EXAMPLES_CACHE_FILE, JSON.stringify(cache, null, 2));
  } catch (e) {
    console.warn('⚠️ Could not save user examples cache');
  }
}

/**
 * Generate user-language examples for a program using GPT-4o-mini.
 * This is the scalable approach - works for any new program automatically.
 *
 * @param program - The program to generate examples for
 * @param forceRegenerate - If true, ignores cache and regenerates
 * @returns Array of user phrases that would match this program
 */
async function generateUserExamplesWithLLM(
  program: ProgramVector,
  forceRegenerate: boolean = false
): Promise<string[]> {
  const cache = loadExamplesCache();
  const programHash = hashProgram(program);
  const cached = cache.programs[program.programa];

  // Return cached if valid and not forcing regeneration
  if (!forceRegenerate && cached && cached.programHash === programHash) {
    return cached.examples;
  }

  console.log(`  🤖 Generating user examples for: ${program.programa}`);

  try {
    // Use base gpt-4o-mini (not fine-tuned) for reliable JSON mode
    const completion = await openaiForExamples.chat.completions.create({
      model: 'gpt-4o-mini',
      temperature: 0.8,
      max_tokens: 500,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `Sos un experto en PyMEs uruguayas. Tu tarea es generar frases REALISTAS que un empresario uruguayo diría cuando necesita este tipo de programa.

REGLAS:
1. Usá lenguaje COLOQUIAL uruguayo (vos, "plata", "gurises", "ta", etc.)
2. Incluí variaciones: formal e informal
3. Incluí el PROBLEMA que el usuario tiene, no el nombre del programa
4. Las frases deben ser cortas (5-15 palabras)
5. Genera EXACTAMENTE 12 frases distintas
6. NO menciones el nombre del programa ni la institución

Respondé con JSON: {"examples": ["frase 1", "frase 2", ...]}`
        },
        {
          role: 'user',
          content: `Programa: ${program.programa}
Institución: ${program.institution || 'ANDE'}
Objetivos: ${program.objetivos}
Beneficios: ${(program.beneficios || []).slice(0, 5).join('. ')}
Problemas que resuelve: ${(program.targetProblems || []).join(', ') || 'general'}`
        }
      ]
    });

    const response = completion.choices[0]?.message?.content || '{}';

    // Parse the response
    let examples: string[];
    try {
      const parsed = JSON.parse(response);
      examples = Array.isArray(parsed) ? parsed : parsed.examples || parsed.phrases || [];
    } catch {
      // If JSON parsing fails, try to extract array from response
      const match = response.match(/\[[\s\S]*\]/);
      examples = match ? JSON.parse(match[0]) : [];
    }

    // Validate and clean examples
    examples = examples
      .filter((e): e is string => typeof e === 'string' && e.length > 3)
      .slice(0, 12);

    if (examples.length === 0) {
      console.warn(`  ⚠️ No examples generated for ${program.programa}, using fallback`);
      return [];
    }

    // Cache the result
    cache.programs[program.programa] = {
      examples,
      generatedAt: new Date().toISOString(),
      programHash
    };
    saveExamplesCache(cache);

    console.log(`  ✅ Generated ${examples.length} examples for ${program.programa}`);
    return examples;

  } catch (error) {
    console.error(`  ❌ Failed to generate examples for ${program.programa}:`, error);
    return [];
  }
}

/**
 * Clear the user examples cache (useful for forcing regeneration)
 */
export function clearUserExamplesCache(): void {
  try {
    if (fs.existsSync(USER_EXAMPLES_CACHE_FILE)) {
      fs.unlinkSync(USER_EXAMPLES_CACHE_FILE);
      console.log('🗑️ Cleared user examples cache');
    }
  } catch (e) {
    console.warn('⚠️ Could not clear user examples cache');
  }
}

// ===========================================
// User Language Enrichment (Expert Practice)
// ===========================================

/**
 * Maps problem categories to user-language examples.
 * These are GENERIC examples that apply to any program with this problem type.
 * Used as a base layer - LLM generates program-specific examples on top.
 *
 * BEST PRACTICE: Enrich vectors at ingestion time, not query augmentation.
 * Reference: "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks" (Lewis et al.)
 */
const PROBLEM_USER_EXAMPLES: Record<string, string[]> = {
  'FINANCIAMIENTO': [
    'necesito plata', 'preciso financiamiento', 'busco capital', 'quiero un préstamo',
    'necesito fondos para invertir', 'quiero comprar maquinaria', 'necesito equipamiento',
    'busco subsidio', 'quiero ayuda económica', 'necesito dinero para crecer',
    'no tengo capital', 'quiero expandir pero no tengo plata'
  ],
  'CAPACITACION': [
    'quiero capacitar', 'necesito entrenar al personal', 'mis empleados necesitan cursos',
    'formación para trabajadores', 'necesito que aprendan', 'cursos para mi equipo',
    'capacitación en manipulación de alimentos', 'entrenar a los gurises',
    'mejorar las habilidades del equipo', 'educación para empleados'
  ],
  'INNOVACION': [
    'quiero innovar', 'necesito tecnología nueva', 'implementar blockchain',
    'sistema de trazabilidad', 'proyecto innovador', 'I+D', 'investigación y desarrollo',
    'nueva tecnología', 'digitalizar mi negocio', 'automatizar procesos',
    'modernizar la empresa', 'implementar software', 'solución tecnológica'
  ],
  'EXPORTACION': [
    'quiero exportar', 'vender al exterior', 'mercado internacional',
    'exportar a Europa', 'exportar a Brasil', 'exportar a Argentina',
    'comercio exterior', 'expandir internacionalmente', 'abrir mercados',
    'vender afuera', 'clientes en el extranjero'
  ],
  'SOSTENIBILIDAD': [
    'ser más sustentable', 'economía circular', 'aprovechar residuos',
    'reducir desperdicios', 'energía renovable', 'huella de carbono',
    'medio ambiente', 'reciclaje', 'reutilizar materiales',
    'producción limpia', 'eficiencia energética', 'bioeconomía'
  ],
  'HABILITACION': [
    'necesito habilitación', 'registro sanitario', 'bromatología',
    'certificación', 'habilitar el local', 'permisos', 'normativas',
    'requisitos legales', 'documentación', 'estar en regla'
  ],
  'EXPANSION': [
    'quiero crecer', 'expandir el negocio', 'abrir otra sucursal',
    'contratar más gente', 'aumentar producción', 'escalar',
    'llegar a más clientes', 'mercado más grande', 'crecer la empresa'
  ],
  'VALIDACION': [
    'validar mi idea', 'no sé si da', 'es viable', 'tengo una idea',
    'quiero emprender', 'antes de invertir', 'testear el mercado',
    'ver si funciona', 'es una idea que tenemos', 'todavía no arranqué'
  ],
  'ASISTENCIA_TECNICA': [
    'necesito asesoramiento', 'ayuda técnica', 'consultoría',
    'mejorar procesos', 'optimizar', 'no sé cómo hacerlo',
    'necesito un experto', 'orientación', 'acompañamiento'
  ]
};

/**
 * Generate user-language enrichment text for a program.
 * Uses a two-layer approach:
 * 1. Generic problem-based examples (from PROBLEM_USER_EXAMPLES - free, instant)
 * 2. Program-specific examples (from LLM - scalable, cached)
 *
 * @param program - The program to enrich
 * @param useLLM - Whether to use LLM for program-specific examples (default: true)
 * @returns Enrichment text to append to searchableText
 */
async function generateUserLanguageEnrichment(
  program: ProgramVector,
  useLLM: boolean = true
): Promise<string> {
  const enrichmentParts: string[] = [];

  // Layer 1: Generic problem-based examples (free, instant)
  if (program.targetProblems?.length) {
    const problemExamples: string[] = [];
    for (const problem of program.targetProblems) {
      const examples = PROBLEM_USER_EXAMPLES[problem];
      if (examples) {
        // Take first 5 examples to avoid token bloat
        problemExamples.push(...examples.slice(0, 5));
      }
    }
    if (problemExamples.length > 0) {
      enrichmentParts.push(`User needs examples: ${problemExamples.join(', ')}`);
    }
  }

  // Layer 2: LLM-generated program-specific examples (scalable, cached)
  if (useLLM) {
    const llmExamples = await generateUserExamplesWithLLM(program);
    if (llmExamples.length > 0) {
      enrichmentParts.push(`Common user phrases: ${llmExamples.join(', ')}`);
    }
  }

  return enrichmentParts.join('\n');
}

// ===========================================
// Helper Functions
// ===========================================

/**
 * Create a searchable text representation of a program
 * This text is used for embedding generation
 *
 * EXPERT PRACTICE: Combines official terminology with user-language examples
 * to enable semantic search to match both bureaucratic and natural language.
 *
 * @param program - The program to create searchable text for
 * @param useLLM - Whether to use LLM for program-specific examples (default: true)
 */
async function createSearchableText(program: ProgramVector, useLLM: boolean = true): Promise<string> {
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

  // Add user-language enrichment for better semantic matching
  const userEnrichment = await generateUserLanguageEnrichment(program, useLLM);
  if (userEnrichment) {
    parts.push('');  // Empty line separator
    parts.push('--- User Language Examples ---');
    parts.push(userEnrichment);
  }

  return parts.join('\n');
}

// ===========================================
// Vector Operations
// ===========================================

/**
 * Upsert a program into the vector database
 * @param program - The program to upsert
 * @param useLLM - Whether to use LLM for generating user examples (default: true)
 */
export async function upsertProgram(program: ProgramVector, useLLM: boolean = true): Promise<void> {
  const searchableText = await createSearchableText(program, useLLM);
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
 * @param programs - The programs to upsert
 * @param useLLM - Whether to use LLM for generating user examples (default: true)
 */
export async function upsertProgramsBatch(programs: ProgramVector[], useLLM: boolean = true): Promise<void> {
  // Process in batches of 100 (Pinecone limit)
  const batchSize = 100;

  for (let i = 0; i < programs.length; i += batchSize) {
    const batch = programs.slice(i, i + batchSize);

    // Generate searchable text (with LLM examples) and embeddings
    // Note: LLM calls are cached, so this is efficient after first run
    const vectors = await Promise.all(
      batch.map(async (program) => {
        const searchableText = await createSearchableText(program, useLLM);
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
