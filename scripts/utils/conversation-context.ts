/**
 * Conversation Context Manager
 * Maintains conversation history for multi-turn interactions
 *
 * Implements a sliding window of recent messages to maintain
 * context without exceeding token limits.
 */

import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions';
import {
  getConversationsByCompany,
  logConversation,
  type Company,
  type ProblemCategory,
} from './airtable-client.js';

// ===========================================
// Configuration
// ===========================================

/**
 * Default context window settings
 */
const DEFAULT_CONFIG = {
  maxMessages: 10,           // Maximum messages to include in context
  maxTokensEstimate: 4000,   // Approximate token limit for context
  includeSystemPrompt: true, // Whether to include system prompt
  summarizeOlder: true,      // Summarize older messages instead of dropping
};

// ===========================================
// Type Definitions
// ===========================================

export interface ConversationMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  intent?: string;
}

export interface ConversationContext {
  companyId: string;
  whatsappNumber: string;
  messages: ConversationMessage[];
  identifiedProblems: ProblemCategory[];
  currentStep: 'chat' | 'ficha' | 'match' | 'cierre';
  profileComplete: boolean;
  lastInteraction: string;
}

export interface ContextConfig {
  maxMessages?: number;
  maxTokensEstimate?: number;
  includeSystemPrompt?: boolean;
  summarizeOlder?: boolean;
}

// ===========================================
// In-Memory Context Store (for active sessions)
// ===========================================

/**
 * Simple in-memory store for active conversations
 * In production, consider using Redis or similar
 */
const contextStore = new Map<string, ConversationContext>();

/**
 * Get or create conversation context for a user
 */
export async function getContext(
  whatsappNumber: string,
  company?: Company
): Promise<ConversationContext> {
  // Check in-memory store first
  const existing = contextStore.get(whatsappNumber);
  if (existing) {
    return existing;
  }

  // Load from Airtable if company exists
  if (company) {
    const conversations = await getConversationsByCompany(company.id);

    // Convert to ConversationMessage format
    const messages: ConversationMessage[] = [];
    for (const conv of conversations.slice(-DEFAULT_CONFIG.maxMessages)) {
      messages.push({
        role: 'user',
        content: conv.userMessage,
        timestamp: conv.createdAt,
        intent: conv.intent,
      });
      messages.push({
        role: 'assistant',
        content: conv.assistantMessage,
        timestamp: conv.createdAt,
      });
    }

    const context: ConversationContext = {
      companyId: company.id,
      whatsappNumber,
      messages,
      identifiedProblems: company.identifiedProblems || [],
      currentStep: determineCurrentStep(company, messages),
      profileComplete: isProfileComplete(company),
      lastInteraction: conversations[0]?.createdAt || new Date().toISOString(),
    };

    contextStore.set(whatsappNumber, context);
    return context;
  }

  // New conversation
  const newContext: ConversationContext = {
    companyId: '',
    whatsappNumber,
    messages: [],
    identifiedProblems: [],
    currentStep: 'chat',
    profileComplete: false,
    lastInteraction: new Date().toISOString(),
  };

  contextStore.set(whatsappNumber, newContext);
  return newContext;
}

/**
 * Update context with new message
 */
export function addMessage(
  context: ConversationContext,
  role: 'user' | 'assistant',
  content: string,
  intent?: string
): ConversationContext {
  const message: ConversationMessage = {
    role,
    content,
    timestamp: new Date().toISOString(),
    intent,
  };

  // Add to messages
  context.messages.push(message);

  // Trim if exceeds max
  if (context.messages.length > DEFAULT_CONFIG.maxMessages * 2) {
    // Keep system messages and trim oldest
    context.messages = context.messages.slice(-DEFAULT_CONFIG.maxMessages * 2);
  }

  // Update last interaction
  context.lastInteraction = message.timestamp;

  // Save to store
  contextStore.set(context.whatsappNumber, context);

  return context;
}

/**
 * Update identified problems in context
 */
export function addProblems(
  context: ConversationContext,
  problems: ProblemCategory[]
): ConversationContext {
  const unique = [...new Set([...context.identifiedProblems, ...problems])];
  context.identifiedProblems = unique;
  contextStore.set(context.whatsappNumber, context);
  return context;
}

/**
 * Update current step in the process
 */
export function setStep(
  context: ConversationContext,
  step: 'chat' | 'ficha' | 'match' | 'cierre'
): ConversationContext {
  context.currentStep = step;
  contextStore.set(context.whatsappNumber, context);
  return context;
}

/**
 * Clear context for a user (e.g., when conversation ends)
 */
export function clearContext(whatsappNumber: string): void {
  contextStore.delete(whatsappNumber);
}

// ===========================================
// Context to OpenAI Format
// ===========================================

/**
 * Convert conversation context to OpenAI chat format
 */
export function toOpenAIMessages(
  context: ConversationContext,
  systemPrompt: string,
  config?: ContextConfig
): ChatCompletionMessageParam[] {
  const settings = { ...DEFAULT_CONFIG, ...config };
  const messages: ChatCompletionMessageParam[] = [];

  // Add system prompt
  if (settings.includeSystemPrompt) {
    messages.push({
      role: 'system',
      content: systemPrompt,
    });
  }

  // Add context summary if there are older messages
  if (settings.summarizeOlder && context.messages.length > settings.maxMessages) {
    const summary = summarizeOlderMessages(
      context.messages.slice(0, -settings.maxMessages)
    );
    messages.push({
      role: 'system',
      content: `[Resumen de conversación anterior: ${summary}]`,
    });
  }

  // Add recent messages (within window)
  const recentMessages = context.messages.slice(-settings.maxMessages);
  for (const msg of recentMessages) {
    messages.push({
      role: msg.role as 'user' | 'assistant',
      content: msg.content,
    });
  }

  // Add context about identified problems
  if (context.identifiedProblems.length > 0) {
    const lastSystemIdx = messages.findIndex((m) => m.role === 'system');
    if (lastSystemIdx >= 0) {
      const current = messages[lastSystemIdx].content;
      messages[lastSystemIdx].content = `${current}\n\n[Problemas identificados del usuario: ${context.identifiedProblems.join(', ')}]`;
    }
  }

  return messages;
}

/**
 * Estimate token count for messages
 * Uses rough approximation: 1 token ≈ 4 characters
 */
export function estimateTokens(messages: ChatCompletionMessageParam[]): number {
  let totalChars = 0;
  for (const msg of messages) {
    if (typeof msg.content === 'string') {
      totalChars += msg.content.length;
    }
  }
  return Math.ceil(totalChars / 4);
}

// ===========================================
// Persistence (to Airtable)
// ===========================================

/**
 * Persist conversation exchange to Airtable
 */
export async function persistExchange(
  context: ConversationContext,
  userMessage: string,
  assistantMessage: string,
  intent: string
): Promise<void> {
  if (!context.companyId) {
    console.warn('Cannot persist conversation: no company ID');
    return;
  }

  await logConversation({
    companyId: context.companyId,
    whatsappNumber: context.whatsappNumber,
    userMessage,
    assistantMessage,
    intent,
  });
}

// ===========================================
// Helper Functions
// ===========================================

/**
 * Determine current step based on company profile and conversation
 */
function determineCurrentStep(
  company: Company,
  messages: ConversationMessage[]
): 'chat' | 'ficha' | 'match' | 'cierre' {
  // If profile is complete and has problems, likely in match or cierre
  if (isProfileComplete(company)) {
    // Check recent messages for match/cierre indicators
    const recentContent = messages
      .slice(-4)
      .map((m) => m.content.toLowerCase())
      .join(' ');

    if (
      recentContent.includes('contactar') ||
      recentContent.includes('consent') ||
      recentContent.includes('autorizo')
    ) {
      return 'cierre';
    }

    if (
      recentContent.includes('programa') ||
      recentContent.includes('recomend') ||
      recentContent.includes('match')
    ) {
      return 'match';
    }

    return 'match'; // Profile complete, ready for matching
  }

  // If has some profile data but incomplete
  if (company.nombre && company.rubro) {
    return 'ficha';
  }

  return 'chat';
}

/**
 * Check if company profile is complete enough for matching
 */
function isProfileComplete(company: Company): boolean {
  const required = ['nombre', 'rubro', 'departamento', 'empleados'];
  return required.every(
    (field) =>
      company[field as keyof Company] !== undefined &&
      company[field as keyof Company] !== '' &&
      company[field as keyof Company] !== 0
  );
}

/**
 * Summarize older messages for context
 */
function summarizeOlderMessages(messages: ConversationMessage[]): string {
  if (messages.length === 0) return '';

  // Extract key topics and intents
  const intents = messages
    .filter((m) => m.intent)
    .map((m) => m.intent)
    .filter((v, i, a) => a.indexOf(v) === i); // Unique

  // Get key topics from messages
  const topics: string[] = [];
  const keywords = [
    'exportar',
    'capacitación',
    'financiamiento',
    'digitalización',
    'certificación',
    'innovación',
  ];

  for (const msg of messages) {
    for (const keyword of keywords) {
      if (msg.content.toLowerCase().includes(keyword) && !topics.includes(keyword)) {
        topics.push(keyword);
      }
    }
  }

  const parts: string[] = [];
  if (intents.length > 0) {
    parts.push(`Temas anteriores: ${intents.join(', ')}`);
  }
  if (topics.length > 0) {
    parts.push(`Intereses: ${topics.join(', ')}`);
  }

  return parts.join('. ') || 'Conversación inicial';
}

// ===========================================
// Session Management
// ===========================================

/**
 * Check if session is stale (more than 24 hours since last interaction)
 */
export function isSessionStale(context: ConversationContext): boolean {
  const lastInteraction = new Date(context.lastInteraction);
  const now = new Date();
  const hoursSinceLastInteraction =
    (now.getTime() - lastInteraction.getTime()) / (1000 * 60 * 60);

  return hoursSinceLastInteraction > 24;
}

/**
 * Get all active sessions (for monitoring)
 */
export function getActiveSessions(): Map<string, ConversationContext> {
  return new Map(contextStore);
}

/**
 * Clean up stale sessions
 */
export function cleanupStaleSessions(): number {
  let cleaned = 0;
  for (const [whatsappNumber, context] of contextStore) {
    if (isSessionStale(context)) {
      contextStore.delete(whatsappNumber);
      cleaned++;
    }
  }
  return cleaned;
}
