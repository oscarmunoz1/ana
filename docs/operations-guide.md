# Ana Operations Guide

**Last Updated:** January 2026
**Architecture:** Gen 3 Agentic RAG with Tool Calling

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Component Responsibilities](#2-component-responsibilities)
3. [Fine-Tuning Operations](#3-fine-tuning-operations)
4. [RAG/Vector Store Operations](#4-ragvector-store-operations)
5. [Evaluation Pipeline](#5-evaluation-pipeline)
6. [Deployment Checklist](#6-deployment-checklist)
7. [Monitoring & Maintenance](#7-monitoring--maintenance)
8. [Troubleshooting](#8-troubleshooting)

---

## 1. Architecture Overview

### Gen 3 Agentic Architecture (2025 Best Practice)

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         ANA GEN 3 ARCHITECTURE                          │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  ┌─────────────┐    ┌─────────────────────────────────────────────┐   │
│  │   WhatsApp  │───▶│              ANA AGENT                       │   │
│  │   (Twilio)  │    │  ┌─────────────────────────────────────┐    │   │
│  └─────────────┘    │  │         Tool-Calling Loop            │    │   │
│                     │  │   observe → plan → act → reflect     │    │   │
│                     │  └─────────────────────────────────────┘    │   │
│                     │                    │                         │   │
│                     │         ┌──────────┴──────────┐             │   │
│                     │         ▼                     ▼             │   │
│                     │  ┌─────────────┐      ┌─────────────┐       │   │
│                     │  │   8 TOOLS   │      │ FINE-TUNED  │       │   │
│                     │  │             │      │   MODEL     │       │   │
│                     │  │ search      │      │             │       │   │
│                     │  │ details     │      │ Personality │       │   │
│                     │  │ eligibility │      │ ONLY        │       │   │
│                     │  │ compare     │      │ (no facts)  │       │   │
│                     │  │ centro_pyme │      │             │       │   │
│                     │  │ apply_steps │      └─────────────┘       │   │
│                     │  │ save_profile│                             │   │
│                     │  │ pdf_report  │                             │   │
│                     │  └──────┬──────┘                             │   │
│                     └─────────┼─────────────────────────────────────┘   │
│                               │                                         │
│              ┌────────────────┼────────────────┐                       │
│              ▼                ▼                ▼                       │
│       ┌───────────┐    ┌───────────┐    ┌───────────┐                 │
│       │  PINECONE │    │  AIRTABLE │    │  COHERE   │                 │
│       │  Semantic │    │  Keyword  │    │ Re-ranking│                 │
│       │  Search   │    │  Search   │    │ (optional)│                 │
│       └───────────┘    └───────────┘    └───────────┘                 │
│              │                │                │                       │
│              └────────────────┼────────────────┘                       │
│                               ▼                                         │
│                      ┌───────────────┐                                 │
│                      │ HYBRID SEARCH │                                 │
│                      │ + Re-ranking  │                                 │
│                      └───────────────┘                                 │
└─────────────────────────────────────────────────────────────────────────┘
```

### Key Principles

| Principle | Implementation |
|-----------|----------------|
| **Facts from RAG** | ALL program data comes from tools, NEVER from fine-tuning |
| **Personality from Fine-tuning** | Uruguayan Spanish, tone, conversation style |
| **Tool-calling for actions** | Agent decides which tools to use based on query |
| **Hybrid search** | Semantic (Pinecone) + Keyword (Airtable) + Re-ranking |
| **Anti-hallucination** | Strong system prompts + evaluation pipeline |

---

## 2. Component Responsibilities

### What Each Component Does

| Component | Responsibility | Update Frequency |
|-----------|----------------|------------------|
| **Fine-tuned Model** | Personality, tone, Uruguayan Spanish | Every 2-3 months |
| **Pinecone** | Semantic search for programs | When programs change |
| **Airtable** | Source of truth for all program data | Real-time |
| **Hybrid Search** | Combines semantic + keyword results | Code changes only |
| **Cohere Re-ranking** | Improves relevance (optional) | N/A (API) |
| **Evaluation Pipeline** | Measures system quality | After any change |

### Data Flow

```
User Query
    │
    ▼
┌─────────────────────────────────────────────────────────────┐
│ AGENT SYSTEM PROMPT (personality + anti-hallucination)      │
└─────────────────────────────────────────────────────────────┘
    │
    ▼
┌─────────────────────────────────────────────────────────────┐
│ TOOL SELECTION (OpenAI function calling)                    │
│   • search_programs → Hybrid Search                         │
│   • get_program_details → Pinecone + Airtable              │
│   • check_eligibility → Rules engine                        │
│   • etc.                                                    │
└─────────────────────────────────────────────────────────────┘
    │
    ▼
┌─────────────────────────────────────────────────────────────┐
│ RESPONSE GENERATION (uses ONLY tool results)                │
└─────────────────────────────────────────────────────────────┘
    │
    ▼
User Response
```

---

## 3. Fine-Tuning Operations

### When to Re-Fine-Tune

| Trigger | Action |
|---------|--------|
| Personality issues detected | Re-fine-tune with more examples |
| New Uruguayan expressions needed | Add to training data |
| Conversation flow improvements | Add multi-turn examples |
| Evaluation score < 90% on conversation tests | Update training data |
| Every 2-3 months | Refresh with new conversation patterns |

### When NOT to Re-Fine-Tune

| Scenario | Correct Action |
|----------|----------------|
| Program information is wrong | Update Airtable/Pinecone |
| New programs added | Ingest via PDF pipeline |
| Deadlines changed | Update Airtable |
| Requirements changed | Update Airtable |
| Any factual data | NEVER fine-tune, use RAG |

### Fine-Tuning Process

```bash
# 1. Generate personality-only training data
npx tsx scripts/fine-tune-generator-v2.ts --output=data/fine-tune-personality-v2.jsonl

# 2. Validate the dataset (should have NO factual program data)
# Check output for validation messages

# 3. Upload and start fine-tuning job
OPENAI_API_KEY="..." npx tsx -e "
const OpenAI = require('openai').default;
const fs = require('fs');
const openai = new OpenAI();

async function fineTune() {
  const file = await openai.files.create({
    file: fs.createReadStream('data/fine-tune-personality-v2.jsonl'),
    purpose: 'fine-tune'
  });

  const job = await openai.fineTuning.jobs.create({
    training_file: file.id,
    model: 'gpt-4o-mini-2024-07-18',
    suffix: 'ana-personality-v2'
  });

  console.log('Job started:', job.id);
}
fineTune();
"

# 4. Monitor job status
OPENAI_API_KEY="..." npx tsx scripts/check-finetune-status.ts

# 5. Update model in ana-agent.ts when complete
# const MODEL = 'ft:gpt-4o-mini-2024-07-18:personal:ana-personality-v2:XXXXX';

# 6. Run evaluation to verify
npx tsx scripts/evaluation/eval-pipeline.ts
```

### Training Data Best Practices

```jsonl
// GOOD - Personality only
{"messages":[{"role":"system","content":"Sos Ana..."},{"role":"user","content":"Hola"},{"role":"assistant","content":"¡Hola! Soy Ana, tu asistente para PyMEs 🇺🇾 ¿En qué te ayudo?"}]}

// BAD - Contains factual data (should be in RAG)
{"messages":[{"role":"system","content":"Sos Ana..."},{"role":"user","content":"Cuánto da Semilla?"},{"role":"assistant","content":"Semilla da hasta $50,000..."}]}
```

### Model Versioning

| Model | Purpose | Status |
|-------|---------|--------|
| `ft:...:ana-uruguay:Cz3DDdwh` | v1 - Mixed facts+personality | DEPRECATED |
| `ft:...:ana-personality-v2:XXXXX` | v2 - Personality only | CURRENT |

---

## 4. RAG/Vector Store Operations

### When to Update Pinecone

| Trigger | Action |
|---------|--------|
| New program PDF received | Run PDF ingestion |
| Program details changed | Re-ingest the program |
| Program discontinued | Delete from Pinecone + Airtable |
| New fields added to schema | Re-ingest all programs |

### PDF Ingestion Process

#### Step 1: Place PDF in data/ folder

```bash
cp /path/to/new-program.pdf data/
```

#### Step 2: Set environment variables

Create a `.env` file or export variables:

```bash
export AIRTABLE_API_KEY="REDACTED_AIRTABLE_PAT"
export AIRTABLE_BASE_ID="appzH0U7PdLfJBmKr"
export PINECONE_API_KEY="pcsk_2eJdgb_4VhanEv13iYh6oqZAvAMRheuo2ZUgJSpS4Afvi6zQNNhhk9DRXcPsBsZfPo526L"
export PINECONE_INDEX_NAME="ana-programs"
export PINECONE_HOST="ana-programs-95qku1x.svc.aped-4627-b74a.pinecone.io"
export OPENAI_API_KEY="sk-proj-..."
```

#### Step 3: Run dry-run to preview extraction

```bash
npx tsx scripts/pdf-ingestion.ts "data/your-program.pdf" --dry-run
```

This will:
- Extract text from PDF (using `pdftotext` fallback if needed)
- Use OpenAI to extract structured data
- Print the extracted JSON without saving to databases

**Review the output carefully** - check that all important fields are captured.

#### Step 4: Run actual ingestion

```bash
npx tsx scripts/pdf-ingestion.ts "data/your-program.pdf"
```

Expected output:
```
🚀 Processing 1 PDF(s)...
📄 Reading PDF: data/your-program.pdf
📝 Extracted 13664 characters (pdftotext)
🤖 Extracting structured data with OpenAI...
✅ Extracted ficha: PROGRAM NAME (INSTITUTION)
📊 Upserting to Airtable...
✅ Airtable upsert complete
🔍 Upserting to Pinecone...
✅ Pinecone upsert complete
✅ Done!
```

#### Step 5: Verify data in Pinecone

```bash
npx tsx scripts/vector-store.ts search "program name keywords"
```

#### Step 6: Verify data in Airtable

```bash
npx tsx scripts/airtable-sync.ts list
```

Or open Airtable directly: https://airtable.com/appzH0U7PdLfJBmKr

#### One-liner (all-in-one command)

```bash
AIRTABLE_API_KEY="REDACTED_AIRTABLE_PAT" \
AIRTABLE_BASE_ID="appzH0U7PdLfJBmKr" \
PINECONE_API_KEY="pcsk_2eJdgb_4VhanEv13iYh6oqZAvAMRheuo2ZUgJSpS4Afvi6zQNNhhk9DRXcPsBsZfPo526L" \
PINECONE_INDEX_NAME="ana-programs" \
PINECONE_HOST="ana-programs-95qku1x.svc.aped-4627-b74a.pinecone.io" \
OPENAI_API_KEY="sk-proj-..." \
npx tsx scripts/pdf-ingestion.ts "data/your-program.pdf"
```

#### Batch ingestion (multiple PDFs)

```bash
npx tsx scripts/pdf-ingestion.ts "data/program1.pdf" "data/program2.pdf" "data/program3.pdf"
```

#### Troubleshooting

| Issue | Solution |
|-------|----------|
| `unpdf extracted only X chars` | Normal - falls back to `pdftotext` automatically |
| `Unknown field name: "X"` | Field missing in Airtable schema - add it manually |
| `PINECONE_API_KEY is required` | Environment variable not set |
| Low extraction quality | Check extraction prompt in `scripts/pdf-ingestion.ts` |

### Airtable → Pinecone Sync

```bash
# Sync all Airtable programs to Pinecone
AIRTABLE_API_KEY="..." PINECONE_API_KEY="..." OPENAI_API_KEY="..." \
npx tsx scripts/airtable-sync.ts sync

# List current programs
npx tsx scripts/airtable-sync.ts list
```

### Vector Store Health Check

```bash
# Check Pinecone stats
PINECONE_API_KEY="..." npx tsx -e "
fetch('https://ana-programs-95qku1x.svc.aped-4627-b74a.pinecone.io/describe_index_stats', {
  method: 'POST',
  headers: { 'Api-Key': process.env.PINECONE_API_KEY, 'Content-Type': 'application/json' },
  body: '{}'
}).then(r => r.json()).then(console.log);
"
```

---

## 5. Evaluation Pipeline

### When to Run Evaluation

| Trigger | Required |
|---------|----------|
| After any code change | Yes |
| After fine-tuning | Yes |
| After Pinecone update | Yes |
| Weekly health check | Recommended |
| Before production deploy | Mandatory |

### Running Evaluation

```bash
# Full evaluation
AIRTABLE_API_KEY="..." PINECONE_API_KEY="..." OPENAI_API_KEY="..." \
npx tsx scripts/evaluation/eval-pipeline.ts

# Results saved to: data/eval/eval-{timestamp}.json
```

### Evaluation Metrics

| Metric | Target | Action if Below |
|--------|--------|-----------------|
| **Overall Score** | > 90% | Investigate failing tests |
| **Retrieval** | > 95% | Check Pinecone data |
| **Factual** | > 95% | Check tool executor |
| **Conversation** | > 80% | Re-fine-tune personality |
| **Eligibility** | > 75% | Check eligibility rules |

### Test Categories

```typescript
// Retrieval: Can we find the right programs?
{ query: 'Programas para PyMEs', expectedPrograms: ['Semilla', 'RUNAEV'] }

// Factual: Is the information correct?
{ query: 'Contrapartida de Semilla?', expectedInfo: ['20%'] }

// Conversation: Is the personality right?
{ query: 'Hola', expectedInfo: ['Ana', 'ayud'] }

// Eligibility: Can we assess fit?
{ query: 'Tengo 10 empleados, califico?', expectedInfo: ['programa', 'requisitos'] }
```

---

## 6. Deployment Checklist

### Pre-Deployment

- [ ] Run full evaluation pipeline (> 90% score)
- [ ] Verify Pinecone has all current programs
- [ ] Check fine-tuned model is correct version
- [ ] Test tool server endpoints
- [ ] Verify Airtable connection
- [ ] Check API keys are set correctly

### Environment Variables

```bash
# Required
OPENAI_API_KEY=sk-...
AIRTABLE_API_KEY=pat...
AIRTABLE_BASE_ID=app...
PINECONE_API_KEY=pcsk_...
PINECONE_HOST=ana-programs-....pinecone.io

# Optional (for enhanced features)
COHERE_API_KEY=...          # Re-ranking
ANA_MODEL=ft:gpt-4o-mini... # Override default model
```

### Production Deploy

```bash
# 1. Build and test locally
npm run build
npm test

# 2. Deploy n8n workflows
# Import workflows from /workflows/*.json

# 3. Start tool server (if using n8n agent)
npx tsx scripts/servers/tool-server.ts

# 4. Verify health endpoints
curl http://localhost:3001/health
curl http://localhost:5678/healthz  # n8n

# 5. Test end-to-end
curl -X POST http://localhost:3001/tools/search \
  -H "Content-Type: application/json" \
  -d '{"query":"financiamiento"}'
```

---

## 7. Monitoring & Maintenance

### Daily Checks

- [ ] n8n workflow executions (no errors)
- [ ] Response latency < 5s
- [ ] No API rate limit errors

### Weekly Checks

- [ ] Run evaluation pipeline
- [ ] Review conversation logs for issues
- [ ] Check Airtable for data accuracy
- [ ] Verify Pinecone vector count

### Monthly Checks

- [ ] Review fine-tuning effectiveness
- [ ] Check for new program PDFs to ingest
- [ ] Update evaluation test cases if needed
- [ ] Review and rotate API keys

### Key Metrics to Monitor

| Metric | Target | Alert Threshold |
|--------|--------|-----------------|
| Response time | < 3s | > 5s |
| Error rate | < 1% | > 5% |
| Evaluation score | > 90% | < 85% |
| Pinecone latency | < 500ms | > 1s |
| Tool call success | > 99% | < 95% |

---

## 8. Troubleshooting

### Common Issues

#### "Model is hallucinating program data"

**Cause:** Model generating facts not from tools
**Solution:**
1. Strengthen anti-hallucination prompt
2. Verify tool is being called (check logs)
3. Re-run evaluation to identify specific cases

#### "Retrieval not finding programs"

**Cause:** Program not in Pinecone or poor embedding
**Solution:**
1. Check Pinecone: `npx tsx scripts/vector-store.ts search "program name"`
2. Re-ingest if missing: `npx tsx scripts/pdf-ingestion.ts`
3. Check Airtable source data

#### "Personality not Uruguayan enough"

**Cause:** Fine-tuning needs more examples
**Solution:**
1. Add more personality examples to training data
2. Re-run fine-tuning job
3. Update model ID in agent

#### "Tool server not responding"

**Cause:** Server not running or wrong port
**Solution:**
1. Check if running: `lsof -i:3001`
2. Restart: `npx tsx scripts/servers/tool-server.ts`
3. Check logs for errors

### Debug Commands

```bash
# Test agent directly
npx tsx scripts/agents/ana-agent.ts

# Test hybrid search
npx tsx scripts/utils/hybrid-search.ts "query here"

# Check Pinecone data
npx tsx scripts/vector-store.ts search "program name"

# Check Airtable programs
npx tsx scripts/airtable-sync.ts list

# Run single evaluation test
# (modify eval-pipeline.ts to run specific test)
```

---

## Quick Reference

### Commands Cheat Sheet

```bash
# Fine-tuning
npx tsx scripts/fine-tune-generator-v2.ts    # Generate training data
npx tsx scripts/check-finetune-status.ts     # Check job status

# RAG
npx tsx scripts/pdf-ingestion.ts "file.pdf"  # Ingest PDF
npx tsx scripts/airtable-sync.ts list        # List programs
npx tsx scripts/vector-store.ts search "x"   # Search vectors

# Testing
npx tsx scripts/agents/ana-agent.ts          # Test agent
npx tsx scripts/evaluation/eval-pipeline.ts  # Full evaluation

# Servers
npx tsx scripts/servers/tool-server.ts       # Start tool server
```

### File Locations

| File | Purpose |
|------|---------|
| `scripts/agents/ana-agent.ts` | Main agent with system prompt |
| `scripts/agents/tools.ts` | Tool definitions |
| `scripts/agents/tool-executor.ts` | Tool implementations |
| `scripts/utils/hybrid-search.ts` | Hybrid search logic |
| `scripts/evaluation/eval-pipeline.ts` | Evaluation tests |
| `scripts/fine-tune-generator-v2.ts` | Training data generator |
| `data/fine-tune-personality-v2.jsonl` | Training data file |

---

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 2.0 | Jan 2026 | Gen 3 Agentic architecture, personality-only fine-tuning |
| 1.0 | Dec 2025 | Initial hybrid RAG + fine-tuning |
