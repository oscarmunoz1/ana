/**
 * Airtable Client Wrapper
 * CRUD operations for Programs, Companies, Matches, and Conversations tables
 */

import Airtable from 'airtable';
import type { FieldSet, Records, Record as AirtableRecord } from 'airtable';

// Environment validation
const AIRTABLE_API_KEY = process.env.AIRTABLE_API_KEY;
const AIRTABLE_BASE_ID = process.env.AIRTABLE_BASE_ID;

if (!AIRTABLE_API_KEY || !AIRTABLE_BASE_ID) {
  throw new Error('AIRTABLE_API_KEY and AIRTABLE_BASE_ID are required');
}

// Initialize Airtable
Airtable.configure({ apiKey: AIRTABLE_API_KEY });
const base = Airtable.base(AIRTABLE_BASE_ID);

// Table names (configurable via env)
const TABLES = {
  PROGRAMS: process.env.AIRTABLE_PROGRAMS_TABLE ?? 'Programs',
  COMPANIES: process.env.AIRTABLE_COMPANIES_TABLE ?? 'Companies',
  MATCHES: process.env.AIRTABLE_MATCHES_TABLE ?? 'Matches',
  CONVERSATIONS: process.env.AIRTABLE_CONVERSATIONS_TABLE ?? 'Conversations',
};

// ===========================================
// Type Definitions
// ===========================================

export interface Program {
  id: string;
  programa: string;
  objetivos: string;
  ventanaPostulacionInicio: string;
  ventanaPostulacionFin: string;
  condicionesPostulante: string[];
  beneficios: string[];
  requisitos: string[];
  contacto?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Company {
  id: string;
  rut: string;
  nombre: string;
  rubro: string;
  departamento: string;
  empleados: number;
  antiguedad: number;
  whatsappNumber: string;
  createdAt: string;
}

export interface Match {
  id: string;
  companyId: string;
  programId: string;
  score: number;
  reason: string;
  status: 'pending' | 'viewed' | 'applied' | 'dismissed';
  createdAt: string;
}

export interface Conversation {
  id: string;
  companyId: string;
  whatsappNumber: string;
  userMessage: string;
  assistantMessage: string;
  intent: string;
  satisfaction?: number;
  createdAt: string;
}

// ===========================================
// Helper Functions
// ===========================================

/**
 * Rate-limited wrapper for Airtable operations (5 req/sec limit)
 */
async function withRateLimit<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error: unknown) {
    if (error && typeof error === 'object' && 'statusCode' in error && error.statusCode === 429) {
      // Rate limited - wait and retry
      await new Promise((resolve) => setTimeout(resolve, 1000));
      return withRateLimit(fn);
    }
    throw error;
  }
}

/**
 * Convert Airtable record to Program type
 */
function mapToProgram(record: AirtableRecord<FieldSet>): Program {
  const fields = record.fields;
  return {
    id: record.id,
    programa: String(fields['Programa'] ?? ''),
    objetivos: String(fields['Objetivos'] ?? ''),
    ventanaPostulacionInicio: String(fields['Ventana Inicio'] ?? ''),
    ventanaPostulacionFin: String(fields['Ventana Fin'] ?? ''),
    condicionesPostulante: (fields['Condiciones'] as string[]) ?? [],
    beneficios: (fields['Beneficios'] as string[]) ?? [],
    requisitos: (fields['Requisitos'] as string[]) ?? [],
    contacto: fields['Contacto'] ? String(fields['Contacto']) : undefined,
    createdAt: String(fields['Created'] ?? new Date().toISOString()),
    updatedAt: String(fields['Updated'] ?? new Date().toISOString()),
  };
}

/**
 * Convert Airtable record to Company type
 */
function mapToCompany(record: AirtableRecord<FieldSet>): Company {
  const fields = record.fields;
  return {
    id: record.id,
    rut: String(fields['RUT'] ?? ''),
    nombre: String(fields['Nombre'] ?? ''),
    rubro: String(fields['Rubro'] ?? ''),
    departamento: String(fields['Departamento'] ?? ''),
    empleados: Number(fields['Empleados'] ?? 0),
    antiguedad: Number(fields['Antiguedad'] ?? 0),
    whatsappNumber: String(fields['WhatsApp'] ?? ''),
    createdAt: String(fields['Created'] ?? new Date().toISOString()),
  };
}

// ===========================================
// Programs CRUD
// ===========================================

export async function getAllPrograms(): Promise<Program[]> {
  return withRateLimit(async () => {
    const records = await base(TABLES.PROGRAMS).select({ maxRecords: 100 }).all();
    return records.map(mapToProgram);
  });
}

export async function getProgramById(id: string): Promise<Program | null> {
  return withRateLimit(async () => {
    try {
      const record = await base(TABLES.PROGRAMS).find(id);
      return mapToProgram(record);
    } catch {
      return null;
    }
  });
}

export async function upsertProgram(
  program: Omit<Program, 'id' | 'createdAt' | 'updatedAt'>
): Promise<Program> {
  return withRateLimit(async () => {
    // Check if program exists by name
    const existing = await base(TABLES.PROGRAMS)
      .select({
        filterByFormula: `{Programa} = '${program.programa}'`,
        maxRecords: 1,
      })
      .firstPage();

    const fields = {
      Programa: program.programa,
      Objetivos: program.objetivos,
      'Ventana Inicio': program.ventanaPostulacionInicio,
      'Ventana Fin': program.ventanaPostulacionFin,
      Condiciones: program.condicionesPostulante,
      Beneficios: program.beneficios,
      Requisitos: program.requisitos,
      Contacto: program.contacto ?? '',
      Updated: new Date().toISOString(),
    };

    if (existing.length > 0) {
      // Update existing
      const updated = await base(TABLES.PROGRAMS).update(existing[0].id, fields);
      return mapToProgram(updated);
    } else {
      // Create new
      const created = await base(TABLES.PROGRAMS).create({
        ...fields,
        Created: new Date().toISOString(),
      });
      return mapToProgram(created);
    }
  });
}

// ===========================================
// Companies CRUD
// ===========================================

export async function getCompanyByWhatsApp(whatsappNumber: string): Promise<Company | null> {
  return withRateLimit(async () => {
    const records = await base(TABLES.COMPANIES)
      .select({
        filterByFormula: `{WhatsApp} = '${whatsappNumber}'`,
        maxRecords: 1,
      })
      .firstPage();

    return records.length > 0 ? mapToCompany(records[0]) : null;
  });
}

export async function createCompany(
  company: Omit<Company, 'id' | 'createdAt'>
): Promise<Company> {
  return withRateLimit(async () => {
    const created = await base(TABLES.COMPANIES).create({
      RUT: company.rut,
      Nombre: company.nombre,
      Rubro: company.rubro,
      Departamento: company.departamento,
      Empleados: company.empleados,
      Antiguedad: company.antiguedad,
      WhatsApp: company.whatsappNumber,
      Created: new Date().toISOString(),
    });
    return mapToCompany(created);
  });
}

export async function updateCompany(
  id: string,
  updates: Partial<Omit<Company, 'id' | 'createdAt'>>
): Promise<Company> {
  return withRateLimit(async () => {
    const fields: Record<string, unknown> = {};
    if (updates.rut) fields['RUT'] = updates.rut;
    if (updates.nombre) fields['Nombre'] = updates.nombre;
    if (updates.rubro) fields['Rubro'] = updates.rubro;
    if (updates.departamento) fields['Departamento'] = updates.departamento;
    if (updates.empleados) fields['Empleados'] = updates.empleados;
    if (updates.antiguedad) fields['Antiguedad'] = updates.antiguedad;

    const updated = await base(TABLES.COMPANIES).update(id, fields);
    return mapToCompany(updated);
  });
}

// ===========================================
// Conversations CRUD
// ===========================================

export async function logConversation(
  conversation: Omit<Conversation, 'id' | 'createdAt'>
): Promise<Conversation> {
  return withRateLimit(async () => {
    const created = await base(TABLES.CONVERSATIONS).create({
      CompanyId: conversation.companyId,
      WhatsApp: conversation.whatsappNumber,
      UserMessage: conversation.userMessage,
      AssistantMessage: conversation.assistantMessage,
      Intent: conversation.intent,
      Satisfaction: conversation.satisfaction,
      Created: new Date().toISOString(),
    });

    return {
      id: created.id,
      companyId: String(created.fields['CompanyId'] ?? ''),
      whatsappNumber: String(created.fields['WhatsApp'] ?? ''),
      userMessage: String(created.fields['UserMessage'] ?? ''),
      assistantMessage: String(created.fields['AssistantMessage'] ?? ''),
      intent: String(created.fields['Intent'] ?? ''),
      satisfaction: created.fields['Satisfaction'] ? Number(created.fields['Satisfaction']) : undefined,
      createdAt: String(created.fields['Created'] ?? new Date().toISOString()),
    };
  });
}

export async function getConversationsByCompany(companyId: string): Promise<Conversation[]> {
  return withRateLimit(async () => {
    const records = await base(TABLES.CONVERSATIONS)
      .select({
        filterByFormula: `{CompanyId} = '${companyId}'`,
        sort: [{ field: 'Created', direction: 'desc' }],
        maxRecords: 50,
      })
      .all();

    return records.map((record) => ({
      id: record.id,
      companyId: String(record.fields['CompanyId'] ?? ''),
      whatsappNumber: String(record.fields['WhatsApp'] ?? ''),
      userMessage: String(record.fields['UserMessage'] ?? ''),
      assistantMessage: String(record.fields['AssistantMessage'] ?? ''),
      intent: String(record.fields['Intent'] ?? ''),
      satisfaction: record.fields['Satisfaction'] ? Number(record.fields['Satisfaction']) : undefined,
      createdAt: String(record.fields['Created'] ?? new Date().toISOString()),
    }));
  });
}

// ===========================================
// Matches CRUD
// ===========================================

export async function createMatch(
  match: Omit<Match, 'id' | 'createdAt'>
): Promise<Match> {
  return withRateLimit(async () => {
    const created = await base(TABLES.MATCHES).create({
      CompanyId: match.companyId,
      ProgramId: match.programId,
      Score: match.score,
      Reason: match.reason,
      Status: match.status,
      Created: new Date().toISOString(),
    });

    return {
      id: created.id,
      companyId: String(created.fields['CompanyId'] ?? ''),
      programId: String(created.fields['ProgramId'] ?? ''),
      score: Number(created.fields['Score'] ?? 0),
      reason: String(created.fields['Reason'] ?? ''),
      status: (created.fields['Status'] as Match['status']) ?? 'pending',
      createdAt: String(created.fields['Created'] ?? new Date().toISOString()),
    };
  });
}

export { base, TABLES };
