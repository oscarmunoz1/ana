/**
 * Airtable Sync Script
 * Utilities for managing Airtable data and syncing with other services
 *
 * Usage: npx tsx scripts/airtable-sync.ts <command> [args]
 */

import {
  getAllPrograms,
  getProgramById,
  getCompanyByWhatsApp,
  createCompany,
  updateCompany,
  logConversation,
  getConversationsByCompany,
  createMatch,
  type Program,
  type Company,
  type Conversation,
  type Match,
} from './utils/airtable-client.js';
import { upsertProgramsBatch, type ProgramVector } from './utils/pinecone-client.js';

// ===========================================
// Sync Functions
// ===========================================

/**
 * List all programs in Airtable
 */
export async function listPrograms(): Promise<Program[]> {
  console.log('📋 Fetching programs from Airtable...');

  const programs = await getAllPrograms();

  console.log(`\nFound ${programs.length} programs:\n`);

  for (const program of programs) {
    console.log(`📌 ${program.programa}`);
    console.log(`   ID: ${program.id}`);
    console.log(`   Ventana: ${program.ventanaPostulacionInicio} - ${program.ventanaPostulacionFin}`);
    console.log(`   Beneficios: ${program.beneficios.length} items`);
    console.log('');
  }

  return programs;
}

/**
 * Sync all programs from Airtable to Pinecone
 */
export async function syncToVector(): Promise<void> {
  console.log('🔄 Syncing Airtable → Pinecone...');

  const programs = await getAllPrograms();
  console.log(`Found ${programs.length} programs`);

  if (programs.length === 0) {
    console.log('No programs to sync');
    return;
  }

  // Convert to vector format
  const vectorPrograms: ProgramVector[] = programs.map((p) => ({
    id: p.id,
    programa: p.programa,
    objetivos: p.objetivos,
    beneficios: p.beneficios,
    condiciones: p.condicionesPostulante,
  }));

  console.log('📤 Upserting to Pinecone...');
  await upsertProgramsBatch(vectorPrograms);

  console.log(`✅ Synced ${programs.length} programs`);
}

/**
 * Get or create a company profile by WhatsApp number
 */
export async function getOrCreateCompany(
  whatsappNumber: string,
  defaultData?: Partial<Omit<Company, 'id' | 'createdAt' | 'whatsappNumber'>>
): Promise<Company> {
  console.log(`👤 Looking up company: ${whatsappNumber}`);

  let company = await getCompanyByWhatsApp(whatsappNumber);

  if (company) {
    console.log(`Found existing company: ${company.nombre}`);
    return company;
  }

  console.log('Creating new company profile...');

  company = await createCompany({
    rut: defaultData?.rut ?? '',
    nombre: defaultData?.nombre ?? 'Nuevo Usuario',
    rubro: defaultData?.rubro ?? '',
    departamento: defaultData?.departamento ?? '',
    empleados: defaultData?.empleados ?? 0,
    antiguedad: defaultData?.antiguedad ?? 0,
    whatsappNumber,
  });

  console.log(`✅ Created company: ${company.nombre} (${company.id})`);
  return company;
}

/**
 * Update company profile fields
 */
export async function updateCompanyProfile(
  whatsappNumber: string,
  updates: Partial<Omit<Company, 'id' | 'createdAt' | 'whatsappNumber'>>
): Promise<Company | null> {
  const company = await getCompanyByWhatsApp(whatsappNumber);

  if (!company) {
    console.error(`❌ Company not found: ${whatsappNumber}`);
    return null;
  }

  console.log(`📝 Updating company: ${company.nombre}`);
  const updated = await updateCompany(company.id, updates);

  console.log('✅ Company updated');
  return updated;
}

/**
 * Log a conversation turn
 */
export async function logConversationTurn(
  whatsappNumber: string,
  userMessage: string,
  assistantMessage: string,
  intent: string
): Promise<Conversation> {
  // Get or create company first
  const company = await getOrCreateCompany(whatsappNumber);

  console.log(`💬 Logging conversation for ${company.nombre}`);

  const conversation = await logConversation({
    companyId: company.id,
    whatsappNumber,
    userMessage,
    assistantMessage,
    intent,
  });

  console.log(`✅ Conversation logged (${conversation.id})`);
  return conversation;
}

/**
 * Get conversation history for a company
 */
export async function getHistory(whatsappNumber: string): Promise<Conversation[]> {
  const company = await getCompanyByWhatsApp(whatsappNumber);

  if (!company) {
    console.log('No company found for this number');
    return [];
  }

  console.log(`📜 Fetching history for ${company.nombre}...`);

  const conversations = await getConversationsByCompany(company.id);

  console.log(`Found ${conversations.length} conversations:\n`);

  for (const conv of conversations.slice(0, 10)) {
    console.log(`[${conv.createdAt}] ${conv.intent}`);
    console.log(`  User: ${conv.userMessage.substring(0, 50)}...`);
    console.log(`  Ana: ${conv.assistantMessage.substring(0, 50)}...`);
    console.log('');
  }

  return conversations;
}

/**
 * Record a program match for a company
 */
export async function recordMatch(
  whatsappNumber: string,
  programId: string,
  score: number,
  reason: string
): Promise<Match | null> {
  const company = await getCompanyByWhatsApp(whatsappNumber);

  if (!company) {
    console.error(`❌ Company not found: ${whatsappNumber}`);
    return null;
  }

  console.log(`🎯 Recording match for ${company.nombre}`);

  const match = await createMatch({
    companyId: company.id,
    programId,
    score,
    reason,
    status: 'pending',
  });

  console.log(`✅ Match recorded (${match.id})`);
  return match;
}

/**
 * Export data summary
 */
export async function exportSummary(): Promise<void> {
  console.log('📊 Generating data summary...\n');

  const programs = await getAllPrograms();

  console.log('=== PROGRAMS ===');
  console.log(`Total: ${programs.length}\n`);

  for (const p of programs) {
    console.log(`${p.programa}`);
    console.log(`  Ventana: ${p.ventanaPostulacionInicio} → ${p.ventanaPostulacionFin}`);
    console.log(`  Condiciones: ${p.condicionesPostulante.length}`);
    console.log(`  Beneficios: ${p.beneficios.length}`);
    console.log('');
  }
}

// ===========================================
// CLI Entry Point
// ===========================================

async function main() {
  const args = process.argv.slice(2);
  const command = args[0];

  if (!command) {
    console.log(`
Ana - Airtable Sync Script

Commands:
  list              List all programs in Airtable
  sync              Sync programs to Pinecone vector store
  company <phone>   Get or create company by WhatsApp number
  history <phone>   Get conversation history for a company
  summary           Export data summary

Examples:
  npx tsx scripts/airtable-sync.ts list
  npx tsx scripts/airtable-sync.ts sync
  npx tsx scripts/airtable-sync.ts company "+59899123456"
  npx tsx scripts/airtable-sync.ts history "+59899123456"
  npx tsx scripts/airtable-sync.ts summary
    `);
    process.exit(0);
  }

  try {
    switch (command) {
      case 'list':
        await listPrograms();
        break;

      case 'sync':
        await syncToVector();
        break;

      case 'company': {
        const phone = args[1];
        if (!phone) {
          console.error('❌ Please provide a WhatsApp number');
          process.exit(1);
        }
        await getOrCreateCompany(phone);
        break;
      }

      case 'history': {
        const phone = args[1];
        if (!phone) {
          console.error('❌ Please provide a WhatsApp number');
          process.exit(1);
        }
        await getHistory(phone);
        break;
      }

      case 'summary':
        await exportSummary();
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
  getAllPrograms,
  getProgramById,
  getCompanyByWhatsApp,
  createCompany,
  updateCompany,
  logConversation,
  getConversationsByCompany,
  createMatch,
};

// Run if called directly
main();
