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
 * Valid problem categories for matching (English for LLM extraction)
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
 * Mapping from English lowercase to Spanish uppercase
 * This ensures consistency with n8n workflow's LLM extraction format
 */
const problemCategoryMapping: Record<string, string> = {
  'financing': 'FINANCIAMIENTO',
  'digitalization': 'DIGITALIZACION',
  'export': 'EXPORTACION',
  'certification': 'CERTIFICACION',
  'training': 'CAPACITACION',
  'innovation': 'INNOVACION',
  'sustainability': 'SOSTENIBILIDAD',
  'formalization': 'FORMALIZACION',
  'other': 'OTRO',
};

/**
 * Normalize targetProblems from English lowercase to Spanish uppercase
 */
function normalizeTargetProblems(problems: string[]): string[] {
  return problems.map(p => problemCategoryMapping[p] || p.toUpperCase());
}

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
  // Comprehensive financial fields
  contrapartida: z.string().optional().describe('Counter-part contribution required from beneficiary (e.g., 20% in cash)'),
  aporteEquipoDedicacion: z.string().optional().describe('Payment to team for dedication - often up to 50% without expense reports'),
  gastosReconocidos: z.array(z.string()).optional().describe('List of recognized/eligible expenses'),
  gastosExcluidos: z.array(z.string()).optional().describe('List of excluded/ineligible expenses'),
  negociosExcluidos: z.array(z.string()).optional().describe('Business types excluded from program'),
  cronogramaDesembolsos: z.array(z.string()).optional().describe('Disbursement schedule (e.g., 70% first, 30% final)'),
  videoPitch: z.string().optional().describe('Video pitch requirement if any'),
  criteriosEvaluacion: z.array(z.string()).optional().describe('Evaluation criteria and scoring'),
  pagoIPE: z.string().optional().describe('Payment to supporting institution (IPE) if applicable'),
  etapasProyecto: z.array(z.string()).optional().describe('Project stages/phases'),
  plazosEjecucion: z.string().optional().describe('Execution deadlines and timeline'),
  // Additional important fields
  evaluacionIntermedia: z.array(z.string()).optional().describe('Intermediate evaluation criteria and indicators'),
  urlsRelevantes: z.array(z.string()).optional().describe('Important URLs mentioned (portals, forms, IPE lists)'),
  definicionesEspeciales: z.array(z.string()).optional().describe('Special definitions (e.g., woman-led, innovation scope)'),
  restriccionesFinancieras: z.array(z.string()).optional().describe('Financial restrictions (e.g., max 50% before intermediate eval)'),
});

export type Ficha = z.infer<typeof FichaSchema>;

// ===========================================
// Extraction Prompt
// ===========================================

const EXTRACTION_SYSTEM_PROMPT = `You are an expert in analyzing Uruguayan government program documents from ANDE, INEFOP, and ANII.

Your task is to extract COMPREHENSIVE structured information from PDF program documents.

CRITICAL EXTRACTION RULES - BE EXHAUSTIVE:

1. Extract ALL information - be thorough, DO NOT summarize or skip items
2. For condicionesPostulante: List EVERY eligibility condition mentioned:
   - Employee limits (e.g., "no más de 99 personas")
   - Revenue limits (e.g., "ventas anuales no superen 75 millones UI", "facturación no mayor a UYU X")
   - Legal requirements (e.g., "al día con obligaciones fiscales", "estar al día con BPS/DGI")
   - Registration requirements (e.g., "registrarse en el portal", "completar autodiagnóstico")
   - Exclusions (e.g., "excepto servicios profesionales", "no ser funcionario público")
   - Team requirements (e.g., "dedicación exclusiva", "51% paquete accionario")
   - Previous support restrictions (e.g., "no más de dos veces beneficiario", "no recibir apoyo simultáneo")

3. For beneficios: List ALL benefits with specific amounts/hours/durations INCLUDING:
   - Main financing percentage and amounts
   - Special conditions (climate projects, women-led get higher %)
   - Team dedication payments (e.g., "hasta 50% del aporte para dedicación del equipo SIN rendición de gastos")

4. For gastosReconocidos (RUBROS FINANCIABLES): Extract the COMPLETE LIST - typical items include:
   - Servicios de capacitación o entrenamiento
   - Contratación de consultorías
   - Personal técnico (salarios)
   - Materiales e insumos
   - Equipamiento
   - Equipos de pruebas o ensayos de laboratorio
   - Adecuación edilicia
   - Material bibliográfico
   - Software
   - Costos de protección de propiedad intelectual
   - Inversión en promoción, difusión y comercialización
   - Viajes y estadías

5. For gastosExcluidos (RUBROS NO FINANCIABLES): Extract ALL items:
   - Compra de inmuebles, vehículos y otros activos fijos
   - Servicios y materiales no asociados al proyecto
   - Equipamiento para escalamiento productivo
   - Costos operativos y de funcionamiento

6. For criteriosEvaluacion: Extract ALL criteria WITH sub-criteria:
   - Main category name
   - All sub-items (a, b, c, etc.)
   - Points/weights if mentioned

7. For pagoIPE: Include the COMPLETE payment info with caps:
   - Percentage (e.g., "10% del proyecto")
   - Maximum cap (e.g., "con tope de UYU 300.000")

8. For evaluacionIntermedia: Extract intermediate evaluation indicators:
   - Cumplimiento de objetivos específicos
   - Cumplimiento de hitos proyectados
   - Cumplimiento de facturación planificada
   - Cumplimiento de contratación de personas

9. For urlsRelevantes: Extract ALL URLs mentioned:
   - Application portals
   - IPE lists (e.g., "https://ande.org.uy/instituciones-socias")
   - Evaluation guides
   - Privacy policies

10. For definicionesEspeciales: Extract key definitions:
    - "Liderado por mujer": when women have majority shareholding greater than any other partner
    - Innovation scope (regional for TICs, national for others)
    - Any special terms defined in the document

11. For restriccionesFinancieras: Extract financial restrictions:
    - "No puede superar 50% antes de evaluación intermedia"
    - "Monto de contraparte debe alcanzar 20% al cierre"
    - Retention percentages (e.g., "10% retenido hasta aprobación final")

12. For aporteEquipoDedicacion: This is CRITICAL - extract team dedication payment:
    - Percentage (e.g., "hasta 50% del aporte ANII")
    - Whether it requires expense reports ("sin rendición de gastos" / "no requerirá rendición")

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
  "programa": "string - official specific instrument name (e.g., 'Semilla ANDE 2025', 'Kits Digitales', not umbrella program name)",
  "objetivos": "string - comprehensive description of program objectives, include all bullet points",
  "ventanaPostulacion": {
    "inicio": "string - 'ventanilla abierta' if open-ended, or specific date DD/MM/YYYY, include year (e.g., 'Convocatoria 2026')",
    "fin": "string - 'durante vigencia convocatoria YEAR' or specific end date"
  },
  "condicionesPostulante": ["REQUIRED: array of ALL eligibility conditions including: employee limits, revenue limits (exact UYU amounts), company age limits, tax compliance, sector exclusions (e.g., 'excepto servicios profesionales'), team requirements (dedication, shareholding %), previous support restrictions. Extract EVERY condition."],
  "beneficios": ["array of ALL benefits: main financing %, special conditions (climate/women-led get higher %), team dedication payments (e.g., 'Hasta 50% del aporte ANII para dedicación del equipo, sin rendición de gastos')"],
  "requisitos": ["array of documentation and process requirements"],
  "formaPostularse": "string - COMPLETE step-by-step process with evaluation body name (e.g., CES Emprendimientos)",
  "targetProblems": ["array of: financing, digitalization, export, certification, training, innovation, sustainability, formalization, other"],
  "targetBillingRange": ["array of: under_50k, 50k_200k, 200k_500k, 500k_1m, over_1m - based on UYU/UI limits mentioned"],
  "montoMaximo": "string - specific support amount (e.g., 'hasta UYU 3.000.000')",
  "duracion": "string - specific time limits (e.g., '24 meses para ejecución del proyecto')",
  "contacto": "string - email or contact info",
  "categorias": ["array - target sectors or industries"],
  "departamentos": ["array - specific departments if regional, or empty if nationwide"],
  "contrapartida": "string - beneficiary contribution requirement (e.g., 'Aporte mínimo del 20% del costo total en efectivo')",
  "aporteEquipoDedicacion": "string - CRITICAL: team dedication payment details (e.g., 'Hasta 50% del aporte ANII para dedicación del equipo emprendedor. Este capital NO requiere rendición de gastos.')",
  "gastosReconocidos": ["COMPLETE LIST of ALL 'RUBROS FINANCIABLES': 'Servicios de capacitación', 'Consultorías', 'Personal técnico', 'Materiales e insumos', 'Equipamiento', 'Equipos de pruebas/laboratorio', 'Adecuación edilicia', 'Material bibliográfico', 'Software', 'Protección de propiedad intelectual', 'Promoción y comercialización', 'Viajes y estadías'"],
  "gastosExcluidos": ["COMPLETE LIST of ALL 'RUBROS NO FINANCIABLES': 'Inmuebles y vehículos', 'Servicios no asociados al proyecto', 'Equipamiento para escalamiento productivo', 'Costos operativos y funcionamiento'"],
  "negociosExcluidos": ["array of excluded business types (e.g., 'Servicios profesionales', 'Empresas recibiendo apoyo actualmente')"],
  "cronogramaDesembolsos": ["array describing payment schedule: initial disbursement, quarterly payments, retention percentage, IPE payment schedule if applicable"],
  "videoPitch": "string - video presentation requirements if mentioned, or 'No requerido' if not mentioned",
  "criteriosEvaluacion": ["DETAILED array with ALL criteria AND sub-criteria: '1. INNOVACIÓN E IMPACTO SOCIAL: a) Mérito de la innovación, b) Impacto social', '2. CAMBIO CLIMÁTICO (si aplica): a) Contexto/problema, b) Contribución a mitigación/adaptación', '3. MODELO DE NEGOCIO: a) Modelo, b) Validación técnica/comercial, c) Escalabilidad, d) Resultados financieros, e) Facturación/empleos, f) Inversión privada', '4. CAPACIDADES DEL EQUIPO: a) Antecedentes/idoneidad, b) Alianzas estratégicas, c) Solidez del proyecto, d) Riesgos/contingencias'"],
  "pagoIPE": "string - COMPLETE IPE payment info with cap (e.g., '10% del proyecto, con tope de UYU 300.000')",
  "etapasProyecto": ["array of project stages"],
  "plazosEjecucion": "string - execution timeline",
  "evaluacionIntermedia": ["array of intermediate evaluation indicators: 'Cumplimiento de objetivos específicos', 'Cumplimiento de hitos proyectados', 'Cumplimiento de facturación planificada', 'Cumplimiento de contratación planificada'"],
  "urlsRelevantes": ["array of ALL URLs mentioned: application portals, IPE lists (https://ande.org.uy/instituciones-socias), evaluation guides, privacy policies"],
  "definicionesEspeciales": ["array of key definitions: 'Liderado por mujer: cuando una o varias socias mujeres tienen participación accionaria mayor que cualquier otro socio', 'Innovación para TICs: respecto al mercado regional (Latinoamérica)', 'Innovación para otros sectores: respecto al mercado nacional'"],
  "restriccionesFinancieras": ["array of financial restrictions: 'Aporte ANII no puede superar 50% del total antes de evaluación intermedia', 'Contraparte debe alcanzar 20% al cierre', '10% retenido hasta aprobación de informes finales y auditoría']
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
      targetProblems: normalizeTargetProblems(ficha.targetProblems) as ProblemCategory[],
      targetBillingRange: ficha.targetBillingRange as BillingRange[] | undefined,
      contacto: ficha.contacto,
      // Comprehensive financial fields
      contrapartida: ficha.contrapartida,
      aporteEquipoDedicacion: ficha.aporteEquipoDedicacion,
      gastosReconocidos: ficha.gastosReconocidos,
      gastosExcluidos: ficha.gastosExcluidos,
      negociosExcluidos: ficha.negociosExcluidos,
      cronogramaDesembolsos: ficha.cronogramaDesembolsos,
      videoPitch: ficha.videoPitch,
      criteriosEvaluacion: ficha.criteriosEvaluacion,
      pagoIPE: ficha.pagoIPE,
      etapasProyecto: ficha.etapasProyecto,
      plazosEjecucion: ficha.plazosEjecucion,
      // Additional important fields
      evaluacionIntermedia: ficha.evaluacionIntermedia,
      urlsRelevantes: ficha.urlsRelevantes,
      definicionesEspeciales: ficha.definicionesEspeciales,
      restriccionesFinancieras: ficha.restriccionesFinancieras,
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
      targetProblems: normalizeTargetProblems(ficha.targetProblems),
      targetBillingRange: ficha.targetBillingRange,
      departamentos: ficha.departamentos,
      rubros: ficha.categorias,
      // Comprehensive financial fields
      contrapartida: ficha.contrapartida,
      aporteEquipoDedicacion: ficha.aporteEquipoDedicacion,
      gastosReconocidos: ficha.gastosReconocidos,
      gastosExcluidos: ficha.gastosExcluidos,
      negociosExcluidos: ficha.negociosExcluidos,
      cronogramaDesembolsos: ficha.cronogramaDesembolsos,
      videoPitch: ficha.videoPitch,
      criteriosEvaluacion: ficha.criteriosEvaluacion,
      pagoIPE: ficha.pagoIPE,
      etapasProyecto: ficha.etapasProyecto,
      plazosEjecucion: ficha.plazosEjecucion,
      // Additional important fields
      evaluacionIntermedia: ficha.evaluacionIntermedia,
      urlsRelevantes: ficha.urlsRelevantes,
      definicionesEspeciales: ficha.definicionesEspeciales,
      restriccionesFinancieras: ficha.restriccionesFinancieras,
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
