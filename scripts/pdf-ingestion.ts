/**
 * PDF Ingestion Script
 * Extracts structured data from ANDE program PDFs using OpenAI
 *
 * Usage: npx tsx scripts/pdf-ingestion.ts <pdf-path>
 * Example: npx tsx scripts/pdf-ingestion.ts data/Bases_RUNAEV_2025.pdf
 */

import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { extractText } from 'unpdf';
import { z } from 'zod';
import { extractStructured } from './utils/openai-client.js';
import { upsertProgram as upsertProgramToAirtable } from './utils/airtable-client.js';
import { upsertProgram as upsertProgramToVector, type ProgramVector } from './utils/pinecone-client.js';

// ===========================================
// Schema Definitions
// ===========================================

/**
 * Zod schema for extracted ANDE program ficha
 */
export const FichaSchema = z.object({
  programa: z.string().describe('Nombre del programa'),
  objetivos: z.string().describe('Objetivos principales del programa'),
  ventanaPostulacion: z.object({
    inicio: z.string().describe('Fecha de inicio de postulación (formato: DD/MM/YYYY o texto descriptivo)'),
    fin: z.string().describe('Fecha de fin de postulación (formato: DD/MM/YYYY o texto descriptivo)'),
  }),
  condicionesPostulante: z.array(z.string()).describe('Condiciones que debe cumplir el postulante'),
  beneficios: z.array(z.string()).describe('Beneficios que ofrece el programa'),
  requisitos: z.array(z.string()).describe('Requisitos de postulación'),
  montoMaximo: z.string().optional().describe('Monto máximo del apoyo si aplica'),
  duracion: z.string().optional().describe('Duración del programa o apoyo'),
  contacto: z.string().optional().describe('Información de contacto'),
  categorias: z.array(z.string()).optional().describe('Categorías o rubros objetivo'),
  departamentos: z.array(z.string()).optional().describe('Departamentos objetivo si es regional'),
});

export type Ficha = z.infer<typeof FichaSchema>;

// ===========================================
// Extraction Prompt
// ===========================================

const EXTRACTION_SYSTEM_PROMPT = `Sos un experto en análisis de documentos de programas gubernamentales uruguayos, específicamente de ANDE (Agencia Nacional de Desarrollo).

Tu tarea es extraer información estructurada de documentos PDF de bases de programas de apoyo a PyMEs.

Reglas importantes:
1. Extraé TODA la información relevante del documento
2. Si un campo no está presente en el documento, usá un string vacío "" o array vacío []
3. Para las fechas, mantené el formato original del documento
4. Listá TODOS los requisitos y condiciones, no resumás
5. Sé preciso con los montos y cifras
6. Incluí información sobre público objetivo (rubros, tamaño de empresa, ubicación)

Contexto: Los programas de ANDE típicamente incluyen:
- Check de Internacionalización (exportación)
- Kits Digitales (digitalización)
- RUNAEV (registro sanitario para alimentos)
- Certificaciones (ISO, etc.)
- Emprendimientos (nuevos negocios)`;

const EXTRACTION_SCHEMA = JSON.stringify(FichaSchema.shape, null, 2);

// ===========================================
// PDF Processing Functions
// ===========================================

/**
 * Extract text from a PDF file
 */
async function extractPdfText(pdfPath: string): Promise<string> {
  console.log(`📄 Reading PDF: ${pdfPath}`);

  const pdfBuffer = await readFile(pdfPath);
  const { text } = await extractText(pdfBuffer);

  console.log(`📝 Extracted ${text.length} characters`);
  return text;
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

  // Validate with Zod
  const validated = FichaSchema.parse(ficha);
  console.log(`✅ Extracted ficha: ${validated.programa}`);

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

  // Generate a unique ID based on program name
  const programId = ficha.programa
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');

  // Upsert to Airtable
  if (!options?.skipAirtable) {
    console.log('📊 Upserting to Airtable...');
    await upsertProgramToAirtable({
      programa: ficha.programa,
      objetivos: ficha.objetivos,
      ventanaPostulacionInicio: ficha.ventanaPostulacion.inicio,
      ventanaPostulacionFin: ficha.ventanaPostulacion.fin,
      condicionesPostulante: ficha.condicionesPostulante,
      beneficios: ficha.beneficios,
      requisitos: ficha.requisitos,
      contacto: ficha.contacto,
    });
    console.log('✅ Airtable upsert complete');
  }

  // Upsert to Pinecone
  if (!options?.skipVector) {
    console.log('🔍 Upserting to Pinecone...');
    const vectorProgram: ProgramVector = {
      id: programId,
      programa: ficha.programa,
      objetivos: ficha.objetivos,
      beneficios: ficha.beneficios,
      condiciones: ficha.condicionesPostulante,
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
      console.log(`  - ${ficha.programa}`);
      console.log(`    Objetivos: ${ficha.objetivos.substring(0, 100)}...`);
      console.log(`    Beneficios: ${ficha.beneficios.length} items`);
      console.log(`    Requisitos: ${ficha.requisitos.length} items`);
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
