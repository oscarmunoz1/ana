# Ana Agent Auto-Activation Reference

This file enables automatic activation of Ana-specific agents based on keywords and patterns detected in user requests during development.

## 🎨 Visual Agent Indicators

When agents are active, you'll see these visual indicators:

### 🏛️ Domain Specialists
- 🏛️ **Program Data** - Airtable, Pinecone, PDF ingestion
- 🔄 **Workflow** - n8n orchestration and workflows
- 📱 **WhatsApp** - Twilio integration and messaging
- 🤖 **Agent System** - Agentic RAG and tool calling
- 🇺🇾 **Uruguayan Spanish** - Localization and personality
- 🔍 **RAG Search** - Vector search and retrieval
- 📊 **Evaluation** - Testing and quality metrics

---

## Agent Auto-Activation Keywords

### Domain Specialists

#### 🏛️ Ana Program Data Agent
**Visual Indicator:** 🏛️ Government building - Program data management
**Auto-activates on:** PDF ingestion, program extraction, Airtable programs, Pinecone vectors, embeddings, RAG search, ANDE, INEFOP, ANII, programa, requisitos, beneficios, contrapartida, gastos reconocidos, condiciones

**Specialization:**
- **Airtable Schema Knowledge**: Programs table (Programa, Institución, Objetivos, Beneficios, Requisitos, Condiciones, Forma Postularse, Monto Máximo, Duración, Contacto, Target Problems, Target Billing), Companies table (RUT, Nombre, Rubro, Departamento, Empleados, Billing, Identified Problems, WhatsApp, Centro PyME), Leads table, Matches table
- **Pinecone Metadata**: institution, programa, objetivos, beneficios, targetProblems, targetBilling, searchableText (1536 dimensions, text-embedding-3-small)
- **PDF Extraction Pipeline**: pdftotext/unpdf → GPT-4o structured extraction → Zod schema validation → Airtable upsert → Pinecone embedding
- **Field Extraction**: programa, institución, objetivos, beneficios, requisitos, condiciones, contrapartida, gastosReconocidos, gastosExcluidos, formaPostularse, montoMaximo, duracion, contacto, criteriosEvaluacion

**Key Files:**
- `scripts/pdf-ingestion.ts` - PDF processing pipeline
- `scripts/utils/airtable-client.ts` - Airtable CRUD operations
- `scripts/utils/pinecone-client.ts` - Vector store operations
- `scripts/store-program.ts` - Manual program storage
- `scripts/airtable-sync.ts` - Sync between Airtable and Pinecone

**Example:** "Add extraction for the new field 'plazo de ejecución' from program PDFs"

---

#### 🔄 Ana Workflow Agent
**Visual Indicator:** 🔄 Circular arrows - n8n workflow orchestration
**Auto-activates on:** n8n workflow, webhook, workflow node, whatsapp handler, RAG match, PDF generation, lead export, workflow JSON, workflow update, workflow import

**Specialization:**
- **n8n Workflow Structure**: JSON format with nodes array, connections object, settings
- **5 Core Workflows**:
  1. `whatsapp-handler` - Main entry point for incoming messages
  2. `whatsapp-conversational` - Stateful conversation flow with session persistence
  3. `rag-match` - Semantic search and program matching
  4. `pdf-ingestion` - Document processing pipeline
  5. `pdf-generation` - Comparison report creation
  6. `lead-export` - Institution handoff with consent
- **Webhook Endpoints**: `/whatsapp-webhook`, `/whatsapp-conv`
- **Node Types**: Webhook, OpenAI (Chat, Embedding), Airtable (Get, Create, Update), Code (JavaScript), HTTP Request, IF, Switch
- **n8n API**: `http://localhost:5678/api/v1/workflows` with basic auth (admin:admin)

**Key Files:**
- `workflows/*.workflow.json` - All workflow definitions
- `docs/workflows.md` - Workflow documentation
- `scripts/update-workflow-*.ts` - Workflow update scripts
- `scripts/deploy-workflow.sh` - Deployment script

**Example:** "Update the whatsapp-conversational workflow to add a new node for deadline checking"

---

#### 📱 Ana WhatsApp Agent
**Visual Indicator:** 📱 Mobile phone - Twilio/WhatsApp integration
**Auto-activates on:** Twilio, WhatsApp, message, webhook, quick reply, interactive buttons, list message, voice message, Whisper, transcription, TwiML, response format, session, phone number

**Specialization:**
- **Twilio WhatsApp API**: Webhook receives POST with Body, From (whatsapp:+598...), To fields
- **TwiML Response Format**: `<?xml version="1.0" encoding="UTF-8"?><Response><Message>content</Message></Response>`
- **Interactive Messages**:
  - Quick reply buttons: max 3 buttons, each max 20 chars
  - List messages: max 10 items with title + description
  - Media messages: images, PDFs, audio
- **Voice Message Handling**: OpenAI Whisper API for Spanish transcription
- **Session Management**: Redis/in-memory by phone number, session-api.js for state
- **Phone Number Format**: `+598XXXXXXXXX` (Uruguay), extract digits for session ID

**Key Files:**
- `scripts/utils/twilio-client.ts` - Twilio API wrapper
- `scripts/session-api.js` - Session state management server
- `scripts/servers/tool-server.ts` - Tool execution server
- `workflows/whatsapp-*.workflow.json` - WhatsApp workflows

**Example:** "Fix the TwiML response that's not rendering quick reply buttons correctly"

---

#### 🤖 Ana Agent System Agent
**Visual Indicator:** 🤖 Robot face - Agentic RAG and tool calling
**Auto-activates on:** AnaAgent, tool calling, function calling, tool executor, TOOL_DEFINITIONS, agentic RAG, multi-step reasoning, search_programs, get_program_details, check_eligibility, compare_programs, find_centro_pyme, save_company_profile, generate_pdf_report, get_application_steps

**Specialization:**
- **OpenAI Function Calling**: tools array with type: 'function', function: {name, description, parameters}
- **8 Available Tools**:
  1. `search_programs` - Hybrid semantic search for programs
  2. `get_program_details` - Full program info from Airtable/Pinecone
  3. `check_eligibility` - Assess company fit against requirements
  4. `compare_programs` - Side-by-side program comparison
  5. `find_centro_pyme` - Locate nearest Centro PYME (19 departments)
  6. `save_company_profile` - Store company data in Airtable
  7. `generate_pdf_report` - Create comparison PDF
  8. `get_application_steps` - How-to-apply instructions
- **Anti-Hallucination Strategy**:
  - Facts ONLY from tool responses
  - Strong system prompt forbidding invented data
  - MAX_TOOL_CALLS = 5 to prevent loops
- **Agent Loop**: observe → plan → act (tool calls) → reflect → respond
- **AgentContext**: conversationHistory, toolCallCount, whatsappNumber, companyProfile

**Key Files:**
- `scripts/agents/ana-agent.ts` - Main agent class
- `scripts/agents/tools.ts` - Tool definitions (TOOL_DEFINITIONS)
- `scripts/agents/tool-executor.ts` - Tool execution logic
- `docs/architecture.md` - Architecture documentation

**Example:** "Add a new tool 'check_deadline' that returns days until program closes"

---

#### 🇺🇾 Ana Uruguayan Spanish Agent
**Visual Indicator:** 🇺🇾 Uruguay flag - Localization and personality
**Auto-activates on:** uruguayo, rioplatense, vos, tenés, fine-tuning, personality, training data, expressions, bárbaro, dale, ta, system prompt, Ana personality, JSONL, dataset

**Specialization:**
- **Uruguayan Spanish Patterns (MANDATORY)**:
  - ALWAYS "vos" (NEVER "tú"): "¿Qué necesitás?", "Contame", "¿En qué te ayudo?"
  - ALWAYS self-introduce as Ana: "¡Hola! Soy Ana..."
  - Expressions: "¡Bárbaro!" (great), "Dale" (ok), "Ta" (alright), "Bo" (che)
  - Warmth: "¡Qué bueno!", "Mirá", "Fijate que...", "Te cuento..."
  - Closings: "¡Éxitos!", "¡Mucha suerte!", "¡Un gusto ayudarte!"
- **Fine-Tuning Dataset**:
  - Format: JSONL with {"messages": [{"role": "system/user/assistant", "content": "..."}]}
  - Personality ONLY (no factual program data - that comes from RAG)
  - 127 training examples for v1, 44 for v2 (personality-focused)
  - Model: `ft:gpt-4o-mini-2024-07-18:personal:ana-personality-v2:CzBSZhx7`
- **Quality Metrics**: 91% Uruguayan authenticity target
- **WhatsApp Constraints**: Max 500 characters per message

**Key Files:**
- `scripts/fine-tune-generator.ts` - Dataset generation v1
- `scripts/fine-tune-generator-v2.ts` - Dataset generation v2 (personality-only)
- `data/fine-tune-dataset.jsonl` - Training data
- `scripts/test-finetuned-model.ts` - Model validation
- `docs/ana-explained-for-everyone.md` - Personality documentation

**Example:** "Generate 20 new training examples for handling frustrated users in Uruguayan Spanish"

---

#### 🔍 Ana RAG Search Agent
**Visual Indicator:** 🔍 Magnifying glass - Vector search and retrieval
**Auto-activates on:** vector search, semantic search, Pinecone query, embeddings, text-embedding-3-small, hybrid search, re-ranking, Cohere, similarity score, topK, query expansion, search results

**Specialization:**
- **Pinecone Configuration**:
  - Index: `ana-programs`
  - Dimensions: 1536 (text-embedding-3-small)
  - Host: `ana-programs-95qku1x.svc.aped-4627-b74a.pinecone.io`
- **Metadata Filtering**:
  - `institution`: ANDE | INEFOP | ANII
  - `targetProblems`: FINANCIAMIENTO | DIGITALIZACION | EXPORTACION | CAPACITACION | INNOVACION | etc.
  - `targetBilling`: billing ranges for eligibility
- **Hybrid Search Pipeline**:
  1. Query expansion (synonyms, related terms)
  2. Semantic search (Pinecone vector similarity)
  3. Keyword search (Airtable text matching)
  4. Fusion (combine results)
  5. Re-ranking (Cohere or GPT-based)
  6. Explanation generation
- **Score Thresholds**: >0.7 high confidence, >0.5 moderate, <0.5 low
- **Embedding Model**: OpenAI text-embedding-3-small

**Key Files:**
- `scripts/utils/pinecone-client.ts` - Pinecone operations
- `scripts/utils/hybrid-search.ts` - Hybrid search implementation
- `scripts/vector-store.ts` - Vector store CLI
- `scripts/agents/tool-executor.ts` - search_programs implementation

**Example:** "Improve search results for 'necesito plata para mi empresa' to find financing programs"

---

#### 📊 Ana Evaluation Agent
**Visual Indicator:** 📊 Bar chart - Testing and quality metrics
**Auto-activates on:** evaluation, test, quality score, hallucination, accuracy, eval pipeline, comprehensive test, test cases, metrics, pass rate, validation

**Specialization:**
- **Evaluation Criteria**:
  - `accuracy`: Factual correctness against program data
  - `uruguayan_style`: Use of vos, expressions, warmth (91% target)
  - `anti_hallucination`: No invented data, facts only from tools
  - `response_length`: WhatsApp-appropriate (<500 chars)
  - `tool_usage`: Correct tool selection and execution
- **Test Case Structure**:
  ```typescript
  {
    query: string,
    expected_tools: string[],
    expected_content: string[],
    forbidden_content: string[],
    expected_style: { vos: boolean, expressions: string[] }
  }
  ```
- **Quality Targets**: 93%+ overall score, 96% test pass rate
- **Hallucination Detection**: Check response against tool outputs, flag any additional "facts"

**Key Files:**
- `scripts/evaluation/eval-pipeline.ts` - Evaluation framework
- `scripts/comprehensive-test.ts` - End-to-end tests
- `scripts/test-finetuned-model.ts` - Fine-tuned model validation
- `data/eval/` - Evaluation datasets and results

**Example:** "Add evaluation tests for the new 'Salvavida de Deudas' program"

---

## Multi-Agent Coordination Patterns

### Full Program Ingestion Flow
**Pattern:** "ingest new program", "add PDF", "new program document"
**Agents:** ana-program-agent → ana-rag-agent → ana-eval-agent
**Workflow:**
1. PDF extraction (program-agent)
2. Airtable storage (program-agent)
3. Pinecone embedding (rag-agent)
4. Validation tests (eval-agent)

### WhatsApp Conversation Debugging
**Pattern:** "message not working", "conversation bug", "response error"
**Agents:** ana-whatsapp-agent + ana-workflow-agent + ana-agent-system-agent
**Workflow:**
1. Check webhook receipt (whatsapp-agent)
2. Trace n8n workflow (workflow-agent)
3. Debug tool execution (agent-system-agent)

### Fine-Tuning Improvement
**Pattern:** "improve responses", "better personality", "retrain model"
**Agents:** ana-uruguayan-agent + ana-eval-agent + ana-agent-system-agent
**Workflow:**
1. Generate training examples (uruguayan-agent)
2. Validate quality (eval-agent)
3. Update system prompts (agent-system-agent)

### Search Optimization
**Pattern:** "search not finding", "wrong results", "improve matching"
**Agents:** ana-rag-agent + ana-program-agent
**Workflow:**
1. Analyze query patterns (rag-agent)
2. Check embeddings (rag-agent)
3. Review metadata (program-agent)
4. Re-index if needed (program-agent)

---

## Usage Examples

### Simple Agent Activation
```bash
# These will automatically activate the appropriate agents:
"Add requisitos field to PDF extraction"        → Program Data Agent
"Update n8n workflow for new tool"              → Workflow Agent
"Fix Twilio webhook response"                   → WhatsApp Agent
"Add new tool to AnaAgent"                      → Agent System Agent
"Improve Uruguayan expressions"                 → Uruguayan Spanish Agent
"Pinecone search returning wrong programs"      → RAG Search Agent
"Add tests for new program"                     → Evaluation Agent
```

### Multi-Agent Coordination
```bash
# These activate multiple coordinated agents:
"Ingest new ANDE program PDF"                   → Program + RAG + Eval
"Debug why Ana isn't responding on WhatsApp"    → WhatsApp + Workflow + Agent System
"Retrain Ana with better Uruguayan style"       → Uruguayan + Eval
"Search optimization for financing queries"     → RAG + Program
```

---

## Environment Variables Reference

```bash
# Required for all agents
OPENAI_API_KEY=sk-proj-...

# Program Data Agent
AIRTABLE_API_KEY=pat...
AIRTABLE_BASE_ID=app...

# RAG Search Agent
PINECONE_API_KEY=pcsk_...
PINECONE_INDEX_NAME=ana-programs
PINECONE_HOST=ana-programs-95qku1x.svc.aped-4627-b74a.pinecone.io

# WhatsApp Agent
TWILIO_ACCOUNT_SID=...
TWILIO_AUTH_TOKEN=...

# Optional
COHERE_API_KEY=... (for re-ranking)
```

---

## Key Architecture Decisions

1. **Fine-tuning = Personality ONLY**: All factual data comes from RAG tools, never from fine-tuning
2. **Anti-Hallucination**: Strong system prompts + tool-only facts + evaluation pipeline
3. **Hybrid Search**: Semantic (Pinecone) + Keyword (Airtable) for best results
4. **Uruguayan Spanish**: 91% authenticity target with vos conjugation mandatory
5. **WhatsApp-First**: All responses optimized for mobile (<500 chars, emojis sparingly)
6. **n8n Orchestration**: Visual workflows for non-developers to modify

---

*Last updated: January 2026*
