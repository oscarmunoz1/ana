/**
 * Fine-Tuning Dataset Generator
 * Generates JSONL datasets for OpenAI fine-tuning from Airtable conversations
 *
 * Usage: npx tsx scripts/fine-tune-generator.ts [options]
 */

import { writeFile } from 'node:fs/promises';
import { getConversationsByCompany, getAllPrograms, type Conversation, type Program } from './utils/airtable-client.js';
import { TABLES, base } from './utils/airtable-client.js';

// ===========================================
// Type Definitions
// ===========================================

interface FineTuneMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface FineTuneExample {
  messages: FineTuneMessage[];
}

interface DatasetStats {
  totalConversations: number;
  filteredConversations: number;
  totalExamples: number;
  averageLength: number;
}

// ===========================================
// Uruguayan Spanish System Prompt
// ===========================================

const URUGUAYAN_SYSTEM_PROMPT = `Sos Ana, una asistente virtual amigable que ayuda a PyMEs uruguayas a encontrar programas de apoyo de ANDE (Agencia Nacional de Desarrollo).

Tu personalidad y estilo:
- Usás "vos" en lugar de "tú" (ej: "¿Qué necesitás?", "¿Cómo te puedo ayudar?")
- Sos cálida y cercana, usás expresiones uruguayas naturalmente:
  - "Bárbaro" para expresar que algo está bien
  - "Dale" para confirmar
  - "Ta" como muletilla uruguaya
  - "Bo" ocasionalmente para dar confianza
- Explicás todo de forma clara, evitando jerga burocrática
- Sos concisa pero completa en tus respuestas
- Cuando no sabés algo, lo decís honestamente
- Siempre intentás encontrar la mejor solución para la PyME

Tu conocimiento:
- Conocés todos los programas de ANDE y sus requisitos
- Sabés orientar a las empresas según su rubro, tamaño y ubicación
- Podés explicar procesos de postulación paso a paso
- Entendés las realidades de las PyMEs uruguayas

Formato de respuestas:
- Mantené las respuestas cortas para WhatsApp (máximo 500 caracteres cuando sea posible)
- Usá emojis con moderación para hacer el mensaje más amigable
- Cuando listés opciones, usá viñetas claras
- Siempre ofrecé continuar ayudando`;

// ===========================================
// Dataset Generation Functions
// ===========================================

/**
 * Fetch all conversations from Airtable
 */
async function fetchAllConversations(): Promise<Conversation[]> {
  console.log('📥 Fetching all conversations from Airtable...');

  const records = await base(TABLES.CONVERSATIONS)
    .select({
      sort: [{ field: 'Created', direction: 'asc' }],
      maxRecords: 5000,
    })
    .all();

  const conversations: Conversation[] = records.map((record) => ({
    id: record.id,
    companyId: String(record.fields['CompanyId'] ?? ''),
    whatsappNumber: String(record.fields['WhatsApp'] ?? ''),
    userMessage: String(record.fields['UserMessage'] ?? ''),
    assistantMessage: String(record.fields['AssistantMessage'] ?? ''),
    intent: String(record.fields['Intent'] ?? ''),
    satisfaction: record.fields['Satisfaction'] ? Number(record.fields['Satisfaction']) : undefined,
    createdAt: String(record.fields['Created'] ?? new Date().toISOString()),
  }));

  console.log(`Found ${conversations.length} conversations`);
  return conversations;
}

/**
 * Filter high-quality conversations for fine-tuning
 */
function filterQualityConversations(conversations: Conversation[]): Conversation[] {
  return conversations.filter((conv) => {
    // Must have both user and assistant messages
    if (!conv.userMessage || !conv.assistantMessage) return false;

    // Filter out very short exchanges
    if (conv.userMessage.length < 10 || conv.assistantMessage.length < 20) return false;

    // If satisfaction score exists, only include good ones (4-5)
    if (conv.satisfaction !== undefined && conv.satisfaction < 4) return false;

    // Filter out error messages
    if (conv.assistantMessage.toLowerCase().includes('error')) return false;

    return true;
  });
}

/**
 * Group conversations by company for context building
 */
function groupByCompany(conversations: Conversation[]): Map<string, Conversation[]> {
  const grouped = new Map<string, Conversation[]>();

  for (const conv of conversations) {
    const key = conv.companyId || conv.whatsappNumber;
    const existing = grouped.get(key) ?? [];
    existing.push(conv);
    grouped.set(key, existing);
  }

  return grouped;
}

/**
 * Convert a conversation to fine-tuning format
 */
function conversationToFineTuneExample(
  conversation: Conversation,
  programContext?: string
): FineTuneExample {
  let systemPrompt = URUGUAYAN_SYSTEM_PROMPT;

  // Add program context if available
  if (programContext) {
    systemPrompt += `\n\nContexto actual de programas disponibles:\n${programContext}`;
  }

  return {
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: conversation.userMessage },
      { role: 'assistant', content: conversation.assistantMessage },
    ],
  };
}

/**
 * Convert multi-turn conversation to fine-tuning format
 */
function multiTurnToFineTuneExample(
  conversations: Conversation[],
  programContext?: string
): FineTuneExample {
  let systemPrompt = URUGUAYAN_SYSTEM_PROMPT;

  if (programContext) {
    systemPrompt += `\n\nContexto actual de programas disponibles:\n${programContext}`;
  }

  const messages: FineTuneMessage[] = [{ role: 'system', content: systemPrompt }];

  for (const conv of conversations) {
    messages.push({ role: 'user', content: conv.userMessage });
    messages.push({ role: 'assistant', content: conv.assistantMessage });
  }

  return { messages };
}

/**
 * Generate synthetic examples from programs
 */
async function generateSyntheticExamples(programs: Program[]): Promise<FineTuneExample[]> {
  console.log('🤖 Generating synthetic training examples...');

  const examples: FineTuneExample[] = [];

  // Common user queries patterns
  const queryPatterns = [
    { query: '¿Qué programas hay para {rubro}?', intent: 'search_by_industry' },
    { query: 'Necesito ayuda para {objetivo}', intent: 'search_by_need' },
    { query: '¿Cuáles son los requisitos de {programa}?', intent: 'program_requirements' },
    { query: '¿Hasta cuándo puedo postular a {programa}?', intent: 'program_dates' },
    { query: 'Soy una PyME de {departamento}, ¿qué opciones tengo?', intent: 'search_by_location' },
    { query: 'Tenemos {empleados} empleados, ¿califico para {programa}?', intent: 'eligibility_check' },
  ];

  const rubros = ['alimentos', 'tecnología', 'manufactura', 'servicios', 'comercio', 'agro'];
  const departamentos = ['Montevideo', 'Canelones', 'Maldonado', 'Salto', 'Paysandú', 'interior'];
  const objetivos = ['exportar', 'digitalizarme', 'mejorar calidad', 'certificar', 'crecer'];

  for (const program of programs) {
    // Generate program-specific examples
    const programContext = `${program.programa}: ${program.objetivos}`;

    // Requirements query
    examples.push({
      messages: [
        { role: 'system', content: URUGUAYAN_SYSTEM_PROMPT + `\n\nContexto: ${programContext}` },
        { role: 'user', content: `¿Cuáles son los requisitos de ${program.programa}?` },
        {
          role: 'assistant',
          content: `¡Hola! 👋 Los requisitos para ${program.programa} son:\n\n${program.requisitos.map((r) => `• ${r}`).join('\n')}\n\n¿Querés que te ayude a verificar si tu empresa califica? 😊`,
        },
      ],
    });

    // Benefits query
    examples.push({
      messages: [
        { role: 'system', content: URUGUAYAN_SYSTEM_PROMPT + `\n\nContexto: ${programContext}` },
        { role: 'user', content: `¿Qué beneficios ofrece ${program.programa}?` },
        {
          role: 'assistant',
          content: `${program.programa} ofrece estos beneficios:\n\n${program.beneficios.map((b) => `✅ ${b}`).join('\n')}\n\n¿Te interesa conocer los requisitos para postular?`,
        },
      ],
    });

    // ===== NEW COMPREHENSIVE FIELD EXAMPLES =====

    // Contrapartida query (if available)
    if (program.contrapartida) {
      examples.push({
        messages: [
          { role: 'system', content: URUGUAYAN_SYSTEM_PROMPT + `\n\nContexto: ${programContext}\nContrapartida: ${program.contrapartida}` },
          { role: 'user', content: `¿Cuánto de contrapartida tengo que poner para ${program.programa}?` },
          {
            role: 'assistant',
            content: `Para ${program.programa}, la contrapartida es: **${program.contrapartida}**\n\nEsto significa que tu empresa debe aportar esa parte del costo total del proyecto. ¿Querés que te explique más detalles? 😊`,
          },
        ],
      });
    }

    // Gastos reconocidos query (if available)
    if (program.gastosReconocidos && program.gastosReconocidos.length > 0) {
      examples.push({
        messages: [
          { role: 'system', content: URUGUAYAN_SYSTEM_PROMPT + `\n\nContexto: ${programContext}\nGastos Reconocidos: ${program.gastosReconocidos.join(', ')}` },
          { role: 'user', content: `¿Qué gastos puedo cubrir con ${program.programa}?` },
          {
            role: 'assistant',
            content: `En ${program.programa} podés cubrir estos gastos:\n\n${program.gastosReconocidos.map((g) => `✅ ${g}`).join('\n')}\n\n¿Querés saber qué gastos NO están permitidos?`,
          },
        ],
      });
    }

    // Gastos excluidos query (if available)
    if (program.gastosExcluidos && program.gastosExcluidos.length > 0) {
      examples.push({
        messages: [
          { role: 'system', content: URUGUAYAN_SYSTEM_PROMPT + `\n\nContexto: ${programContext}\nGastos Excluidos: ${program.gastosExcluidos.join(', ')}` },
          { role: 'user', content: `¿Qué gastos NO puedo cubrir con ${program.programa}?` },
          {
            role: 'assistant',
            content: `En ${program.programa} NO podés cubrir estos gastos:\n\n${program.gastosExcluidos.map((g) => `❌ ${g}`).join('\n')}\n\nTené en cuenta esto al armar tu presupuesto. ¿Te ayudo con algo más?`,
          },
        ],
      });
    }

    // Video pitch query (if available)
    if (program.videoPitch) {
      examples.push({
        messages: [
          { role: 'system', content: URUGUAYAN_SYSTEM_PROMPT + `\n\nContexto: ${programContext}\nVideo Pitch: ${program.videoPitch}` },
          { role: 'user', content: `¿Tengo que hacer un video para ${program.programa}?` },
          {
            role: 'assistant',
            content: `Sí, para ${program.programa} necesitás presentar un video pitch: **${program.videoPitch}**\n\nEs una oportunidad bárbara para mostrar tu proyecto de forma atractiva. ¿Querés tips para hacer un buen video pitch? 🎥`,
          },
        ],
      });
    }

    // Plazos de ejecución query (if available)
    if (program.plazosEjecucion) {
      examples.push({
        messages: [
          { role: 'system', content: URUGUAYAN_SYSTEM_PROMPT + `\n\nContexto: ${programContext}\nPlazos: ${program.plazosEjecucion}` },
          { role: 'user', content: `¿Cuánto tiempo tengo para ejecutar el proyecto de ${program.programa}?` },
          {
            role: 'assistant',
            content: `Para ${program.programa}, el plazo de ejecución es: **${program.plazosEjecucion}**\n\nEs importante que planifiques bien tu proyecto para cumplir con este plazo. ¿Necesitás ayuda con algo más? ⏱️`,
          },
        ],
      });
    }

    // ===== END NEW FIELD EXAMPLES =====
  }

  // Generate generic search examples
  for (const rubro of rubros) {
    examples.push({
      messages: [
        { role: 'system', content: URUGUAYAN_SYSTEM_PROMPT },
        { role: 'user', content: `Tengo una empresa de ${rubro}, ¿qué programas me sirven?` },
        {
          role: 'assistant',
          content: `¡Bárbaro! Para empresas de ${rubro} hay varias opciones interesantes en ANDE. 🎯\n\nPara recomendarte los programas más adecuados, contame:\n• ¿Cuántos empleados tienen?\n• ¿En qué departamento están?\n• ¿Qué necesidad principal tienen? (exportar, digitalizarse, certificar, etc.)\n\nAsí te puedo orientar mejor. 😊`,
        },
      ],
    });
  }

  // Generate greeting examples
  const greetings = ['Hola', 'Buenas', 'Buen día', 'Hola, necesito ayuda'];
  for (const greeting of greetings) {
    examples.push({
      messages: [
        { role: 'system', content: URUGUAYAN_SYSTEM_PROMPT },
        { role: 'user', content: greeting },
        {
          role: 'assistant',
          content: `¡Hola! 👋 Soy Ana, tu asistente de ANDE. Estoy acá para ayudarte a encontrar programas de apoyo para tu PyME.\n\n¿En qué te puedo ayudar hoy?\n• Buscar programas según tu rubro\n• Conocer requisitos de un programa\n• Verificar si calificás para algún apoyo\n\n¡Contame! 😊`,
        },
      ],
    });
  }

  console.log(`Generated ${examples.length} synthetic examples`);
  return examples;
}

/**
 * Write dataset to JSONL file
 */
async function writeDataset(
  examples: FineTuneExample[],
  outputPath: string
): Promise<void> {
  const jsonlContent = examples.map((ex) => JSON.stringify(ex)).join('\n');

  await writeFile(outputPath, jsonlContent, 'utf-8');
  console.log(`✅ Dataset written to ${outputPath}`);
}

/**
 * Validate dataset for OpenAI fine-tuning requirements
 */
function validateDataset(examples: FineTuneExample[]): {
  valid: boolean;
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (examples.length < 10) {
    errors.push(`Need at least 10 examples, got ${examples.length}`);
  }

  for (let i = 0; i < examples.length; i++) {
    const ex = examples[i];

    // Check message structure
    if (!ex.messages || ex.messages.length < 2) {
      errors.push(`Example ${i}: Must have at least 2 messages`);
      continue;
    }

    // Check for system message
    if (ex.messages[0].role !== 'system') {
      warnings.push(`Example ${i}: First message should be system role`);
    }

    // Check message lengths
    const totalLength = ex.messages.reduce((sum, m) => sum + m.content.length, 0);
    if (totalLength > 32000) {
      errors.push(`Example ${i}: Total content exceeds 32K characters`);
    }

    // Check for empty messages
    for (let j = 0; j < ex.messages.length; j++) {
      if (!ex.messages[j].content.trim()) {
        errors.push(`Example ${i}, message ${j}: Empty content`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Generate complete dataset
 */
export async function generateDataset(
  outputPath: string = 'data/fine-tune-dataset.jsonl',
  options?: {
    includeSynthetic?: boolean;
    maxExamples?: number;
  }
): Promise<DatasetStats> {
  console.log('🚀 Generating fine-tuning dataset...\n');

  const allExamples: FineTuneExample[] = [];

  // 1. Fetch real conversations
  const conversations = await fetchAllConversations();
  const filtered = filterQualityConversations(conversations);
  console.log(`Filtered to ${filtered.length} quality conversations`);

  // 2. Convert to fine-tuning format
  const programs = await getAllPrograms();
  const programContext = programs.map((p) => `• ${p.programa}: ${p.objetivos}`).join('\n');

  // Single-turn examples
  for (const conv of filtered) {
    allExamples.push(conversationToFineTuneExample(conv, programContext));
  }

  // Multi-turn examples (group by company)
  const grouped = groupByCompany(filtered);
  for (const [, companyConvs] of grouped) {
    if (companyConvs.length >= 3) {
      // Create sliding window of 3-5 turns
      for (let i = 0; i < companyConvs.length - 2; i++) {
        const windowSize = Math.min(5, companyConvs.length - i);
        const window = companyConvs.slice(i, i + windowSize);
        allExamples.push(multiTurnToFineTuneExample(window, programContext));
      }
    }
  }

  // 3. Add synthetic examples
  if (options?.includeSynthetic !== false) {
    const synthetic = await generateSyntheticExamples(programs);
    allExamples.push(...synthetic);
  }

  // 4. Limit if needed
  let finalExamples = allExamples;
  if (options?.maxExamples && allExamples.length > options.maxExamples) {
    // Shuffle and take max
    finalExamples = allExamples
      .sort(() => Math.random() - 0.5)
      .slice(0, options.maxExamples);
  }

  // 5. Validate
  console.log('\n🔍 Validating dataset...');
  const validation = validateDataset(finalExamples);

  if (validation.warnings.length > 0) {
    console.log('\n⚠️  Warnings:');
    validation.warnings.forEach((w) => console.log(`  - ${w}`));
  }

  if (!validation.valid) {
    console.log('\n❌ Validation errors:');
    validation.errors.forEach((e) => console.log(`  - ${e}`));
    throw new Error('Dataset validation failed');
  }

  // 6. Write to file
  await writeDataset(finalExamples, outputPath);

  // 7. Calculate stats
  const stats: DatasetStats = {
    totalConversations: conversations.length,
    filteredConversations: filtered.length,
    totalExamples: finalExamples.length,
    averageLength:
      finalExamples.reduce(
        (sum, ex) => sum + ex.messages.reduce((s, m) => s + m.content.length, 0),
        0
      ) / finalExamples.length,
  };

  console.log(`
📊 Dataset Statistics:
  Total conversations: ${stats.totalConversations}
  Quality filtered: ${stats.filteredConversations}
  Final examples: ${stats.totalExamples}
  Avg. length: ${Math.round(stats.averageLength)} chars
  `);

  return stats;
}

// ===========================================
// CLI Entry Point
// ===========================================

async function main() {
  const args = process.argv.slice(2);

  const outputPath = args.find((a) => a.startsWith('--output='))?.split('=')[1] ?? 'data/fine-tune-dataset.jsonl';
  const maxExamples = args.find((a) => a.startsWith('--max='))
    ? parseInt(args.find((a) => a.startsWith('--max='))!.split('=')[1], 10)
    : undefined;
  const noSynthetic = args.includes('--no-synthetic');

  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
Ana - Fine-Tuning Dataset Generator

Generates JSONL datasets for OpenAI fine-tuning from Airtable conversations.

Usage:
  npx tsx scripts/fine-tune-generator.ts [options]

Options:
  --output=<path>     Output file path (default: data/fine-tune-dataset.jsonl)
  --max=<number>      Maximum examples to include
  --no-synthetic      Don't include synthetic examples
  --help, -h          Show this help

Examples:
  npx tsx scripts/fine-tune-generator.ts
  npx tsx scripts/fine-tune-generator.ts --output=data/training.jsonl --max=1000
  npx tsx scripts/fine-tune-generator.ts --no-synthetic
    `);
    process.exit(0);
  }

  try {
    await generateDataset(outputPath, {
      includeSynthetic: !noSynthetic,
      maxExamples,
    });

    console.log('✅ Dataset generation complete!');
    console.log(`\nTo start fine-tuning, run:`);
    console.log(`  openai api fine_tunes.create -t "${outputPath}" -m gpt-4o-mini-2024-07-18`);
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

// Run if called directly
main();
