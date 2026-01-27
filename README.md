# Ana - AI Assistant for Uruguayan SMEs

Ana is a **fine-tuned AI chatbot** that helps Uruguayan small and medium enterprises (SMEs/PyMEs) discover and apply for public support programs from institutions like ANDE, INEFOP, and ANII.

## Key Features

- **Fine-Tuned Model**: Custom GPT-4o-mini trained for Uruguayan Spanish (91% authenticity)
- **Hybrid RAG + Fine-Tuning**: 2025 best-practice architecture
- **50% Token Savings**: Optimized for cost efficiency
- **96% Test Pass Rate**: Production-ready quality

## Problem Statement

1. **Lack of Knowledge**: SMEs are unaware of available support programs
2. **Difficulty Matching**: Hard to identify which programs fit their needs using institutional evaluation criteria
3. **Territorial Inequality**: Limited access to information for rural and interior businesses

## Solution

Ana provides 24/7 assistance via WhatsApp to:
- Intelligently diagnose company needs through conversational chat
- Build structured company profiles for accurate matching
- Recommend programs based on semantic matching with program requirements
- Generate comparison documents (PDF) for informed decision-making
- Connect qualified leads with supporting institutions

## 4-Step Process Flow

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        ANA'S ASSISTANCE FLOW                            │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│   1. CHAT              2. PROFILE           3. MATCH        4. CLOSURE  │
│   ┌─────────┐         ┌─────────┐         ┌─────────┐     ┌─────────┐  │
│   │ Initial │   →     │ Company │   →     │ Program │  →  │  Lead   │  │
│   │ Contact │         │  Data   │         │ Matching│     │ Handoff │  │
│   └─────────┘         └─────────┘         └─────────┘     └─────────┘  │
│                                                                         │
│   • Greeting          • Business Name      • RAG Search    • Consent   │
│   • Problem ID        • RUT (Tax ID)       • Scoring       • Contact   │
│   • Intent            • Industry           • Ranking       • Export    │
│   • Voice/Text        • Employees          • Explanation   • Follow-up │
│                       • Location                                        │
│                       • Billing*                                        │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

## Architecture

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   WhatsApp  │────▶│    n8n      │────▶│   OpenAI    │
│   (Twilio)  │     │  Workflows  │     │  GPT-4o-mini│
└─────────────┘     └─────────────┘     └─────────────┘
                           │
              ┌────────────┼────────────┐
              ▼            ▼            ▼
        ┌─────────┐  ┌─────────┐  ┌─────────┐
        │Airtable │  │Pinecone │  │ Scripts │
        │ (Data)  │  │(Vectors)│  │  (TS)   │
        └─────────┘  └─────────┘  └─────────┘
```

## Technology Stack

| Component | Technology |
|-----------|------------|
| Orchestration | n8n (self-hosted) |
| AI/LLM | **Fine-Tuned GPT-4o-mini** (`ft:gpt-4o-mini-2024-07-18:personal:ana-personality-v2:CzBSZhx7`) |
| Voice | OpenAI Whisper (Spanish) |
| Embeddings | text-embedding-3-small (1536 dim) |
| Database | Airtable |
| Vector Store | Pinecone |
| WhatsApp | Twilio API |
| Scripts | TypeScript (Node.js ESM) |
| Deployment | Railway / Docker |

## Supported Institutions

Ana's knowledge base includes programs from multiple Uruguayan institutions:

| Institution | Full Name | Program Focus |
|-------------|-----------|---------------|
| **ANDE** | Agencia Nacional de Desarrollo | SME development, entrepreneurship |
| **INEFOP** | Instituto Nacional de Empleo y Formación Profesional | Employment, professional training |
| **ANII** | Agencia Nacional de Investigación e Innovación | Innovation, R&D |

## Project Structure

```
ana/
├── scripts/                    # TypeScript scripts
│   ├── pdf-ingestion.ts        # PDF extraction
│   ├── pdf-generation.ts       # Comparison PDF generation
│   ├── vector-store.ts         # Pinecone management
│   ├── airtable-sync.ts        # Data synchronization
│   ├── fine-tune-generator.ts  # Fine-tuning dataset
│   └── utils/                  # API clients
│       ├── openai-client.ts
│       ├── airtable-client.ts
│       ├── pinecone-client.ts
│       ├── twilio-client.ts
│       ├── centro-pyme.ts      # Centro PYME location data
│       └── conversation-context.ts  # Multi-turn conversation
├── workflows/                  # n8n workflows (JSON)
│   ├── whatsapp-conversational.workflow.json  # Main entry point
│   ├── rag-match.workflow.json
│   ├── pdf-ingestion.workflow.json
│   ├── pdf-generation.workflow.json
│   ├── lead-export.workflow.json
│   └── archive/                # Deprecated workflows for reference
│       └── whatsapp-handler.workflow.json
├── configs/prompts/            # System prompts
│   ├── system-prompt.md
│   └── extraction-prompt.md
├── docs/                       # Documentation
│   ├── architecture.md
│   └── workflows.md
├── data/                       # Program PDFs
├── docker-compose.yml          # Local development
└── railway.toml                # Railway deployment
```

## Quick Start

### Prerequisites

- Node.js >= 20
- Docker & Docker Compose
- Accounts: OpenAI, Twilio, Airtable, Pinecone

### Installation

```bash
# 1. Clone repository
git clone <repo-url>
cd ana

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env
# Edit .env with your API keys

# 4. Start n8n locally
docker-compose up -d

# 5. Access n8n
open http://localhost:5678
# Default: admin / admin (change in .env)
```

### Ingest Program PDFs

```bash
# Process a program PDF (ANDE, INEFOP, or ANII)
npx tsx scripts/pdf-ingestion.ts data/Bases_RUNAEV_2025.pdf

# Sync with Pinecone
npx tsx scripts/vector-store.ts sync

# Check statistics
npx tsx scripts/vector-store.ts stats
```

### Search Programs

```bash
# Semantic search
npx tsx scripts/vector-store.ts search "program for food export"
```

## n8n Workflows

| Workflow | Description |
|----------|-------------|
| **whatsapp-conversational** | Main entry point with session state management |
| **rag-match** | Semantic program search and matching |
| **pdf-ingestion** | Automated PDF extraction |
| **pdf-generation** | Generates comparison PDFs |
| **lead-export** | Exports qualified leads to institutions |

To import workflows in n8n:
1. Go to n8n > Workflows > Import from File
2. Select JSON file from `/workflows/`

## Twilio Configuration

1. Create account at Twilio
2. Activate WhatsApp Sandbox or dedicated number
3. Configure webhook: `https://your-domain/webhook/whatsapp-conv`
4. Add credentials to `.env`

## Railway Deployment

```bash
# 1. Install Railway CLI
npm install -g @railway/cli

# 2. Login
railway login

# 3. Create project
railway init

# 4. Add PostgreSQL
railway add --plugin postgres

# 5. Configure environment variables in Railway dashboard

# 6. Deploy
railway up
```

## Fine-Tuned Model

Ana uses a custom fine-tuned model trained on Uruguayan Spanish conversations:

**Current Model:** `ft:gpt-4o-mini-2024-07-18:personal:ana-personality-v2:CzBSZhx7`

### Model Details
- **Base**: GPT-4o-mini
- **Training Examples**: 127 diverse conversations
- **Trained Tokens**: 68,976
- **Uruguayan Style Rate**: 91%
- **Token Savings**: 50% vs base model

### Retraining the Model

```bash
# 1. Generate new training dataset
npx tsx scripts/generate-rich-dataset.ts

# 2. Check the dataset
head -5 data/fine-tune-dataset.jsonl

# 3. Upload and train (via OpenAI API)
# See scripts/fine-tune-generator.ts for implementation

# 4. Test the new model
OPENAI_API_KEY=... npx tsx scripts/test-finetuned-model.ts

# 5. Run comprehensive tests
OPENAI_API_KEY=... npx tsx scripts/comprehensive-test.ts
```

### Key Files
- `scripts/generate-rich-dataset.ts` - Generates training examples
- `scripts/check-finetune-status.ts` - Monitor training progress
- `scripts/test-finetuned-model.ts` - Test model responses
- `scripts/comprehensive-test.ts` - Full production readiness test
- `data/fine-tune-dataset.jsonl` - Training data (127 examples)

## Security & Privacy

- **RUT (Tax ID)**: Masked before storing in logs (XX****XX)
- **Phone Numbers**: Masked in logs (+598****XXXX)
- **Secrets**: Never in code, only in `.env`
- **Consent**: Required before sending leads to institutions
- **Encryption**: HTTPS mandatory in production

## Company Profile Data

Ana collects the following company information for matching:

| Field | Description | Required |
|-------|-------------|----------|
| Business Name | Company name | Yes |
| Legal Name | Razón social (registered name) | No |
| RUT | Tax identification number | Yes |
| Industry | Business sector | Yes |
| Employees | Number of employees | Yes |
| Location | Department/Region | Yes |
| Years Active | Time in operation | Yes |
| Billing* | Annual revenue range | Optional |
| SME Certificate | Has PyME certification | No |
| ANDE Assistance | Currently receiving ANDE support | No |
| Centro PYME | Nearest Centro PYME assigned automatically | Auto |

*Billing information is used for certain program eligibility criteria.

## Generate Comparison PDFs

```bash
# Generate demo PDF
npx tsx scripts/pdf-generation.ts --demo

# Generate for specific company and programs
npx tsx scripts/pdf-generation.ts --company <id> --programs <id1,id2,id3>
```

## License

MIT

## Contributing

To contribute or report issues, open a PR or issue in this repository.
