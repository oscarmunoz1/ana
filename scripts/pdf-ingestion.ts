/**
 * PDF Ingestion Script
 * Extracts structured data from program PDFs (ANDE, INEFOP, ANII) using OpenAI
 *
 * Usage: npx tsx scripts/pdf-ingestion.ts <pdf-path>
 * Example: npx tsx scripts/pdf-ingestion.ts data/Bases_RUNAEV_2025.pdf
 */

import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { execSync } from 'node:child_process';
import { extractText } from 'unpdf';
import { z } from 'zod';
import { extractStructured } from './utils/openai-client.js';
import { upsertProgram as upsertProgramToAirtable, type Institution, type ProblemCategory, type BillingRange } from './utils/airtable-client.js';
import { upsertProgram as upsertProgramToVector, type ProgramVector } from './utils/pinecone-client.js';

// ===========================================
// Schema Definitions
// ===========================================

/**
 * Valid institution values
 */
const InstitutionSchema = z.enum(['ANDE', 'INEFOP', 'ANII']);

/**
 * Valid problem categories for matching
 */
const ProblemCategorySchema = z.enum([
  'financing',
  'digitalization',
  'export',
  'certification',
  'training',
  'innovation',
  'sustainability',
  'formalization',
  'other',
]);

/**
 * Valid billing ranges for eligibility
 */
const BillingRangeSchema = z.enum([
  'under_50k',
  '50k_200k',
  '200k_500k',
  '500k_1m',
  'over_1m',
]);

/**
 * Zod schema for extracted program data
 */
export const FichaSchema = z.object({
  institution: InstitutionSchema.describe('Institution that offers this program (ANDE, INEFOP, or ANII)'),
  programa: z.string().describe('Official program name'),
  objetivos: z.string().describe('Main objectives of the program'),
  ventanaPostulacion: z.object({
    inicio: z.string().describe('Application start date (format: DD/MM/YYYY or descriptive text)'),
    fin: z.string().describe('Application end date (format: DD/MM/YYYY or descriptive text)'),
  }),
  condicionesPostulante: z.array(z.string()).describe('Conditions the applicant must meet'),
  beneficios: z.array(z.string()).describe('Benefits offered by the program'),
  requisitos: z.array(z.string()).describe('Application requirements'),
  formaPostularse: z.string().optional().describe('How to apply (URL, email, or process description)'),
  targetProblems: z.array(ProblemCategorySchema).describe('Problems this program addresses'),
  targetBillingRange: z.array(BillingRangeSchema).optional().describe('Eligible billing ranges if specified'),
  montoMaximo: z.string().optional().describe('Maximum support amount if applicable'),
  duracion: z.string().optional().describe('Program or support duration'),
  contacto: z.string().optional().describe('Contact information'),
  categorias: z.array(z.string()).optional().describe('Target industries or sectors'),
  departamentos: z.array(z.string()).optional().describe('Target departments if regional'),
});

export type Ficha = z.infer<typeof FichaSchema>;

// ===========================================
// Extraction Prompt
// ===========================================

const EXTRACTION_SYSTEM_PROMPT = `You are an expert in analyzing Uruguayan government program documents from ANDE, INEFOP, and ANII.

Your task is to extract COMPREHENSIVE structured information from PDF program documents.

CRITICAL EXTRACTION RULES:
1. Extract ALL information - be thorough, not summarizing
2. For condicionesPostulante: List EVERY eligibility condition mentioned:
   - Employee limits (e.g., "no más de 99 personas")
   - Revenue limits (e.g., "ventas anuales no superen 75 millones UI")
   - Legal requirements (e.g., "al día con obligaciones fiscales", "estar al día con BPS/DGI")
   - Registration requirements (e.g., "registrarse en el portal", "completar autodiagnóstico")
   - Exclusions (e.g., "no ser funcionario público", "no ser consultor de ANDE")
3. For requisitos: List ALL application requirements and documentation needed
4. For formaPostularse: Include the COMPLETE step-by-step process with platform names
5. For beneficios: List ALL benefits with specific amounts/hours/durations
6. For ventanaPostulacion: Use "ventanilla abierta" if it's open-ended, with year if specified
7. For duracion: Include specific hours, months, number of sessions allowed
8. For montoMaximo: Include exact amounts with currency/units
9. For contacto: Include email addresses like kits@ande.org.uy

INSTITUTION IDENTIFICATION:
- ANDE (Agencia Nacional de Desarrollo) - SME development, entrepreneurship, digitalization
- INEFOP (Instituto Nacional de Empleo y Formación Profesional) - Training, employment
- ANII (Agencia Nacional de Investigación e Innovación) - Innovation, R&D

PROBLEM CATEGORY MAPPING:
- financing: Capital, loans, grants, monetary support
- digitalization: Digital transformation, technology adoption, software tools
- export: International expansion, trade
- certification: Quality standards, registrations
- training: Skills development, courses, capacitación
- innovation: R&D, new product development
- sustainability: Environmental, green practices
- formalization: Business registration, compliance

BILLING RANGE MAPPING (USD/year):
- under_50k: < $50,000 / < 2.5M UI
- 50k_200k: $50,000 - $200,000 / 2.5M - 10M UI
- 200k_500k: $200,000 - $500,000 / 10M - 25M UI
- 500k_1m: $500,000 - $1,000,000 / 25M - 50M UI
- over_1m: > $1,000,000 / > 50M UI`;

// JSON Schema representation for OpenAI
const EXTRACTION_SCHEMA = `{
  "institution": "string - one of: ANDE, INEFOP, or ANII",
  "programa": "string - official specific instrument name (e.g., 'Kits Digitales', not umbrella program name)",
  "objetivos": "string - comprehensive description of program objectives, include all bullet points",
  "ventanaPostulacion": {
    "inicio": "string - 'ventanilla abierta' if open-ended, or specific date DD/MM/YYYY, include year (e.g., 'Convocatoria 2026')",
    "fin": "string - 'durante vigencia convocatoria YEAR' or specific end date"
  },
  "condicionesPostulante": ["REQUIRED: array of ALL eligibility conditions - employee limits, revenue limits, tax compliance, registration requirements, exclusions, sector requirements. Extract EVERY condition from the document."],
  "beneficios": ["array of specific benefits with amounts/hours - e.g., 'Asistencia técnica de 10 horas 100% financiada', 'Acompañamiento en implementación de herramientas digitales'"],
  "requisitos": ["array of documentation and process requirements - e.g., 'Completar autodiagnóstico digital', 'Registrarse en Portal ANDE', 'Estar al día con BPS y DGI'"],
  "formaPostularse": "string - COMPLETE step-by-step process: '1. Registrarse en Modo Digital y Portal ANDE. 2. Postular al instrumento. 3. Esperar evaluación. 4. Asignación de institución intermedia.'",
  "targetProblems": ["array of: financing, digitalization, export, certification, training, innovation, sustainability, formalization, other"],
  "targetBillingRange": ["array of: under_50k, 50k_200k, 200k_500k, 500k_1m, over_1m - based on UI limits mentioned"],
  "montoMaximo": "string - specific support amount if mentioned (e.g., '100% financiado por ANDE', 'hasta $X')",
  "duracion": "string - specific time limits: hours, months, number of sessions (e.g., '10 horas en máximo 2 meses, hasta 2 asistencias por empresa')",
  "contacto": "string - email or contact info (e.g., 'kits@ande.org.uy')",
  "categorias": ["array - target sectors: 'Vender más', 'Administrar mejor', 'Trabajar mejor', 'Producir mejor' or specific industries"],
  "departamentos": ["array - specific departments if regional, or empty if nationwide"]
}`;

// ===========================================
// PDF Processing Functions
// ===========================================

/**
 * Extract text from a PDF file
 */
async function extractPdfText(pdfPath: string): Promise<string> {
  console.log(`📄 Reading PDF: ${pdfPath}`);

  // Try unpdf first
  try {
    const pdfBuffer = await readFile(pdfPath);
    const pdfData = new Uint8Array(pdfBuffer);
    const { text } = await extractText(pdfData);

    // If extraction returned very little text, try pdftotext fallback
    if (text.length > 100) {
      console.log(`📝 Extracted ${text.length} characters (unpdf)`);
      return text;
    }
    console.log(`⚠️ unpdf extracted only ${text.length} chars, trying pdftotext...`);
  } catch (err) {
    console.log(`⚠️ unpdf failed, trying pdftotext fallback...`);
  }

  // Fallback to pdftotext (poppler)
  try {
    const text = execSync(`pdftotext "${pdfPath}" -`, { encoding: 'utf-8', maxBuffer: 10 * 1024 * 1024 });
    console.log(`📝 Extracted ${text.length} characters (pdftotext)`);
    return text;
  } catch (err) {
    throw new Error(`Failed to extract PDF text: ${err}`);
  }
}

/**
 * Extract structured ficha from PDF text using OpenAI
 */
async function extractFichaFromText(text: string): Promise<Ficha> {
  console.log('🤖 Extracting structured data with OpenAI...');

  const ficha = await extractStructured<Ficha>(
    text,
    EXTRACTION_SYSTEM_PROMPT,
    EXTRACTION_SCHEMA
  );

  console.log('📋 Raw OpenAI response:', JSON.stringify(ficha, null, 2));

  // Validate with Zod
  const validated = FichaSchema.parse(ficha);
  console.log(`✅ Extracted ficha: ${validated.programa} (${validated.institution})`);

  return validated;
}

/**
 * Process a single PDF file and upsert to databases
 */
export async function processPdf(
  pdfPath: string,
  options?: {
    skipAirtable?: boolean;
    skipVector?: boolean;
  }
): Promise<Ficha> {
  // Extract text from PDF
  const text = await extractPdfText(pdfPath);

  // Extract structured ficha
  const ficha = await extractFichaFromText(text);

  // Generate a unique ID based on institution and program name
  const programId = `${ficha.institution.toLowerCase()}-${ficha.programa
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')}`;

  // Upsert to Airtable
  if (!options?.skipAirtable) {
    console.log('📊 Upserting to Airtable...');
    await upsertProgramToAirtable({
      institution: ficha.institution as Institution,
      programa: ficha.programa,
      objetivos: ficha.objetivos,
      ventanaPostulacionInicio: ficha.ventanaPostulacion.inicio,
      ventanaPostulacionFin: ficha.ventanaPostulacion.fin,
      condicionesPostulante: ficha.condicionesPostulante,
      beneficios: ficha.beneficios,
      requisitos: ficha.requisitos,
      formaPostularse: ficha.formaPostularse,
      montoMaximo: ficha.montoMaximo,
      duracion: ficha.duracion,
      targetProblems: ficha.targetProblems as ProblemCategory[],
      targetBillingRange: ficha.targetBillingRange as BillingRange[] | undefined,
      contacto: ficha.contacto,
    });
    console.log('✅ Airtable upsert complete');
  }

  // Upsert to Pinecone
  if (!options?.skipVector) {
    console.log('🔍 Upserting to Pinecone...');
    const vectorProgram: ProgramVector = {
      id: programId,
      institution: ficha.institution,
      programa: ficha.programa,
      objetivos: ficha.objetivos,
      beneficios: ficha.beneficios,
      condiciones: ficha.condicionesPostulante,
      targetProblems: ficha.targetProblems,
      targetBillingRange: ficha.targetBillingRange,
      departamentos: ficha.departamentos,
      rubros: ficha.categorias,
    };
    await upsertProgramToVector(vectorProgram);
    console.log('✅ Pinecone upsert complete');
  }

  return ficha;
}

/**
 * Process multiple PDF files
 */
export async function processPdfBatch(
  pdfPaths: string[],
  options?: {
    skipAirtable?: boolean;
    skipVector?: boolean;
  }
): Promise<Ficha[]> {
  const results: Ficha[] = [];

  for (const pdfPath of pdfPaths) {
    try {
      const ficha = await processPdf(pdfPath, options);
      results.push(ficha);
    } catch (error) {
      console.error(`❌ Error processing ${basename(pdfPath)}:`, error);
    }
  }

  console.log(`\n📊 Processed ${results.length}/${pdfPaths.length} PDFs successfully`);
  return results;
}

// ===========================================
// CLI Entry Point
// ===========================================

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.log(`
Ana - PDF Ingestion Script

Usage:
  npx tsx scripts/pdf-ingestion.ts <pdf-path> [options]
  npx tsx scripts/pdf-ingestion.ts data/*.pdf [options]

Options:
  --skip-airtable    Skip Airtable upsert
  --skip-vector      Skip Pinecone upsert
  --dry-run          Extract only, don't save to databases

Examples:
  npx tsx scripts/pdf-ingestion.ts data/Bases_RUNAEV_2025.pdf
  npx tsx scripts/pdf-ingestion.ts data/Kits_Digitales_2026.pdf --dry-run
    `);
    process.exit(0);
  }

  // Parse options
  const options = {
    skipAirtable: args.includes('--skip-airtable') || args.includes('--dry-run'),
    skipVector: args.includes('--skip-vector') || args.includes('--dry-run'),
  };

  // Get PDF paths (filter out option flags)
  const pdfPaths = args.filter((arg) => !arg.startsWith('--') && arg.endsWith('.pdf'));

  if (pdfPaths.length === 0) {
    console.error('❌ No PDF files specified');
    process.exit(1);
  }

  console.log(`\n🚀 Processing ${pdfPaths.length} PDF(s)...\n`);

  try {
    const fichas = await processPdfBatch(pdfPaths, options);

    // Print summary
    console.log('\n📋 Extracted Programs:');
    for (const ficha of fichas) {
      console.log(`  - ${ficha.programa} (${ficha.institution})`);
      console.log(`    Objectives: ${ficha.objetivos.substring(0, 80)}...`);
      console.log(`    Problems addressed: ${ficha.targetProblems.join(', ')}`);
      console.log(`    Benefits: ${ficha.beneficios.length} items`);
      console.log(`    Requirements: ${ficha.requisitos.length} items`);
      console.log('');
    }

    console.log('✅ Done!');
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

// Run if called directly
main();
