/**
 * PDF Generation Script
 * Generates comparison PDFs for matched programs
 *
 * Usage: npx tsx scripts/pdf-generation.ts --company <id> --programs <id1,id2,id3>
 */

import { writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { jsPDF } from 'jspdf';
import {
  getProgramById,
  type Program,
  type Company,
  type Lead,
  type Institution,
} from './utils/airtable-client.js';

// ===========================================
// Configuration
// ===========================================

const OUTPUT_DIR = process.env.PDF_OUTPUT_DIR ?? 'data/reports';
const COMPANY_NAME = 'Ana - Asistente PyME';

// Colors (RGB)
const COLORS = {
  primary: [0, 102, 51] as [number, number, number],      // ANDE green
  secondary: [51, 51, 51] as [number, number, number],    // Dark gray
  accent: [0, 51, 102] as [number, number, number],       // Blue
  light: [245, 245, 245] as [number, number, number],     // Light gray
  white: [255, 255, 255] as [number, number, number],
  ande: [0, 102, 51] as [number, number, number],         // Green
  inefop: [0, 51, 153] as [number, number, number],       // Blue
  anii: [153, 0, 51] as [number, number, number],         // Red
};

// ===========================================
// Type Definitions
// ===========================================

export interface MatchedProgram {
  program: Program;
  score: number;
  reason: string;
}

export interface ReportData {
  company: Company;
  matches: MatchedProgram[];
  generatedAt: string;
  centroPyme?: string;
}

// ===========================================
// PDF Generation Functions
// ===========================================

/**
 * Get institution color
 */
function getInstitutionColor(institution: Institution): [number, number, number] {
  switch (institution) {
    case 'ANDE':
      return COLORS.ande;
    case 'INEFOP':
      return COLORS.inefop;
    case 'ANII':
      return COLORS.anii;
    default:
      return COLORS.primary;
  }
}

/**
 * Add header to PDF
 */
function addHeader(doc: jsPDF, company: Company): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 20;

  // Title
  doc.setFontSize(20);
  doc.setTextColor(...COLORS.primary);
  doc.setFont('helvetica', 'bold');
  doc.text('Informe de Programas Recomendados', pageWidth / 2, y, { align: 'center' });

  y += 10;

  // Subtitle
  doc.setFontSize(12);
  doc.setTextColor(...COLORS.secondary);
  doc.setFont('helvetica', 'normal');
  doc.text(`Generado por ${COMPANY_NAME}`, pageWidth / 2, y, { align: 'center' });

  y += 15;

  // Company info box
  doc.setFillColor(...COLORS.light);
  doc.roundedRect(15, y, pageWidth - 30, 35, 3, 3, 'F');

  y += 8;
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.secondary);
  doc.text('Empresa:', 20, y);
  doc.setFont('helvetica', 'normal');
  doc.text(company.nombre, 50, y);

  y += 7;
  doc.setFont('helvetica', 'bold');
  doc.text('Rubro:', 20, y);
  doc.setFont('helvetica', 'normal');
  doc.text(company.rubro, 50, y);

  doc.setFont('helvetica', 'bold');
  doc.text('Ubicación:', 100, y);
  doc.setFont('helvetica', 'normal');
  doc.text(company.departamento, 130, y);

  y += 7;
  doc.setFont('helvetica', 'bold');
  doc.text('Empleados:', 20, y);
  doc.setFont('helvetica', 'normal');
  doc.text(String(company.empleados), 50, y);

  doc.setFont('helvetica', 'bold');
  doc.text('Antigüedad:', 100, y);
  doc.setFont('helvetica', 'normal');
  doc.text(`${company.antiguedad} años`, 130, y);

  y += 15;

  return y;
}

/**
 * Add program card to PDF
 */
function addProgramCard(
  doc: jsPDF,
  match: MatchedProgram,
  index: number,
  startY: number
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const cardWidth = pageWidth - margin * 2;
  let y = startY;

  // Check if we need a new page
  if (y > pageHeight - 80) {
    doc.addPage();
    y = 20;
  }

  const institutionColor = getInstitutionColor(match.program.institution);

  // Program header with institution color
  doc.setFillColor(...institutionColor);
  doc.roundedRect(margin, y, cardWidth, 12, 2, 2, 'F');

  y += 8;
  doc.setFontSize(12);
  doc.setTextColor(...COLORS.white);
  doc.setFont('helvetica', 'bold');
  doc.text(`${index + 1}. ${match.program.programa}`, margin + 5, y);

  // Institution badge
  doc.setFontSize(9);
  doc.text(match.program.institution, pageWidth - margin - 25, y);

  y += 10;

  // Score indicator
  const scorePercent = Math.round(match.score * 100);
  doc.setFontSize(10);
  doc.setTextColor(...COLORS.secondary);
  doc.setFont('helvetica', 'normal');
  doc.text(`Compatibilidad: ${scorePercent}%`, margin + 5, y);

  // Score bar
  const barWidth = 50;
  const barHeight = 4;
  const barX = margin + 55;
  doc.setFillColor(...COLORS.light);
  doc.roundedRect(barX, y - 3, barWidth, barHeight, 1, 1, 'F');
  doc.setFillColor(...institutionColor);
  doc.roundedRect(barX, y - 3, barWidth * match.score, barHeight, 1, 1, 'F');

  y += 8;

  // Objectives
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.secondary);
  doc.text('Objetivo:', margin + 5, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  const objetivosLines = doc.splitTextToSize(match.program.objetivos, cardWidth - 15);
  doc.text(objetivosLines.slice(0, 3), margin + 5, y);
  y += objetivosLines.slice(0, 3).length * 4 + 3;

  // Benefits (first 3)
  if (match.program.beneficios.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.text('Beneficios:', margin + 5, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    const benefits = match.program.beneficios.slice(0, 3);
    for (const benefit of benefits) {
      const benefitText = `• ${benefit}`;
      const lines = doc.splitTextToSize(benefitText, cardWidth - 20);
      doc.text(lines[0], margin + 8, y);
      y += 5;
    }
    if (match.program.beneficios.length > 3) {
      doc.setTextColor(100, 100, 100);
      doc.text(`  ... y ${match.program.beneficios.length - 3} más`, margin + 8, y);
      y += 5;
    }
  }

  // ===== NEW COMPREHENSIVE FIELDS =====

  // Contrapartida (counter-part contribution)
  if (match.program.contrapartida) {
    y += 3;
    doc.setTextColor(...COLORS.secondary);
    doc.setFont('helvetica', 'bold');
    doc.text('Contrapartida:', margin + 5, y);
    doc.setFont('helvetica', 'normal');
    const contrapartidaLines = doc.splitTextToSize(match.program.contrapartida, cardWidth - 50);
    doc.text(contrapartidaLines[0], margin + 40, y);
    y += 5;
  }

  // Gastos Reconocidos (recognized/eligible expenses)
  if (match.program.gastosReconocidos && match.program.gastosReconocidos.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.text('Gastos Reconocidos:', margin + 5, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(0, 102, 51); // Green for allowed
    const gastos = match.program.gastosReconocidos.slice(0, 4);
    for (const gasto of gastos) {
      doc.text(`✓ ${gasto}`, margin + 8, y);
      y += 4;
    }
    if (match.program.gastosReconocidos.length > 4) {
      doc.setTextColor(100, 100, 100);
      doc.text(`  ... y ${match.program.gastosReconocidos.length - 4} más`, margin + 8, y);
      y += 4;
    }
    y += 2;
  }

  // Gastos Excluidos (excluded expenses)
  if (match.program.gastosExcluidos && match.program.gastosExcluidos.length > 0) {
    doc.setTextColor(...COLORS.secondary);
    doc.setFont('helvetica', 'bold');
    doc.text('Gastos Excluidos:', margin + 5, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(153, 0, 51); // Red for excluded
    const excluidos = match.program.gastosExcluidos.slice(0, 3);
    for (const gasto of excluidos) {
      doc.text(`✗ ${gasto}`, margin + 8, y);
      y += 4;
    }
    y += 2;
  }

  // Plazos de Ejecución (execution deadlines)
  if (match.program.plazosEjecucion) {
    doc.setTextColor(...COLORS.secondary);
    doc.setFont('helvetica', 'bold');
    doc.text('Plazos:', margin + 5, y);
    doc.setFont('helvetica', 'normal');
    doc.text(match.program.plazosEjecucion, margin + 25, y);
    y += 5;
  }

  // Video Pitch requirement
  if (match.program.videoPitch) {
    doc.setFont('helvetica', 'bold');
    doc.text('Video Pitch:', margin + 5, y);
    doc.setFont('helvetica', 'normal');
    const pitchLines = doc.splitTextToSize(match.program.videoPitch, cardWidth - 40);
    doc.text(pitchLines[0], margin + 35, y);
    y += 5;
  }

  // ===== END NEW FIELDS =====

  // Application window
  y += 3;
  doc.setTextColor(...COLORS.secondary);
  doc.setFont('helvetica', 'bold');
  doc.text('Ventana de postulación:', margin + 5, y);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `${match.program.ventanaPostulacionInicio} - ${match.program.ventanaPostulacionFin}`,
    margin + 60,
    y
  );

  // How to apply (if available)
  if (match.program.formaPostularse) {
    y += 5;
    doc.setFont('helvetica', 'bold');
    doc.text('Cómo postularse:', margin + 5, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLORS.accent);
    const applyText = doc.splitTextToSize(match.program.formaPostularse, cardWidth - 60);
    doc.text(applyText[0], margin + 50, y);
  }

  // Contact
  if (match.program.contacto) {
    y += 5;
    doc.setTextColor(...COLORS.secondary);
    doc.setFont('helvetica', 'bold');
    doc.text('Contacto:', margin + 5, y);
    doc.setFont('helvetica', 'normal');
    doc.text(match.program.contacto, margin + 35, y);
  }

  // Match reason
  y += 8;
  doc.setFillColor(240, 248, 240);
  doc.roundedRect(margin + 5, y - 3, cardWidth - 10, 12, 2, 2, 'F');
  doc.setFontSize(9);
  doc.setTextColor(...institutionColor);
  doc.setFont('helvetica', 'italic');
  const reasonLines = doc.splitTextToSize(`💡 ${match.reason}`, cardWidth - 20);
  doc.text(reasonLines[0], margin + 8, y + 4);

  y += 18;

  return y;
}

/**
 * Add footer to PDF
 */
function addFooter(doc: jsPDF, centroPyme?: string): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const pageCount = doc.getNumberOfPages();

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);

    // Footer line
    doc.setDrawColor(...COLORS.light);
    doc.line(15, pageHeight - 20, pageWidth - 15, pageHeight - 20);

    // Centro PYME info
    if (centroPyme) {
      doc.setFontSize(9);
      doc.setTextColor(...COLORS.secondary);
      doc.setFont('helvetica', 'normal');
      doc.text(`Centro PyME más cercano: ${centroPyme}`, 15, pageHeight - 12);
    }

    // Page number
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text(`Página ${i} de ${pageCount}`, pageWidth - 30, pageHeight - 12);

    // Disclaimer
    doc.setFontSize(7);
    doc.text(
      'Este informe es orientativo. Consulte directamente con cada institución para confirmar requisitos y disponibilidad.',
      pageWidth / 2,
      pageHeight - 6,
      { align: 'center' }
    );
  }
}

/**
 * Add comparison table for multiple programs
 */
function addComparisonTable(doc: jsPDF, matches: MatchedProgram[], startY: number): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  let y = startY;

  // Table header
  doc.setFontSize(14);
  doc.setTextColor(...COLORS.primary);
  doc.setFont('helvetica', 'bold');
  doc.text('Tabla Comparativa', margin, y);
  y += 10;

  // Column widths
  const colWidths = [55, 45, 45, 35];
  const headers = ['Programa', 'Institución', 'Monto Máx.', 'Compatibilidad'];

  // Header row
  doc.setFillColor(...COLORS.primary);
  doc.rect(margin, y - 5, pageWidth - margin * 2, 8, 'F');
  doc.setFontSize(9);
  doc.setTextColor(...COLORS.white);
  doc.setFont('helvetica', 'bold');

  let x = margin + 3;
  for (let i = 0; i < headers.length; i++) {
    doc.text(headers[i], x, y);
    x += colWidths[i];
  }
  y += 8;

  // Data rows
  doc.setFont('helvetica', 'normal');
  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    const rowColor = i % 2 === 0 ? COLORS.white : COLORS.light;
    doc.setFillColor(...rowColor);
    doc.rect(margin, y - 5, pageWidth - margin * 2, 8, 'F');

    doc.setTextColor(...COLORS.secondary);
    x = margin + 3;

    // Program name (truncated)
    const programName =
      match.program.programa.length > 25
        ? match.program.programa.substring(0, 22) + '...'
        : match.program.programa;
    doc.text(programName, x, y);
    x += colWidths[0];

    // Institution
    doc.setTextColor(...getInstitutionColor(match.program.institution));
    doc.text(match.program.institution, x, y);
    x += colWidths[1];

    // Max amount
    doc.setTextColor(...COLORS.secondary);
    doc.text(match.program.montoMaximo ?? 'N/A', x, y);
    x += colWidths[2];

    // Score
    const scorePercent = `${Math.round(match.score * 100)}%`;
    doc.text(scorePercent, x, y);

    y += 8;
  }

  return y + 10;
}

/**
 * Generate comparison PDF
 */
export async function generateComparisonPDF(data: ReportData): Promise<Buffer> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  // Add header with company info
  let y = addHeader(doc, data.company);

  // Add comparison table if multiple programs
  if (data.matches.length > 1) {
    y = addComparisonTable(doc, data.matches, y);
  }

  // Add individual program cards
  doc.setFontSize(14);
  doc.setTextColor(...COLORS.primary);
  doc.setFont('helvetica', 'bold');
  doc.text('Detalle de Programas', 15, y);
  y += 10;

  for (let i = 0; i < data.matches.length; i++) {
    y = addProgramCard(doc, data.matches[i], i, y);
  }

  // Add footer
  addFooter(doc, data.centroPyme);

  // Return as buffer
  const arrayBuffer = doc.output('arraybuffer');
  return Buffer.from(arrayBuffer);
}

/**
 * Save PDF to file
 */
export async function savePDF(buffer: Buffer, filename: string): Promise<string> {
  // Ensure output directory exists
  if (!existsSync(OUTPUT_DIR)) {
    await mkdir(OUTPUT_DIR, { recursive: true });
  }

  const filepath = join(OUTPUT_DIR, filename);
  await writeFile(filepath, buffer);

  console.log(`📄 PDF saved: ${filepath}`);
  return filepath;
}

/**
 * Generate and save comparison PDF for a company's matches
 */
export async function generateAndSaveReport(
  company: Company,
  matches: MatchedProgram[],
  centroPyme?: string
): Promise<string> {
  const data: ReportData = {
    company,
    matches,
    generatedAt: new Date().toISOString(),
    centroPyme,
  };

  const buffer = await generateComparisonPDF(data);

  // Generate filename with timestamp
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const sanitizedName = company.nombre.replace(/[^a-zA-Z0-9]/g, '_').substring(0, 20);
  const filename = `informe_${sanitizedName}_${timestamp}.pdf`;

  return savePDF(buffer, filename);
}

// ===========================================
// CLI Entry Point
// ===========================================

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args.includes('--help')) {
    console.log(`
Ana - PDF Generation Script

Usage:
  npx tsx scripts/pdf-generation.ts --demo
  npx tsx scripts/pdf-generation.ts --company <id> --programs <id1,id2,id3>

Options:
  --demo              Generate a demo PDF with sample data
  --company <id>      Airtable company record ID
  --programs <ids>    Comma-separated program IDs
  --centro <name>     Centro PYME to include

Examples:
  npx tsx scripts/pdf-generation.ts --demo
  npx tsx scripts/pdf-generation.ts --company rec123 --programs rec456,rec789
    `);
    process.exit(0);
  }

  // Demo mode
  if (args.includes('--demo')) {
    console.log('📄 Generating demo PDF...');

    const demoCompany: Company = {
      id: 'demo',
      rut: '12345678-9',
      nombre: 'Alimentos del Sur SRL',
      razonSocial: 'Alimentos del Sur SRL',
      rubro: 'Alimentos y Bebidas',
      departamento: 'Salto',
      empleados: 8,
      antiguedad: 5,
      billing: '50k_200k',
      identifiedProblems: ['export', 'certification'],
      whatsappNumber: '+59899123456',
      tieneCertificadoPyme: true,
      recibeAsistenciaAnde: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const demoMatches: MatchedProgram[] = [
      {
        program: {
          id: 'prog1',
          institution: 'ANDE',
          programa: 'Check Exportador 2025',
          objetivos:
            'Apoyar a PyMEs uruguayas en su proceso de internacionalización, brindando herramientas y asistencia técnica para acceder a mercados internacionales.',
          ventanaPostulacionInicio: '01/01/2025',
          ventanaPostulacionFin: '31/12/2025',
          condicionesPostulante: ['Ser PyME según DINAPYME', 'Al día con BPS y DGI'],
          beneficios: [
            'Hasta 40 horas de consultoría especializada',
            'Análisis de mercados objetivo',
            'Plan de exportación personalizado',
            'Cofinanciamiento del 80% del costo',
          ],
          requisitos: ['Formulario de postulación', 'Certificado BPS vigente'],
          formaPostularse: 'https://ande.org.uy/check-exportador',
          montoMaximo: 'USD 5,000',
          duracion: '6 meses',
          targetProblems: ['export'],
          contacto: 'exporta@ande.org.uy',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        score: 0.92,
        reason:
          'Ideal para su objetivo de exportación. Su rubro de alimentos tiene alta demanda internacional.',
      },
      {
        program: {
          id: 'prog2',
          institution: 'ANDE',
          programa: 'Check RUNAEV 2025',
          objetivos:
            'Facilitar el registro sanitario RUNAEV para empresas del sector alimenticio que deseen cumplir con los requisitos de comercialización.',
          ventanaPostulacionInicio: '01/02/2025',
          ventanaPostulacionFin: '30/06/2025',
          condicionesPostulante: ['Sector alimentos', 'Inscripto en DILAVE'],
          beneficios: [
            '10 horas de asistencia técnica',
            'Cobertura del 80% del costo',
            'Acompañamiento en el proceso de registro',
          ],
          requisitos: ['Inscripción DILAVE', 'Plano de planta'],
          formaPostularse: 'runaev@ande.org.uy',
          montoMaximo: 'USD 2,500',
          duracion: '4 meses',
          targetProblems: ['certification'],
          contacto: 'runaev@ande.org.uy',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        score: 0.87,
        reason:
          'Requisito previo para exportar alimentos. Le permitirá obtener la habilitación sanitaria necesaria.',
      },
      {
        program: {
          id: 'prog3',
          institution: 'INEFOP',
          programa: 'Capacitación en Comercio Exterior',
          objetivos:
            'Formar a trabajadores de PyMEs en los aspectos fundamentales del comercio internacional.',
          ventanaPostulacionInicio: '01/03/2025',
          ventanaPostulacionFin: '30/09/2025',
          condicionesPostulante: ['Empresa formal', 'Trabajadores en relación de dependencia'],
          beneficios: [
            'Curso de 60 horas sin costo',
            'Certificación oficial',
            'Material didáctico incluido',
          ],
          requisitos: ['Cédula de identidad', 'Constancia de empleo'],
          formaPostularse: 'https://inefop.org.uy/cursos',
          targetProblems: ['training', 'export'],
          contacto: 'cursos@inefop.org.uy',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        score: 0.78,
        reason: 'Complementa su estrategia de exportación con formación para su equipo.',
      },
    ];

    const filepath = await generateAndSaveReport(
      demoCompany,
      demoMatches,
      'Centro PyME Salto - Tel: 473 12345'
    );

    console.log(`✅ Demo PDF generated: ${filepath}`);
    process.exit(0);
  }

  // Real mode - fetch from Airtable
  // TODO: Implement fetching company and programs from Airtable
  console.log('❌ Real mode not yet implemented. Use --demo for testing.');
  process.exit(1);
}

// Run if called directly
main();
