/**
 * Vector Store Management Script
 * Utilities for managing Pinecone vector database
 *
 * Usage: npx tsx scripts/vector-store.ts <command> [args]
 */

import {
  upsertProgram,
  upsertProgramsBatch,
  queryPrograms,
  queryProgramsForCompany,
  deleteProgram,
  deleteAllPrograms,
  getIndexStats,
  type ProgramVector,
  type QueryResult,
} from './utils/pinecone-client.js';
import { getAllPrograms, type Program } from './utils/airtable-client.js';

// ===========================================
// Sync Functions
// ===========================================

/**
 * Sync all programs from Airtable to Pinecone
 */
export async function syncFromAirtable(): Promise<void> {
  console.log('📥 Fetching programs from Airtable...');

  const programs = await getAllPrograms();
  console.log(`Found ${programs.length} programs`);

  if (programs.length === 0) {
    console.log('No programs to sync');
    return;
  }

  // Convert to vector format (include ALL fields for proper enrichment and scoring)
  const vectorPrograms: ProgramVector[] = programs.map((p: Program) => ({
    id: p.id,
    institution: p.institution,
    programa: p.programa,
    objetivos: p.objetivos,
    beneficios: p.beneficios,
    condiciones: p.condicionesPostulante,
    targetProblems: p.targetProblems || [],
    targetBillingRange: p.targetBillingRange,
    departamentos: p.departamentos,
    rubros: p.rubros,
    contrapartida: p.contrapartida,
    aporteEquipoDedicacion: p.aporteEquipoDedicacion,
    gastosReconocidos: p.gastosReconocidos,
    gastosExcluidos: p.gastosExcluidos,
    negociosExcluidos: p.negociosExcluidos,
    cronogramaDesembolsos: p.cronogramaDesembolsos,
    videoPitch: p.videoPitch,
    criteriosEvaluacion: p.criteriosEvaluacion,
    pagoIPE: p.pagoIPE,
    etapasProyecto: p.etapasProyecto,
    plazosEjecucion: p.plazosEjecucion,
  }));

  console.log('📤 Upserting to Pinecone...');
  await upsertProgramsBatch(vectorPrograms);

  console.log(`✅ Synced ${programs.length} programs to Pinecone`);
}

/**
 * Search programs by natural language query
 */
export async function searchPrograms(
  query: string,
  topK: number = 5
): Promise<QueryResult> {
  console.log(`🔍 Searching for: "${query}"`);

  const results = await queryPrograms(query, { topK });

  console.log(`Found ${results.matches.length} matches:\n`);

  for (const match of results.matches) {
    const score = (match.score * 100).toFixed(1);
    const programa = match.metadata.programa as string;
    const objetivos = (match.metadata.objetivos as string).substring(0, 150);

    console.log(`📌 ${programa} (${score}% match)`);
    console.log(`   ${objetivos}...`);
    console.log('');
  }

  return results;
}

/**
 * Search programs with company context
 */
export async function searchForCompany(
  query: string,
  company: {
    rubro?: string;
    departamento?: string;
    empleados?: number;
  },
  topK: number = 5
): Promise<QueryResult> {
  console.log(`🔍 Searching for: "${query}"`);
  console.log(`   Company context:`, company);

  const results = await queryProgramsForCompany(query, company, topK);

  console.log(`\nFound ${results.matches.length} matches:\n`);

  for (const match of results.matches) {
    const score = (match.score * 100).toFixed(1);
    const programa = match.metadata.programa as string;

    console.log(`📌 ${programa} (${score}% match)`);
  }

  return results;
}

/**
 * Display index statistics
 */
export async function showStats(): Promise<void> {
  console.log('📊 Fetching index statistics...');

  const stats = await getIndexStats();

  console.log(`
Pinecone Index Statistics:
  Total Vectors: ${stats.totalVectors}
  Dimension: ${stats.dimension}
  `);
}

/**
 * Clear all vectors (use with caution!)
 */
export async function clearAll(confirm: boolean = false): Promise<void> {
  if (!confirm) {
    console.log('⚠️  This will delete ALL vectors from the index!');
    console.log('   Run with --confirm to proceed');
    return;
  }

  console.log('🗑️  Deleting all vectors...');
  await deleteAllPrograms();
  console.log('✅ All vectors deleted');
}

// ===========================================
// CLI Entry Point
// ===========================================

async function main() {
  const args = process.argv.slice(2);
  const command = args[0];

  if (!command) {
    console.log(`
Ana - Vector Store Management

Commands:
  sync              Sync all programs from Airtable to Pinecone
  search <query>    Search programs by natural language
  stats             Show index statistics
  clear             Delete all vectors (requires --confirm)

Examples:
  npx tsx scripts/vector-store.ts sync
  npx tsx scripts/vector-store.ts search "programa para exportar alimentos"
  npx tsx scripts/vector-store.ts search "digitalización" --top 3
  npx tsx scripts/vector-store.ts stats
  npx tsx scripts/vector-store.ts clear --confirm
    `);
    process.exit(0);
  }

  try {
    switch (command) {
      case 'sync':
        await syncFromAirtable();
        break;

      case 'search': {
        const query = args.slice(1).filter((a) => !a.startsWith('--')).join(' ');
        const topKArg = args.find((a) => a.startsWith('--top'));
        const topK = topKArg ? parseInt(topKArg.split('=')[1] ?? '5', 10) : 5;

        if (!query) {
          console.error('❌ Please provide a search query');
          process.exit(1);
        }

        await searchPrograms(query, topK);
        break;
      }

      case 'stats':
        await showStats();
        break;

      case 'clear':
        await clearAll(args.includes('--confirm'));
        break;

      default:
        console.error(`❌ Unknown command: ${command}`);
        process.exit(1);
    }
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

// Export functions for use in other scripts
export {
  upsertProgram,
  upsertProgramsBatch,
  queryPrograms,
  queryProgramsForCompany,
  deleteProgram,
  getIndexStats,
};

// Run if called directly
main();
