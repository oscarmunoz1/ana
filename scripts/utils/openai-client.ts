/**
 * OpenAI Client Wrapper
 * Provides typed interfaces for GPT-4o-mini, Whisper, and embeddings
 */

import OpenAI from 'openai';
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions';

// Environment validation
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
if (!OPENAI_API_KEY) {
  throw new Error('OPENAI_API_KEY is required');
}

// Initialize client
const openai = new OpenAI({
  apiKey: OPENAI_API_KEY,
});

// Model configuration
// Fine-tuned model for Ana: ft:gpt-4o-mini-2024-07-18:personal:ana-uruguay:Cz3DDdwh
const CHAT_MODEL = process.env.OPENAI_MODEL ?? 'ft:gpt-4o-mini-2024-07-18:personal:ana-uruguay:Cz3DDdwh';
const EMBEDDING_MODEL = process.env.OPENAI_EMBEDDING_MODEL ?? 'text-embedding-3-small';

// Check if using fine-tuned model (for shorter prompts)
const IS_FINE_TUNED = CHAT_MODEL.startsWith('ft:');

/**
 * Generate a chat completion
 */
export async function chat(
  messages: ChatCompletionMessageParam[],
  options?: {
    temperature?: number;
    maxTokens?: number;
    jsonMode?: boolean;
  }
): Promise<string> {
  const response = await openai.chat.completions.create({
    model: CHAT_MODEL,
    messages,
    temperature: options?.temperature ?? 0.7,
    max_tokens: options?.maxTokens ?? 2048,
    response_format: options?.jsonMode ? { type: 'json_object' } : undefined,
  });

  const content = response.choices[0]?.message?.content;
  if (!content) {
    throw new Error('No response content from OpenAI');
  }

  return content;
}

/**
 * Generate embeddings for text
 */
export async function createEmbedding(text: string): Promise<number[]> {
  const response = await openai.embeddings.create({
    model: EMBEDDING_MODEL,
    input: text,
  });

  return response.data[0]?.embedding ?? [];
}

/**
 * Transcribe audio using Whisper
 */
export async function transcribeAudio(
  audioBuffer: Buffer,
  filename: string = 'audio.ogg'
): Promise<string> {
  const file = new File([audioBuffer], filename, { type: 'audio/ogg' });

  const response = await openai.audio.transcriptions.create({
    model: 'whisper-1',
    file,
    language: 'es', // Spanish
  });

  return response.text;
}

/**
 * Extract structured data from text using JSON mode
 */
export async function extractStructured<T>(
  text: string,
  systemPrompt: string,
  schema: string,
  options?: { maxTokens?: number }
): Promise<T> {
  const messages: ChatCompletionMessageParam[] = [
    {
      role: 'system',
      content: `${systemPrompt}\n\nRespond with valid JSON matching this schema:\n${schema}`,
    },
    {
      role: 'user',
      content: text,
    },
  ];

  const response = await chat(messages, {
    jsonMode: true,
    temperature: 0.1,
    maxTokens: options?.maxTokens ?? 4096
  });
  return JSON.parse(response) as T;
}

/**
 * Generate a conversational response for WhatsApp
 * Uses Uruguayan Spanish style and references all three institutions
 */
export async function generateResponse(
  userMessage: string,
  context: string,
  conversationHistory: ChatCompletionMessageParam[] = []
): Promise<string> {
  const systemPrompt = `Sos Ana, una asistente virtual amigable que ayuda a PyMEs uruguayas a encontrar programas de apoyo de ANDE, INEFOP y ANII.

Tu estilo:
- Usá "vos" en lugar de "tú"
- Sé cálida y cercana, usá expresiones uruguayas cuando sea natural (ej: "bárbaro", "dale", "ta")
- Explicá todo de forma clara, evitando jerga burocrática
- Sé concisa pero completa en tus respuestas

Instituciones que conocés:
- ANDE: Desarrollo de PyMEs, emprendimientos, competitividad
- INEFOP: Empleo, formación profesional, capacitación
- ANII: Innovación, investigación, desarrollo tecnológico

Contexto actual sobre programas disponibles:
${context}

Ayudá al usuario a encontrar el programa más adecuado para sus necesidades, identificando sus problemas principales.`;

  const messages: ChatCompletionMessageParam[] = [
    { role: 'system', content: systemPrompt },
    ...conversationHistory,
    { role: 'user', content: userMessage },
  ];

  return chat(messages, { temperature: 0.8, maxTokens: 500 });
}

export { openai, CHAT_MODEL, EMBEDDING_MODEL };
