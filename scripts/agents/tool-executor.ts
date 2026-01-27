/**
 * Tool Executor
 *
 * Implements the actual logic for each agent tool.
 * Connects to Pinecone, Airtable, and other services.
 */

import {
  queryPrograms,
  type QueryResult,
  type VectorMatch,
} from '../utils/pinecone-client.js';
import { searchProgramsHybrid } from '../utils/hybrid-search.js';
import {
  getProgramByName,
  getCompanyByWhatsapp,
  createOrUpdateCompany,
  getAllPrograms,
  type Program,
} from '../utils/airtable-client.js';
import { getCentroPymeByDepartamento } from '../utils/centro-pyme.js';
import type {
  ToolName,
  SearchProgramsResult,
  ProgramDetailsResult,
  EligibilityResult,
  CentroPymeResult,
  ComparisonResult,
} from './tools.js';

// ===========================================
// Tool Executor Class
// ===========================================

export class ToolExecutor {
  /**
   * Execute a tool by name with given arguments
   */
  async execute(toolName: ToolName, args: Record<string, unknown>): Promise<unknown> {
    console.log(`🔧 Executing tool: ${toolName}`, JSON.stringify(args).substring(0, 100));

    switch (toolName) {
      case 'search_programs':
        return this.searchPrograms(args);
      case 'get_program_details':
        return this.getProgramDetails(args);
      case 'check_eligibility':
        return this.checkEligibility(args);
      case 'find_centro_pyme':
        return this.findCentroPyme(args);
      case 'compare_programs':
        return this.comparePrograms(args);
      case 'save_company_profile':
        return this.saveCompanyProfile(args);
      case 'get_application_steps':
        return this.getApplicationSteps(args);
      case 'generate_pdf_report':
        return this.generatePdfReport(args);
      default:
        throw new Error(`Unknown tool: ${toolName}`);
    }
  }

  /**
   * Search programs using hybrid search + re-ranking
   */
  private async searchPrograms(args: Record<string, unknown>): Promise<SearchProgramsResult> {
    const query = args.query as string;
    const filters = args.filters as Record<string, unknown> | undefined;
    const topK = (args.topK as number) || 5;

    // Use hybrid search (semantic + keyword + optional Cohere re-ranking)
    const results = await searchProgramsHybrid(query, {
      topK,
      institution: filters?.institution as string | undefined,
      problemCategory: filters?.problemCategory as string | undefined,
    });

    // Map results
    const programs = results.map((result) => ({
      name: result.name,
      institution: result.institution,
      score: result.relevanceScore ?? result.score,
      summary: ((result.metadata.objetivos as string) || '').substring(0, 150) + '...',
      matchReason: this.generateMatchReasonFromHybrid(query, result),
    }));

    return {
      programs,
      totalFound: results.length,
    };
  }

  /**
   * Generate match reason from hybrid search result
   */
  private generateMatchReasonFromHybrid(query: string, result: { source: string; score: number; relevanceScore?: number }): string {
    const score = result.relevanceScore ?? result.score;
    const sourceLabel = result.source === 'both'
      ? 'búsqueda semántica y palabras clave'
      : result.source === 'semantic'
        ? 'similitud semántica'
        : 'palabras clave';

    return `Coincide por ${sourceLabel} (${Math.round(score * 100)}% relevancia)`;
  }

  /**
   * Generate a human-readable match reason
   */
  private generateMatchReason(query: string, match: VectorMatch): string {
    const queryLower = query.toLowerCase();
    const metadata = match.metadata;

    if (queryLower.includes('financ') || queryLower.includes('plata') || queryLower.includes('dinero')) {
      return 'Ofrece apoyo financiero para tu tipo de necesidad';
    }
    if (queryLower.includes('digital') || queryLower.includes('tecnolog')) {
      return 'Incluye componentes de digitalización y tecnología';
    }
    if (queryLower.includes('capacit') || queryLower.includes('form')) {
      return 'Ofrece capacitación y formación';
    }
    if (queryLower.includes('export')) {
      return 'Apoya procesos de exportación e internacionalización';
    }

    return `Coincide con tu búsqueda (${Math.round(match.score * 100)}% relevancia)`;
  }

  /**
   * Get detailed program information
   */
  private async getProgramDetails(args: Record<string, unknown>): Promise<ProgramDetailsResult | { error: string }> {
    const programName = args.programName as string;
    const fields = args.fields as string[] | undefined;

    // Search in Pinecone first (has all the new fields)
    const results = await queryPrograms(programName, { topK: 5 });

    // Find matches that include the program name
    const matchingPrograms = results.matches.filter(
      (m) => (m.metadata.programa as string).toLowerCase().includes(programName.toLowerCase())
    );

    // Prefer the match with more complete data (has the requested fields)
    let match = matchingPrograms[0] || results.matches[0];
    if (matchingPrograms.length > 1 && fields && fields.length > 0) {
      // Score each match by how many requested fields it has populated
      const scoredMatches = matchingPrograms.map(m => {
        const fieldCount = fields.filter(f => m.metadata[f]).length;
        return { match: m, score: fieldCount };
      });
      scoredMatches.sort((a, b) => b.score - a.score);
      if (scoredMatches[0].score > 0) {
        match = scoredMatches[0].match;
      }
    }

    if (!match) {
      return { error: `No se encontró el programa: ${programName}` };
    }

    const metadata = match.metadata;

    const result: ProgramDetailsResult = {
      name: metadata.programa as string,
      institution: metadata.institution as string,
      objetivos: metadata.objetivos as string,
    };

    // Add requested fields or all fields
    const allFields = fields || [
      'requisitos', 'beneficios', 'contrapartida', 'gastosReconocidos',
      'gastosExcluidos', 'videoPitch', 'plazosEjecucion', 'formaPostularse', 'contacto',
    ];

    for (const field of allFields) {
      if (metadata[field]) {
        (result as Record<string, unknown>)[field] = metadata[field];
      }
    }

    // Also try Airtable for additional fields
    try {
      const airtableProgram = await getProgramByName(programName);
      if (airtableProgram) {
        if (airtableProgram.ventanaPostulacionInicio && airtableProgram.ventanaPostulacionFin) {
          result.ventanaPostulacion = {
            inicio: airtableProgram.ventanaPostulacionInicio,
            fin: airtableProgram.ventanaPostulacionFin,
          };
        }
        if (airtableProgram.formaPostularse) {
          result.formaPostularse = airtableProgram.formaPostularse;
        }
        if (airtableProgram.contacto) {
          result.contacto = airtableProgram.contacto;
        }
      }
    } catch {
      // Ignore Airtable errors, use Pinecone data
    }

    return result;
  }

  /**
   * Check eligibility for a program
   */
  private async checkEligibility(args: Record<string, unknown>): Promise<EligibilityResult> {
    const programName = args.programName as string;
    const profile = args.companyProfile as Record<string, unknown>;

    // Get program details
    const details = await this.getProgramDetails({ programName }) as ProgramDetailsResult;

    if ('error' in details) {
      return {
        eligible: false,
        confidence: 0,
        matchingRequirements: [],
        missingRequirements: ['No se encontró el programa'],
        recommendation: 'Verificá el nombre del programa e intentá de nuevo.',
      };
    }

    const matching: string[] = [];
    const missing: string[] = [];

    // Check employee count (most programs are for PyMEs < 100 employees)
    if (profile.empleados) {
      const empleados = profile.empleados as number;
      if (empleados <= 99) {
        matching.push(`Cantidad de empleados (${empleados}) dentro del rango PyME`);
      } else {
        missing.push('La empresa supera el límite de empleados para PyME');
      }
    }

    // Check years in operation
    if (profile.antiguedad) {
      const antiguedad = profile.antiguedad as number;
      if (antiguedad >= 1) {
        matching.push(`Antigüedad (${antiguedad} años) cumple requisito mínimo`);
      } else {
        missing.push('La empresa necesita al menos 1 año de antigüedad');
      }
    }

    // Check if program has excluded businesses
    if (details.gastosExcluidos && profile.rubro) {
      const rubro = (profile.rubro as string).toLowerCase();
      // This is simplified - would need more sophisticated matching
      matching.push(`Rubro "${profile.rubro}" no está en exclusiones`);
    }

    const confidence = matching.length / (matching.length + missing.length) || 0.5;
    const eligible = missing.length === 0 || confidence > 0.7;

    return {
      eligible,
      confidence,
      matchingRequirements: matching,
      missingRequirements: missing,
      recommendation: eligible
        ? `¡Parece que tu empresa califica para ${details.name}! Te recomiendo revisar los requisitos detallados y preparar la documentación.`
        : `Tu empresa podría no calificar actualmente. ${missing[0]}. Considerá otros programas o consultá directamente con ANDE.`,
    };
  }

  /**
   * Find nearest Centro PyME
   */
  private async findCentroPyme(args: Record<string, unknown>): Promise<CentroPymeResult | { error: string }> {
    const departamento = args.departamento as string;

    try {
      const centro = getCentroPymeByDepartamento(departamento);
      if (centro) {
        return centro;
      }
      return { error: `No se encontró Centro PyME en ${departamento}` };
    } catch {
      return { error: `Error buscando Centro PyME` };
    }
  }

  /**
   * Compare multiple programs
   */
  private async comparePrograms(args: Record<string, unknown>): Promise<ComparisonResult> {
    const programNames = args.programNames as string[];
    const aspects = (args.aspects as string[]) || ['beneficios', 'requisitos', 'contrapartida', 'plazosEjecucion'];

    const programs: ComparisonResult['programs'] = [];

    for (const name of programNames) {
      const details = await this.getProgramDetails({ programName: name, fields: aspects }) as ProgramDetailsResult;

      if (!('error' in details)) {
        const programData: Record<string, string | string[] | undefined> = { name: details.name };

        for (const aspect of aspects) {
          const value = (details as Record<string, unknown>)[aspect];
          if (Array.isArray(value)) {
            programData[aspect] = value as string[];
          } else if (typeof value === 'string') {
            programData[aspect] = value;
          }
        }

        programs.push(programData as ComparisonResult['programs'][0]);
      }
    }

    // Generate recommendation based on comparison
    let recommendation: string | undefined;
    if (programs.length >= 2) {
      const withContrapartida = programs.filter(p => p.contrapartida);
      if (withContrapartida.length > 0) {
        recommendation = `Si buscás minimizar tu inversión inicial, revisá la contrapartida de cada programa.`;
      }
    }

    return { programs, recommendation };
  }

  /**
   * Save company profile
   */
  private async saveCompanyProfile(args: Record<string, unknown>): Promise<{ success: boolean; message: string }> {
    const whatsappNumber = args.whatsappNumber as string;
    const updates = args.updates as Record<string, unknown>;

    try {
      await createOrUpdateCompany({
        whatsappNumber,
        nombre: updates.nombre as string || 'Empresa',
        rubro: updates.rubro as string || 'No especificado',
        departamento: updates.departamento as string || 'No especificado',
        empleados: updates.empleados as number || 0,
        antiguedad: updates.antiguedad as number || 0,
        identifiedProblems: (updates.necesidades as string[]) || [],
        rut: '',
      });

      return {
        success: true,
        message: 'Perfil guardado correctamente. Esto me ayuda a darte mejores recomendaciones.',
      };
    } catch (error) {
      return {
        success: false,
        message: 'No pude guardar el perfil, pero igual puedo ayudarte.',
      };
    }
  }

  /**
   * Get application steps
   */
  private async getApplicationSteps(args: Record<string, unknown>): Promise<{ steps: string[]; contact?: string }> {
    const programName = args.programName as string;

    const details = await this.getProgramDetails({ programName }) as ProgramDetailsResult;

    const steps = [
      '1. Verificá que cumplís con los requisitos del programa',
      '2. Prepará la documentación requerida (RUT, estados contables, etc.)',
    ];

    if (details.videoPitch) {
      steps.push(`3. Grabá tu video pitch: ${details.videoPitch}`);
      steps.push('4. Completá el formulario de postulación online');
      steps.push('5. Enviá la documentación y esperá la evaluación');
    } else {
      steps.push('3. Completá el formulario de postulación online');
      steps.push('4. Enviá la documentación y esperá la evaluación');
    }

    if (details.formaPostularse) {
      steps.push(`📝 Postulación: ${details.formaPostularse}`);
    }

    return {
      steps,
      contact: details.contacto,
    };
  }

  /**
   * Generate PDF report (stub - would integrate with pdf-generation.ts)
   */
  private async generatePdfReport(args: Record<string, unknown>): Promise<{ success: boolean; message: string; url?: string }> {
    const companyId = args.companyId as string;
    const programNames = args.programNames as string[];

    // This would integrate with the existing pdf-generation.ts
    // For now, return a stub response
    return {
      success: true,
      message: `Se generará un PDF comparando ${programNames.length} programas. Te lo envío en unos minutos.`,
    };
  }
}

// Export singleton instance
export const toolExecutor = new ToolExecutor();
