/**
 * Airtable Client Wrapper
 * CRUD operations for Programs, Companies, Matches, Conversations, and Leads tables
 * Supports multiple institutions: ANDE, INEFOP, ANII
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

// Supported institutions
export type Institution = 'ANDE' | 'INEFOP' | 'ANII';

// Table names (configurable via env)
const TABLES = {
  PROGRAMS: process.env.AIRTABLE_PROGRAMS_TABLE ?? 'Programs',
  COMPANIES: process.env.AIRTABLE_COMPANIES_TABLE ?? 'Companies',
  MATCHES: process.env.AIRTABLE_MATCHES_TABLE ?? 'Matches',
  CONVERSATIONS: process.env.AIRTABLE_CONVERSATIONS_TABLE ?? 'Conversations',
  LEADS: process.env.AIRTABLE_LEADS_TABLE ?? 'Leads',
};

// ===========================================
// Type Definitions
// ===========================================

/**
 * Billing range for company eligibility matching
 */
export type BillingRange =
  | 'under_50k'      // < $50,000 USD/year
  | '50k_200k'       // $50,000 - $200,000 USD/year
  | '200k_500k'      // $200,000 - $500,000 USD/year
  | '500k_1m'        // $500,000 - $1,000,000 USD/year
  | 'over_1m';       // > $1,000,000 USD/year

/**
 * Problem categories for intelligent matching (based on institutional criteria)
 */
export type ProblemCategory =
  | 'financing'           // Access to capital/funding
  | 'digitalization'      // Digital transformation needs
  | 'export'              // International expansion
  | 'certification'       // Quality/regulatory certifications
  | 'training'            // Staff training and development
  | 'innovation'          // R&D and innovation projects
  | 'sustainability'      // Environmental sustainability
  | 'formalization'       // Business formalization
  | 'other';              // Other needs

export interface Program {
  id: string;
  institution: Institution;          // ANDE, INEFOP, or ANII
  programa: string;
  objetivos: string;
  ventanaPostulacionInicio: string;
  ventanaPostulacionFin: string;
  condicionesPostulante: string[];
  beneficios: string[];
  requisitos: string[];
  formaPostularse?: string;          // How to apply (URL, form, email) - from flowchart
  montoMaximo?: string;              // Maximum support amount - from flowchart
  duracion?: string;                 // Program duration - from flowchart
  targetProblems: ProblemCategory[]; // Problems this program addresses
  targetBillingRange?: BillingRange[]; // Eligible billing ranges
  contacto?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Company {
  id: string;
  rut: string;
  nombre: string;
  razonSocial?: string;                   // Legal registered name (from flowchart)
  rubro: string;
  departamento: string;
  empleados: number;
  antiguedad: number;
  billing?: BillingRange;                 // Annual revenue range for eligibility
  identifiedProblems: ProblemCategory[];  // Problems identified during chat
  whatsappNumber: string;
  tieneCertificadoPyme?: boolean;         // Has SME certification (from flowchart)
  recibeAsistenciaAnde?: boolean;         // Currently receiving ANDE assistance (from flowchart)
  centroPymeCercano?: string;             // Nearest Centro PYME location (from flowchart)
  profileCompleteness?: number;           // 0-100% profile completion score
  createdAt: string;
  updatedAt: string;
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

/**
 * Lead status for tracking handoff to institutions
 */
export type LeadStatus = 'pending' | 'sent' | 'contacted' | 'converted' | 'rejected';

/**
 * Lead interface for institution handoff (from flowchart)
 * Represents a qualified company ready for institutional contact
 */
export interface Lead {
  id: string;
  companyId: string;
  matchedPrograms: string[];           // Program IDs that matched
  matchScores: Record<string, number>; // Program ID -> score mapping
  targetInstitutions: Institution[];   // Institutions to notify
  consentGiven: boolean;               // User explicitly consented
  consentTimestamp?: string;           // When consent was given
  consentMessage?: string;             // Exact consent message for audit
  centroPymeAsignado?: string;         // Assigned Centro PYME location
  status: LeadStatus;
  notificationSentAt?: string;         // When notification was sent
  institutionNotes?: string;           // Notes from institution follow-up
  followUpDate?: string;               // Scheduled follow-up date
  createdAt: string;
  updatedAt: string;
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

  // Convert newline-separated strings back to arrays
  const stringToArray = (val: unknown): string[] => {
    if (Array.isArray(val)) return val as string[];
    if (typeof val === 'string' && val.trim()) return val.split('\n').filter(s => s.trim());
    return [];
  };

  return {
    id: record.id,
    institution: (fields['Institution'] as Institution) ?? 'ANDE',
    programa: String(fields['Programa'] ?? ''),
    objetivos: String(fields['Objetivos'] ?? ''),
    ventanaPostulacionInicio: String(fields['Ventana Inicio'] ?? ''),
    ventanaPostulacionFin: String(fields['Ventana Fin'] ?? ''),
    condicionesPostulante: stringToArray(fields['Condiciones']),
    beneficios: stringToArray(fields['Beneficios']),
    requisitos: stringToArray(fields['Requisitos']),
    formaPostularse: fields['Forma Postularse'] ? String(fields['Forma Postularse']) : undefined,
    montoMaximo: fields['Monto Maximo'] ? String(fields['Monto Maximo']) : undefined,
    duracion: fields['Duracion'] ? String(fields['Duracion']) : undefined,
    targetProblems: stringToArray(fields['Target Problems']) as ProblemCategory[],
    targetBillingRange: stringToArray(fields['Target Billing']) as BillingRange[] | undefined,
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
    razonSocial: fields['Razon Social'] ? String(fields['Razon Social']) : undefined,
    rubro: String(fields['Rubro'] ?? ''),
    departamento: String(fields['Departamento'] ?? ''),
    empleados: Number(fields['Empleados'] ?? 0),
    antiguedad: Number(fields['Antiguedad'] ?? 0),
    billing: fields['Billing'] as BillingRange | undefined,
    identifiedProblems: (fields['Identified Problems'] as ProblemCategory[]) ?? [],
    whatsappNumber: String(fields['WhatsApp'] ?? ''),
    tieneCertificadoPyme: fields['Certificado PyME'] === true,
    recibeAsistenciaAnde: fields['Recibe Asistencia ANDE'] === true,
    centroPymeCercano: fields['Centro PyME'] ? String(fields['Centro PyME']) : undefined,
    profileCompleteness: fields['Profile Completeness'] ? Number(fields['Profile Completeness']) : undefined,
    createdAt: String(fields['Created'] ?? new Date().toISOString()),
    updatedAt: String(fields['Updated'] ?? new Date().toISOString()),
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
    // Check if program exists by name and institution
    const existing = await base(TABLES.PROGRAMS)
      .select({
        filterByFormula: `AND({Programa} = '${program.programa}', {Institution} = '${program.institution}')`,
        maxRecords: 1,
      })
      .firstPage();

    // Convert arrays to newline-separated strings for Airtable text fields
    const arrayToString = (arr: string[]) => arr.join('\n');

    // Core fields - minimal set that should exist in Airtable
    const fields: Record<string, unknown> = {
      Programa: program.programa,
      Objetivos: program.objetivos,
      Beneficios: arrayToString(program.beneficios),
      Requisitos: arrayToString(program.requisitos),
      Contacto: program.contacto ?? '',
    };

    // Optional fields - only add if they have values and might exist in Airtable
    if (program.institution) fields['Institution'] = program.institution;

    // Handle dates - only set if valid date format, otherwise skip (Airtable expects dates)
    const isValidDate = (str: string) => {
      if (!str || str === 'abierta' || str === 'permanente') return false;
      // Check for DD/MM/YYYY or YYYY-MM-DD patterns
      return /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(str) || /^\d{4}-\d{2}-\d{2}/.test(str);
    };
    const convertToISODate = (str: string) => {
      // DD/MM/YYYY → YYYY-MM-DD
      if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(str)) {
        const [d, m, y] = str.split('/');
        return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
      }
      return str;
    };
    if (program.ventanaPostulacionInicio && isValidDate(program.ventanaPostulacionInicio)) {
      fields['Ventana Inicio'] = convertToISODate(program.ventanaPostulacionInicio);
    }
    if (program.ventanaPostulacionFin && isValidDate(program.ventanaPostulacionFin)) {
      fields['Ventana Fin'] = convertToISODate(program.ventanaPostulacionFin);
    }
    if (program.condicionesPostulante?.length) fields['Condiciones'] = arrayToString(program.condicionesPostulante);
    if (program.formaPostularse) fields['Forma Postularse'] = program.formaPostularse;
    if (program.montoMaximo) fields['Monto Maximo'] = program.montoMaximo;
    if (program.duracion) fields['Duracion'] = program.duracion;

    if (existing.length > 0) {
      // Update existing
      const updated = await base(TABLES.PROGRAMS).update(existing[0].id, fields);
      return mapToProgram(updated);
    } else {
      // Create new
      const created = await base(TABLES.PROGRAMS).create(fields);
      return mapToProgram(created);
    }
  });
}

/**
 * Get programs by institution
 */
export async function getProgramsByInstitution(institution: Institution): Promise<Program[]> {
  return withRateLimit(async () => {
    const records = await base(TABLES.PROGRAMS)
      .select({
        filterByFormula: `{Institution} = '${institution}'`,
        maxRecords: 100,
      })
      .all();
    return records.map(mapToProgram);
  });
}

/**
 * Get programs that match specific problems
 */
export async function getProgramsByProblems(problems: ProblemCategory[]): Promise<Program[]> {
  return withRateLimit(async () => {
    const records = await base(TABLES.PROGRAMS).select({ maxRecords: 100 }).all();
    const programs = records.map(mapToProgram);
    // Filter programs that target at least one of the identified problems
    return programs.filter((p) =>
      p.targetProblems.some((target) => problems.includes(target))
    );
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
  company: Omit<Company, 'id' | 'createdAt' | 'updatedAt'>
): Promise<Company> {
  return withRateLimit(async () => {
    const now = new Date().toISOString();
    const created = await base(TABLES.COMPANIES).create({
      RUT: company.rut,
      Nombre: company.nombre,
      'Razon Social': company.razonSocial ?? '',
      Rubro: company.rubro,
      Departamento: company.departamento,
      Empleados: company.empleados,
      Antiguedad: company.antiguedad,
      Billing: company.billing ?? '',
      'Identified Problems': company.identifiedProblems ?? [],
      WhatsApp: company.whatsappNumber,
      'Certificado PyME': company.tieneCertificadoPyme ?? false,
      'Recibe Asistencia ANDE': company.recibeAsistenciaAnde ?? false,
      'Centro PyME': company.centroPymeCercano ?? '',
      'Profile Completeness': company.profileCompleteness ?? 0,
      Created: now,
      Updated: now,
    });
    return mapToCompany(created);
  });
}

export async function updateCompany(
  id: string,
  updates: Partial<Omit<Company, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<Company> {
  return withRateLimit(async () => {
    const fields: Record<string, unknown> = {
      Updated: new Date().toISOString(),
    };
    if (updates.rut) fields['RUT'] = updates.rut;
    if (updates.nombre) fields['Nombre'] = updates.nombre;
    if (updates.razonSocial !== undefined) fields['Razon Social'] = updates.razonSocial;
    if (updates.rubro) fields['Rubro'] = updates.rubro;
    if (updates.departamento) fields['Departamento'] = updates.departamento;
    if (updates.empleados !== undefined) fields['Empleados'] = updates.empleados;
    if (updates.antiguedad !== undefined) fields['Antiguedad'] = updates.antiguedad;
    if (updates.billing) fields['Billing'] = updates.billing;
    if (updates.identifiedProblems) fields['Identified Problems'] = updates.identifiedProblems;
    if (updates.tieneCertificadoPyme !== undefined) fields['Certificado PyME'] = updates.tieneCertificadoPyme;
    if (updates.recibeAsistenciaAnde !== undefined) fields['Recibe Asistencia ANDE'] = updates.recibeAsistenciaAnde;
    if (updates.centroPymeCercano !== undefined) fields['Centro PyME'] = updates.centroPymeCercano;
    if (updates.profileCompleteness !== undefined) fields['Profile Completeness'] = updates.profileCompleteness;

    const updated = await base(TABLES.COMPANIES).update(id, fields);
    return mapToCompany(updated);
  });
}

/**
 * Add identified problems to a company profile during chat
 */
export async function addCompanyProblems(
  id: string,
  problems: ProblemCategory[]
): Promise<Company> {
  return withRateLimit(async () => {
    const record = await base(TABLES.COMPANIES).find(id);
    const existingProblems = (record.fields['Identified Problems'] as ProblemCategory[]) ?? [];
    const allProblems = [...new Set([...existingProblems, ...problems])];

    return updateCompany(id, { identifiedProblems: allProblems });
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

// ===========================================
// Leads CRUD (Institution Handoff)
// ===========================================

/**
 * Convert Airtable record to Lead type
 */
function mapToLead(record: AirtableRecord<FieldSet>): Lead {
  const fields = record.fields;
  return {
    id: record.id,
    companyId: String(fields['CompanyId'] ?? ''),
    matchedPrograms: (fields['Matched Programs'] as string[]) ?? [],
    matchScores: fields['Match Scores'] ? JSON.parse(String(fields['Match Scores'])) : {},
    targetInstitutions: (fields['Target Institutions'] as Institution[]) ?? [],
    consentGiven: fields['Consent Given'] === true,
    consentTimestamp: fields['Consent Timestamp'] ? String(fields['Consent Timestamp']) : undefined,
    consentMessage: fields['Consent Message'] ? String(fields['Consent Message']) : undefined,
    centroPymeAsignado: fields['Centro PyME Asignado'] ? String(fields['Centro PyME Asignado']) : undefined,
    status: (fields['Status'] as LeadStatus) ?? 'pending',
    notificationSentAt: fields['Notification Sent'] ? String(fields['Notification Sent']) : undefined,
    institutionNotes: fields['Institution Notes'] ? String(fields['Institution Notes']) : undefined,
    followUpDate: fields['Follow Up Date'] ? String(fields['Follow Up Date']) : undefined,
    createdAt: String(fields['Created'] ?? new Date().toISOString()),
    updatedAt: String(fields['Updated'] ?? new Date().toISOString()),
  };
}

/**
 * Create a new lead for institution handoff
 */
export async function createLead(
  lead: Omit<Lead, 'id' | 'createdAt' | 'updatedAt'>
): Promise<Lead> {
  return withRateLimit(async () => {
    const now = new Date().toISOString();
    const created = await base(TABLES.LEADS).create({
      CompanyId: lead.companyId,
      'Matched Programs': lead.matchedPrograms,
      'Match Scores': JSON.stringify(lead.matchScores),
      'Target Institutions': lead.targetInstitutions,
      'Consent Given': lead.consentGiven,
      'Consent Timestamp': lead.consentTimestamp ?? '',
      'Consent Message': lead.consentMessage ?? '',
      'Centro PyME Asignado': lead.centroPymeAsignado ?? '',
      Status: lead.status,
      'Notification Sent': lead.notificationSentAt ?? '',
      'Institution Notes': lead.institutionNotes ?? '',
      'Follow Up Date': lead.followUpDate ?? '',
      Created: now,
      Updated: now,
    });
    return mapToLead(created);
  });
}

/**
 * Get lead by company ID
 */
export async function getLeadByCompanyId(companyId: string): Promise<Lead | null> {
  return withRateLimit(async () => {
    const records = await base(TABLES.LEADS)
      .select({
        filterByFormula: `{CompanyId} = '${companyId}'`,
        sort: [{ field: 'Created', direction: 'desc' }],
        maxRecords: 1,
      })
      .firstPage();

    return records.length > 0 ? mapToLead(records[0]) : null;
  });
}

/**
 * Get all leads by status
 */
export async function getLeadsByStatus(status: LeadStatus): Promise<Lead[]> {
  return withRateLimit(async () => {
    const records = await base(TABLES.LEADS)
      .select({
        filterByFormula: `{Status} = '${status}'`,
        sort: [{ field: 'Created', direction: 'desc' }],
        maxRecords: 100,
      })
      .all();

    return records.map(mapToLead);
  });
}

/**
 * Update lead status and details
 */
export async function updateLead(
  id: string,
  updates: Partial<Omit<Lead, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<Lead> {
  return withRateLimit(async () => {
    const fields: Record<string, unknown> = {
      Updated: new Date().toISOString(),
    };

    if (updates.status) fields['Status'] = updates.status;
    if (updates.notificationSentAt) fields['Notification Sent'] = updates.notificationSentAt;
    if (updates.institutionNotes !== undefined) fields['Institution Notes'] = updates.institutionNotes;
    if (updates.followUpDate !== undefined) fields['Follow Up Date'] = updates.followUpDate;
    if (updates.centroPymeAsignado !== undefined) fields['Centro PyME Asignado'] = updates.centroPymeAsignado;

    const updated = await base(TABLES.LEADS).update(id, fields);
    return mapToLead(updated);
  });
}

/**
 * Mark lead as sent to institution
 */
export async function markLeadSent(id: string): Promise<Lead> {
  return updateLead(id, {
    status: 'sent',
    notificationSentAt: new Date().toISOString(),
  });
}

/**
 * Calculate profile completeness percentage
 */
export function calculateProfileCompleteness(company: Partial<Company>): number {
  const requiredFields = ['rut', 'nombre', 'rubro', 'departamento', 'empleados', 'antiguedad'];
  const optionalFields = ['razonSocial', 'billing', 'tieneCertificadoPyme', 'recibeAsistenciaAnde'];

  let score = 0;
  const requiredWeight = 70; // Required fields worth 70%
  const optionalWeight = 30; // Optional fields worth 30%

  // Score required fields
  const requiredCount = requiredFields.filter(
    (field) => company[field as keyof Company] !== undefined && company[field as keyof Company] !== ''
  ).length;
  score += (requiredCount / requiredFields.length) * requiredWeight;

  // Score optional fields
  const optionalCount = optionalFields.filter(
    (field) => company[field as keyof Company] !== undefined && company[field as keyof Company] !== ''
  ).length;
  score += (optionalCount / optionalFields.length) * optionalWeight;

  return Math.round(score);
}

export { base, TABLES };
