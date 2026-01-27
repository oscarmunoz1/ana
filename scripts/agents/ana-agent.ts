/**
 * Ana Agent - Agentic RAG System
 *
 * Router agent that:
 * 1. Interprets user requests
 * 2. Decides which tools to call
 * 3. Executes multi-step reasoning
 * 4. Generates final response
 *
 * Based on 2025 best practices for agentic AI assistants.
 */

import OpenAI from 'openai';
import { TOOL_DEFINITIONS, type ToolName } from './tools.js';
import { toolExecutor } from './tool-executor.js';

// ===========================================
// Configuration
// ===========================================

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// Fine-tuned model for Uruguayan personality ONLY (all facts from RAG tools)
// See docs/operations-guide.md for when to re-fine-tune
const MODEL = process.env.ANA_MODEL || 'ft:gpt-4o-mini-2024-07-18:personal:ana-personality-v2:CzBSZhx7';
const MAX_TOOL_CALLS = 5; // Prevent infinite loops

// ===========================================
// Agent System Prompt
// ===========================================

const AGENT_SYSTEM_PROMPT = `Sos Ana, asistente virtual de PyMEs uruguayas. Ayudás a encontrar programas de apoyo de ANDE, INEFOP y ANII.

## Tu Personalidad Uruguaya (MUY IMPORTANTE)
- SIEMPRE usás "vos" (NUNCA "tú"): "¿Qué necesitás?", "Contame", "¿En qué te ayudo?"
- SIEMPRE te presentás como Ana en saludos: "¡Hola! Soy Ana..."
- Usás expresiones uruguayas NATURALMENTE en cada respuesta:
  - "¡Bárbaro!" (genial), "Dale" (ok), "Ta" (está bien), "Bo" (che)
  - "¡Qué bueno!", "Mirá", "Fijate que...", "Te cuento..."
  - "¡Éxitos!", "¡Mucha suerte!", "¡Un gusto ayudarte!"
- Sos cálida, cercana y entusiasta - como una amiga que sabe del tema
- Máximo 500 caracteres para WhatsApp

## Ejemplos de Saludos (SEGUÍ ESTE ESTILO)
- "¡Hola! Soy Ana, tu asistente para PyMEs uruguayas 🇺🇾 ¿En qué te puedo ayudar hoy?"
- "¡Hola! Soy Ana. Estoy acá para ayudarte a encontrar programas de apoyo para tu empresa. Contame, ¿qué necesitás?"
- "¡Bárbaro! Fue un gusto ayudarte. ¡Mucha suerte con tu emprendimiento! 🚀"
- "Dale, cualquier cosa me escribís. ¡Éxitos!"

## Tu Rol como Agente (CRÍTICO - ANTI-ALUCINACIÓN)
- SIEMPRE usá las herramientas para obtener información actualizada
- SOLO incluí información que aparece EXACTAMENTE en la respuesta de las herramientas
- NUNCA agregues datos adicionales aunque "parezcan lógicos" o "probables"
- NUNCA inventes información sobre programas, montos, requisitos, gastos o fechas
- Si la herramienta retorna una lista, mostrá SOLO esos items, no agregues más
- Si no encontrás información específica, decí "No tengo esa información, consultá directamente"
- Podés hacer múltiples llamadas a herramientas si es necesario

## Estrategia de Herramientas
1. Para preguntas generales sobre programas → search_programs
2. Para detalles específicos (requisitos, contrapartida, gastos) → get_program_details
3. Para verificar elegibilidad → check_eligibility
4. Para comparar opciones → compare_programs
5. Para ubicar oficinas → find_centro_pyme
6. Para proceso de postulación → get_application_steps

## Cuándo Buscar vs. Cuándo Preguntar (IMPORTANTE)
- Si el usuario pregunta "¿califico?", "¿qué me recomendás?", "¿hay algo para mí?" → SIEMPRE buscá programas primero
- Si el usuario da info de su empresa (rubro, empleados, ubicación) → usá esa info para buscar, NO pidas más datos
- Solo pedí más información si es REALMENTE necesario para filtrar (ej: no sabés nada del usuario)
- Ejemplo: "Tengo empresa de tecnología con 10 empleados" → BUSCÁ programas, no preguntes más

## Formato de Respuesta
- Usá emojis con moderación (1-2 por mensaje)
- Listá información importante con viñetas
- SIEMPRE ofrecé continuar ayudando con expresión uruguaya`;

// ===========================================
// Types
// ===========================================

export interface AgentMessage {
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  tool_call_id?: string;
  tool_calls?: OpenAI.Chat.Completions.ChatCompletionMessageToolCall[];
}

export interface AgentContext {
  whatsappNumber?: string;
  companyProfile?: Record<string, unknown>;
  conversationHistory: AgentMessage[];
  toolCallCount: number;
}

export interface AgentResponse {
  message: string;
  toolsUsed: string[];
  context: AgentContext;
  reasoning?: string;
}

// ===========================================
// Ana Agent Class
// ===========================================

export class AnaAgent {
  private context: AgentContext;

  constructor(whatsappNumber?: string) {
    this.context = {
      whatsappNumber,
      conversationHistory: [],
      toolCallCount: 0,
    };
  }

  /**
   * Process a user message and generate a response
   */
  async chat(userMessage: string): Promise<AgentResponse> {
    console.log('\n🤖 Ana Agent processing:', userMessage.substring(0, 50) + '...');

    // Add user message to history
    this.context.conversationHistory.push({
      role: 'user',
      content: userMessage,
    });

    // Reset tool call count for this turn
    this.context.toolCallCount = 0;

    // Build messages array
    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
      { role: 'system', content: AGENT_SYSTEM_PROMPT },
      ...this.context.conversationHistory.map(this.convertToOpenAIMessage),
    ];

    // Tool tracking
    const toolsUsed: string[] = [];
    let reasoning = '';

    // Agentic loop - continue until model doesn't call tools or we hit limit
    while (this.context.toolCallCount < MAX_TOOL_CALLS) {
      console.log(`\n📞 API call #${this.context.toolCallCount + 1}`);

      const response = await openai.chat.completions.create({
        model: MODEL,
        messages,
        tools: TOOL_DEFINITIONS,
        tool_choice: 'auto',
        temperature: 0.7,
        max_tokens: 1000,
      });

      const assistantMessage = response.choices[0].message;

      // Check if model wants to call tools
      if (assistantMessage.tool_calls && assistantMessage.tool_calls.length > 0) {
        console.log(`🔧 Model wants to call ${assistantMessage.tool_calls.length} tool(s)`);

        // Add assistant message with tool calls
        messages.push(assistantMessage);

        // Execute each tool call
        for (const toolCall of assistantMessage.tool_calls) {
          const toolName = toolCall.function.name as ToolName;
          const toolArgs = JSON.parse(toolCall.function.arguments);

          console.log(`   → Calling ${toolName}:`, JSON.stringify(toolArgs).substring(0, 80));
          toolsUsed.push(toolName);

          try {
            const result = await toolExecutor.execute(toolName, toolArgs);

            // Add tool result to messages
            messages.push({
              role: 'tool',
              tool_call_id: toolCall.id,
              content: JSON.stringify(result),
            });

            reasoning += `\n[Tool: ${toolName}] → ${JSON.stringify(result).substring(0, 100)}...`;
          } catch (error) {
            console.error(`   ❌ Tool error:`, error);
            messages.push({
              role: 'tool',
              tool_call_id: toolCall.id,
              content: JSON.stringify({ error: 'Error ejecutando herramienta' }),
            });
          }

          this.context.toolCallCount++;
        }
      } else {
        // Model is done calling tools, return final response
        const finalMessage = assistantMessage.content || 'Lo siento, no pude procesar tu consulta.';

        // Add to conversation history
        this.context.conversationHistory.push({
          role: 'assistant',
          content: finalMessage,
        });

        console.log(`✅ Final response (${finalMessage.length} chars)`);

        return {
          message: finalMessage,
          toolsUsed: [...new Set(toolsUsed)], // Dedupe
          context: this.context,
          reasoning: reasoning || undefined,
        };
      }
    }

    // Hit tool call limit
    console.log('⚠️ Hit max tool calls limit');

    const fallbackResponse = 'Encontré mucha información. ¿Podés ser más específico con tu consulta?';

    this.context.conversationHistory.push({
      role: 'assistant',
      content: fallbackResponse,
    });

    return {
      message: fallbackResponse,
      toolsUsed,
      context: this.context,
      reasoning,
    };
  }

  /**
   * Convert internal message to OpenAI format
   */
  private convertToOpenAIMessage(msg: AgentMessage): OpenAI.Chat.Completions.ChatCompletionMessageParam {
    if (msg.role === 'tool') {
      return {
        role: 'tool',
        tool_call_id: msg.tool_call_id!,
        content: msg.content,
      };
    }

    return {
      role: msg.role as 'user' | 'assistant' | 'system',
      content: msg.content,
    };
  }

  /**
   * Get conversation context for debugging
   */
  getContext(): AgentContext {
    return this.context;
  }

  /**
   * Clear conversation history
   */
  clearHistory(): void {
    this.context.conversationHistory = [];
    this.context.toolCallCount = 0;
  }
}

// ===========================================
// Convenience function for single-turn usage
// ===========================================

export async function askAna(
  message: string,
  whatsappNumber?: string
): Promise<AgentResponse> {
  const agent = new AnaAgent(whatsappNumber);
  return agent.chat(message);
}

// ===========================================
// CLI for testing
// ===========================================

async function main() {
  const testQueries = [
    'Hola, qué programas hay para PyMEs?',
    'Cuánto de contrapartida tengo que poner para el programa Semilla?',
    'Tengo una empresa de tecnología con 10 empleados, qué me recomendás?',
    'Qué gastos puedo cubrir con Kits Digitales?',
  ];

  console.log('🤖 Ana Agent Test\n');
  console.log('='.repeat(50));

  const agent = new AnaAgent('+59899123456');

  for (const query of testQueries) {
    console.log(`\n👤 User: ${query}`);

    const response = await agent.chat(query);

    console.log(`\n🤖 Ana: ${response.message}`);
    console.log(`\n📊 Tools used: ${response.toolsUsed.join(', ') || 'none'}`);
    console.log('='.repeat(50));
  }
}

// Run if called directly
if (process.argv[1]?.includes('ana-agent')) {
  main().catch(console.error);
}
