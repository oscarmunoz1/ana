# Ana Architecture

## Overview

Ana is a RAG-based (Retrieval-Augmented Generation) chatbot system that connects Uruguayan SMEs with public support programs through WhatsApp. It supports multiple institutions: ANDE, INEFOP, and ANII.

## Core Components

### 1. Interface Layer (WhatsApp/Twilio)

```
WhatsApp User
      │
      ▼
Twilio WhatsApp API
      │
      ▼
n8n Webhook (/whatsapp-webhook)
```

**Capabilities:**
- Text message reception and response
- Voice message transcription (via Whisper)
- Media handling (PDF attachment support)
- Response delivery (text, media, generated PDFs)

### 2. Orchestration Layer (n8n)

```
┌────────────────────────────────────────────────────────┐
│                        n8n                              │
├────────────────────────────────────────────────────────┤
│  ┌──────────────────┐  ┌─────────────────────────────┐ │
│  │ WhatsApp Handler │  │ PDF Ingestion Workflow      │ │
│  │ (Main Entry)     │  │ (Scheduled/Manual)          │ │
│  └────────┬─────────┘  └─────────────────────────────┘ │
│           │                                             │
│           ▼                                             │
│  ┌──────────────────┐  ┌─────────────────────────────┐ │
│  │ RAG Match        │  │ Lead Export Workflow        │ │
│  │ Workflow         │  │ (Institution Handoff)       │ │
│  └──────────────────┘  └─────────────────────────────┘ │
│                                                         │
│  ┌──────────────────────────────────────────────────┐  │
│  │ PDF Generation Workflow (Comparisons)            │  │
│  └──────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────┘
```

**Workflows:**
- `whatsapp-handler`: Entry point for all incoming messages
- `rag-match`: Semantic search and program ranking
- `pdf-ingestion`: Extract structured data from program PDFs
- `pdf-generation`: Generate comparison documents
- `lead-export`: Export qualified leads to institutions

### 3. AI Layer (OpenAI)

```
┌─────────────────────────────────────────┐
│            OpenAI APIs                   │
├─────────────────────────────────────────┤
│  GPT-4o-mini     │  Response Generation │
│  (chat)          │  Intent Extraction   │
│                  │  Problem Identification│
├──────────────────┼──────────────────────┤
│  Whisper         │  Voice Message       │
│  (audio)         │  Transcription       │
├──────────────────┼──────────────────────┤
│  text-embedding  │  Query & Program     │
│  -3-small        │  Vectorization       │
└─────────────────────────────────────────┘
```

### 4. Data Layer

```
┌─────────────────────┐     ┌─────────────────────┐
│      Airtable       │     │      Pinecone       │
├─────────────────────┤     ├─────────────────────┤
│ Programs            │     │ Program Embeddings  │
│ • ANDE programs     │     │ + Metadata          │
│ • INEFOP programs   │     │   • institution     │
│ • ANII programs     │     │   • targetProblems  │
├─────────────────────┤     │   • targetBilling   │
│ Companies           │     │                     │
│ • Profile data      │     │                     │
│ • Billing range     │     │                     │
│ • Identified problems│     │                     │
├─────────────────────┤     │                     │
│ Matches             │     │                     │
│ Conversations       │     │                     │
│ Leads               │     │                     │
└─────────────────────┘     └─────────────────────┘
```

**Airtable (Structured Data):**
- `Programs`: Support program details from all institutions
- `Companies`: User company profiles with billing and problems
- `Matches`: Program-company pairing with scores
- `Conversations`: Chat history for fine-tuning
- `Leads`: Companies ready for institutional handoff (with consent tracking)

**Pinecone (Vector Search):**
- Program embeddings (1536 dimensions)
- Metadata for filtering (institution, problems, billing)
- Semantic similarity search

## 4-Step Process Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          ANA'S 4-STEP PROCESS                               │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  STEP 1: CHAT              STEP 2: PROFILE           STEP 3: MATCH         │
│  ┌───────────────┐        ┌───────────────┐        ┌───────────────┐       │
│  │ Initial       │   →    │ Company       │   →    │ Program       │       │
│  │ Contact       │        │ Data          │        │ Matching      │       │
│  └───────────────┘        └───────────────┘        └───────────────┘       │
│  • Greeting               • Business Name          • RAG Search            │
│  • Problem ID             • RUT                    • Problem Matching      │
│  • Intent Detection       • Industry               • Scoring & Ranking     │
│  • Voice/Text             • Employees              • Explanation           │
│                           • Location               • PDF Comparison        │
│                           • Billing Range                                   │
│                                                                             │
│                              STEP 4: CLOSURE                                │
│                           ┌───────────────┐                                 │
│                           │ Lead          │                                 │
│                           │ Handoff       │                                 │
│                           └───────────────┘                                 │
│                           • Consent Collection                              │
│                           • Data Anonymization                              │
│                           • Export to Institution                           │
│                           • Follow-up Scheduling                            │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Data Flows

### Flow: User Message Processing

```
1. User sends WhatsApp message
2. Twilio webhook → n8n
3. Parse message (type: text/voice/media)
4. If voice: Whisper transcription
5. Extract intent and entities (GPT)
6. Identify problems from conversation
7. If program search needed: RAG query
   a. Generate query embedding
   b. Search Pinecone (top-5 matches)
   c. Filter by billing eligibility
   d. Enrich with Airtable data
   e. GPT reranks and explains matches
8. Generate personalized response
9. Send via Twilio
10. Log in Conversations table
```

### Flow: PDF Ingestion

```
1. PDF placed in /data/ folder
2. Trigger (manual or scheduled)
3. Extract text with unpdf
4. GPT extracts structured fields (JSON mode)
5. Validate with Zod schema
6. Identify institution from content
7. Map problem categories
8. Upsert to Airtable (Programs)
9. Generate embedding
10. Upsert to Pinecone with metadata
```

### Flow: Lead Export

```
1. User requests contact with institution
2. Verify explicit consent
3. Anonymize RUT and phone (for logs)
4. Record lead in Airtable
5. Determine target institution(s)
6. Send notification email to institution
7. Update lead status
8. Confirm to user
```

## Data Models

### Programs (Airtable)

| Field | Type | Description |
|-------|------|-------------|
| Institution | Select | ANDE, INEFOP, or ANII |
| Programa | String | Program name |
| Objetivos | Text | Program objectives |
| Ventana Inicio | Date | Application window start |
| Ventana Fin | Date | Application window end |
| Condiciones | Array | Applicant requirements |
| Beneficios | Array | Benefits offered |
| Requisitos | Array | Required documentation |
| Forma Postularse | String | How to apply (URL/email/process) |
| Monto Maximo | String | Maximum support amount |
| Duracion | String | Program duration |
| Target Problems | Multi-select | Problems addressed |
| Target Billing | Multi-select | Eligible billing ranges |
| Contacto | String | Contact information |

### Companies (Airtable)

| Field | Type | Description |
|-------|------|-------------|
| RUT | String | Tax identification |
| Nombre | String | Company name |
| Razon Social | String | Legal registered name |
| Rubro | String | Industry sector |
| Departamento | String | Location/region |
| Empleados | Number | Employee count |
| Antiguedad | Number | Years in operation |
| Billing | Select | Annual revenue range |
| Identified Problems | Multi-select | Problems from chat |
| WhatsApp | String | Contact number |
| Certificado PyME | Boolean | Has SME certification |
| Recibe Asistencia ANDE | Boolean | Currently receiving ANDE assistance |
| Centro PyME | String | Nearest Centro PYME location |
| Profile Completeness | Number | 0-100% completion score |

### Leads (Airtable)

| Field | Type | Description |
|-------|------|-------------|
| CompanyId | String | Reference to company |
| Matched Programs | Array | Program IDs that matched |
| Match Scores | JSON | Program ID to score mapping |
| Target Institutions | Multi-select | Institutions to notify |
| Consent Given | Boolean | User explicitly consented |
| Consent Timestamp | DateTime | When consent was given |
| Consent Message | Text | Exact consent message (audit) |
| Centro PyME Asignado | String | Assigned Centro PYME |
| Status | Select | pending/sent/contacted/converted/rejected |
| Notification Sent | DateTime | When notification was sent |
| Institution Notes | Text | Notes from institution |
| Follow Up Date | Date | Scheduled follow-up |

### Vector Index (Pinecone)

| Field | Type | Description |
|-------|------|-------------|
| id | String | Airtable record ID |
| values | Float[1536] | Embedding vector |
| metadata.institution | String | ANDE/INEFOP/ANII |
| metadata.programa | String | Program name |
| metadata.objetivos | String | Objectives |
| metadata.beneficios | String[] | Benefits |
| metadata.targetProblems | String[] | Problem categories |
| metadata.targetBilling | String[] | Billing eligibility |

## New Components

### PDF Generation (`scripts/pdf-generation.ts`)

Generates comparison PDF reports for matched programs:
- Company profile summary
- Comparison table across programs
- Individual program cards with details
- Centro PYME assignment
- Customizable branding

### Centro PYME Location Service (`scripts/utils/centro-pyme.ts`)

Provides automatic Centro PYME assignment:
- All 19 department locations
- Coordinate-based nearest lookup
- Contact information for each center

### Conversation Context Manager (`scripts/utils/conversation-context.ts`)

Maintains multi-turn conversation context:
- Sliding window of recent messages (default: 10)
- Problem identification tracking
- Session state management (chat → ficha → match → cierre)
- Automatic summarization of older messages
- Token estimation for context management

### WhatsApp Interactive Messages (`scripts/utils/twilio-client.ts`)

Supports WhatsApp Business API features:
- Quick reply buttons (up to 3)
- List messages for program selection
- Confirmation buttons (yes/no)
- Action buttons (more info, contact, compare)

## Security Considerations

### Sensitive Data Handling

- **RUT**: Masked (XX****XX) in logs and internal storage
- **Phone**: Masked (+598****XXXX) in logs
- **Consent**: Mandatory before sharing data with institutions
- **Data Retention**: Conversations retained for fine-tuning only with consent

### Secrets Management

- API keys stored in `.env` (never committed)
- Docker secrets for production deployment
- Key rotation recommended every 90 days

### Communication Security

- HTTPS mandatory in production
- Webhook URL validated by Twilio signature
- Rate limiting on public endpoints

## Scalability

### Current (MVP)

- ~100 programs across 3 institutions
- ~1,000 users/month
- Railway free tier deployment

### Future Considerations

- Redis caching for frequent embeddings
- CDN for generated PDFs
- Multiple n8n instances with load balancing
- Database connection pooling

## Monitoring

### Key Metrics

- Response time < 3 seconds
- RAG success rate > 80%
- Lead conversion rate
- User satisfaction (feedback)

### Logging

- n8n execution logs
- Airtable Conversations table
- Twilio message logs
- Error tracking with context
