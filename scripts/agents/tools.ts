/**
 * Ana Agent Tools
 *
 * Function calling tools for the agentic RAG system.
 * Each tool is a discrete capability the agent can invoke.
 */

import type { Program, Company, ProblemCategory, BillingRange } from '../utils/airtable-client.js';

// ===========================================
// Tool Definitions (OpenAI Function Calling Format)
// ===========================================

export const TOOL_DEFINITIONS = [
  {
    type: 'function' as const,
    function: {
      name: 'search_programs',
      description: 'Search for programs matching user needs using semantic search. Use this when the user asks about programs, funding, support, or help for their business.',
      parameters: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Natural language search query describing what the user needs',
          },
          filters: {
            type: 'object',
            description: 'Optional filters to narrow results',
            properties: {
              institution: {
                type: 'string',
                enum: ['ANDE', 'INEFOP', 'ANII'],
                description: 'Filter by institution',
              },
              problemCategory: {
                type: 'string',
                enum: ['financing', 'digitalization', 'export', 'certification', 'training', 'innovation', 'sustainability', 'formalization'],
                description: 'Filter by problem category',
              },
            },
          },
          topK: {
            type: 'number',
            description: 'Number of results to return (default: 5)',
          },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'get_program_details',
      description: 'Get detailed information about a specific program. Use this when the user asks for details, requirements, benefits, or specific information about a program.',
      parameters: {
        type: 'object',
        properties: {
          programName: {
            type: 'string',
            description: 'Name of the program (e.g., "Semilla ANDE 2025", "Kits Digitales")',
          },
          fields: {
            type: 'array',
            items: { type: 'string' },
            description: 'Specific fields to retrieve. Options: requisitos, beneficios, contrapartida, gastosReconocidos, gastosExcluidos, videoPitch, plazosEjecucion, formaPostularse, contacto',
          },
        },
        required: ['programName'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'check_eligibility',
      description: 'Check if a company profile is eligible for a specific program. Use this when the user asks if they qualify or are eligible for something.',
      parameters: {
        type: 'object',
        properties: {
          programName: {
            type: 'string',
            description: 'Name of the program to check eligibility for',
          },
          companyProfile: {
            type: 'object',
            description: 'Company information to check against requirements',
            properties: {
              rubro: { type: 'string', description: 'Industry/sector' },
              departamento: { type: 'string', description: 'Location/department' },
              empleados: { type: 'number', description: 'Number of employees' },
              antiguedad: { type: 'number', description: 'Years in operation' },
              facturacion: { type: 'string', description: 'Annual revenue range' },
            },
          },
        },
        required: ['programName', 'companyProfile'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'find_centro_pyme',
      description: 'Find the nearest Centro PyME location for in-person assistance. Use when user asks about offices, locations, or in-person help.',
      parameters: {
        type: 'object',
        properties: {
          departamento: {
            type: 'string',
            description: 'Department/region in Uruguay',
          },
        },
        required: ['departamento'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'compare_programs',
      description: 'Compare multiple programs side by side. Use when user wants to understand differences between programs.',
      parameters: {
        type: 'object',
        properties: {
          programNames: {
            type: 'array',
            items: { type: 'string' },
            description: 'List of program names to compare',
          },
          aspects: {
            type: 'array',
            items: { type: 'string' },
            description: 'Aspects to compare: beneficios, requisitos, contrapartida, plazos',
          },
        },
        required: ['programNames'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'save_company_profile',
      description: 'Save or update company profile information for better recommendations. Use when user provides information about their company.',
      parameters: {
        type: 'object',
        properties: {
          whatsappNumber: {
            type: 'string',
            description: 'WhatsApp number as identifier',
          },
          updates: {
            type: 'object',
            description: 'Company information to save',
            properties: {
              nombre: { type: 'string' },
              rubro: { type: 'string' },
              departamento: { type: 'string' },
              empleados: { type: 'number' },
              antiguedad: { type: 'number' },
              necesidades: { type: 'array', items: { type: 'string' } },
            },
          },
        },
        required: ['whatsappNumber', 'updates'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'generate_pdf_report',
      description: 'Generate a PDF report comparing matched programs for a company. Use when user requests a summary or report.',
      parameters: {
        type: 'object',
        properties: {
          companyId: {
            type: 'string',
            description: 'Company ID or WhatsApp number',
          },
          programNames: {
            type: 'array',
            items: { type: 'string' },
            description: 'Programs to include in report',
          },
        },
        required: ['companyId', 'programNames'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'get_application_steps',
      description: 'Get step-by-step application instructions for a program. Use when user asks how to apply or what the process is.',
      parameters: {
        type: 'object',
        properties: {
          programName: {
            type: 'string',
            description: 'Name of the program',
          },
        },
        required: ['programName'],
      },
    },
  },
];

// ===========================================
// Tool Result Types
// ===========================================

export interface SearchProgramsResult {
  programs: Array<{
    name: string;
    institution: string;
    score: number;
    summary: string;
    matchReason: string;
  }>;
  totalFound: number;
}

export interface ProgramDetailsResult {
  name: string;
  institution: string;
  objetivos: string;
  requisitos?: string[];
  beneficios?: string[];
  contrapartida?: string;
  gastosReconocidos?: string[];
  gastosExcluidos?: string[];
  videoPitch?: string;
  plazosEjecucion?: string;
  formaPostularse?: string;
  contacto?: string;
  ventanaPostulacion?: { inicio: string; fin: string };
}

export interface EligibilityResult {
  eligible: boolean;
  confidence: number;
  matchingRequirements: string[];
  missingRequirements: string[];
  recommendation: string;
}

export interface CentroPymeResult {
  name: string;
  address: string;
  phone?: string;
  email?: string;
  hours?: string;
}

export interface ComparisonResult {
  programs: Array<{
    name: string;
    [aspect: string]: string | string[] | undefined;
  }>;
  recommendation?: string;
}

// ===========================================
// Tool Names Type
// ===========================================

export type ToolName =
  | 'search_programs'
  | 'get_program_details'
  | 'check_eligibility'
  | 'find_centro_pyme'
  | 'compare_programs'
  | 'save_company_profile'
  | 'generate_pdf_report'
  | 'get_application_steps';
