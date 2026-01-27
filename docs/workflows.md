# n8n Workflows Documentation

## Overview

Ana uses 5 n8n workflows to handle different aspects of the system. The primary entry point is the **WhatsApp Conversational** workflow which uses a **fine-tuned model** (`ft:gpt-4o-mini-2024-07-18:personal:ana-personality-v2:CzBSZhx7`) for consistent Uruguayan Spanish responses.

| Workflow | Trigger | Description |
|----------|---------|-------------|
| **WhatsApp Conversational** | Webhook | Main entry point - handles incoming messages with session state |
| RAG Match | Internal | Semantic search and matching |
| PDF Ingestion | Schedule/Manual | Extracts data from PDFs |
| PDF Generation | Internal | Creates comparison documents |
| Lead Export | Internal | Sends leads to institutions |

## 1. WhatsApp Conversational (Primary Workflow)

**File:** `workflows/whatsapp-conversational.workflow.json`

### Trigger
- Webhook POST `/webhook/whatsapp-conv`
- Receives: Twilio data (MessageSid, From, Body, Media*)

### Key Features
- **Session Persistence**: PostgreSQL-backed session management via Session API
- **8-Phase Conversation Flow**: Structured progression from greeting to recommendation
- **Entity Extraction**: Intelligent parsing of company information
- **Fine-Tuned Personality**: Uruguayan Spanish with authentic expressions

### Flow

```
Twilio Webhook
      │
      ▼
Extract Phone ID ──── Parse +59899XXXXXX from From field
      │
      ▼
Load Session ──── PostgreSQL via Session API (http://session-api:3001)
      │
      ▼
Parse & Extract ──── GPT extracts entities and intent
      │                 • nombre, rubro, departamento, empleados
      │                 • intent classification
      │                 • needs detection (FINANCIAMIENTO, CAPACITACION, etc.)
      │
      ▼
Compute Phase ──── Determine conversation phase (1-8)
      │
      ▼
Needs RAG? ──Yes──▶ Call RAG Match ──▶ Merge Responses
      │
     No
      │
      ▼
Build Prompt ──── Combine session context + extraction + phase
      │
      ▼
Fine-Tuned GPT ──── Generate personalized response
      │
      ▼
Save Session ──── Persist state to PostgreSQL
      │
      ▼
PDF Request? ──Yes──▶ Trigger PDF Generation
      │
     No
      │
      ▼
Lead Export? ──Yes──▶ Trigger Lead Export
      │
     No
      │
      ▼
Respond ──── Format TwiML response to Twilio
```

### Conversation Phases

| Phase | Name | Description | Triggers Next |
|-------|------|-------------|---------------|
| 1 | greeting | Initial contact, warm welcome | User provides any info |
| 2 | basic_info | Collecting company name, industry | Have nombre + rubro |
| 3 | profile_collection | Gathering location, employees | Have departamento + empleados |
| 4 | exploration | Understanding needs | User mentions problem |
| 5 | matching | Running RAG search | Match found |
| 6 | recommendation | Presenting programs | User interested |
| 7 | program_search | Deep dive on specific program | User confirms |
| 8 | loop_recovery | Handling edge cases | - |

### Session State Schema

```json
{
  "conversationHistory": [
    { "role": "user", "content": "Hola!" },
    { "role": "assistant", "content": "Hola! Soy Ana..." }
  ],
  "entities": {
    "nombre": "Alimentos del Sur",
    "rubro": "alimentos",
    "departamento": "Montevideo",
    "empleados": 15,
    "facturacionAnual": "200k_500k",
    "antiguedad": 5,
    "email": null,
    "needs": ["FINANCIAMIENTO", "EXPORTACION"]
  },
  "phase": "matching",
  "lastRAGResult": { ... },
  "expectedOffer": "requisitos"
}
```

### Input Variables (Webhook)

```json
{
  "MessageSid": "SMxxxx",
  "From": "whatsapp:+59899123456",
  "Body": "Hola, necesito ayuda",
  "NumMedia": "0",
  "ProfileName": "Juan"
}
```

### Output (TwiML)

```xml
<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Message>¡Hola! Soy Ana, tu asistente de programas para PyMEs...</Message>
</Response>
```

---

## 2. RAG Match

**File:** `workflows/rag-match.workflow.json`

### Trigger
- Called by WhatsApp Conversational
- Execute Workflow node (ID: `zz2DVf8uEE6UeDGp`)

### Flow

```
Workflow Trigger
      │
      ▼
Prepare Query ──── Enrich with company context and problems
      │
      ▼
Create Embedding ──── OpenAI text-embedding-3-small
      │
      ▼
Query Pinecone ──── Search top-5 similar, filter by billing
      │
      ▼
Fetch Airtable ──── Get complete program data
      │
      ▼
Merge Data ──── Combine scores + details
      │
      ▼
Filter by Institution ──── Apply institution preferences if any
      │
      ▼
Rerank & Explain ──── GPT reorders and explains matches
      │
      ▼
Format Output
```

### Input Variables

```json
{
  "query": "programa para exportar alimentos",
  "entities": {
    "rubro": "alimentos",
    "departamento": "Montevideo"
  },
  "identifiedProblems": ["export", "certification"],
  "billingRange": "200k_500k",
  "preferredInstitutions": ["ANDE", "ANII"],
  "topK": 5
}
```

### Output Variables

```json
{
  "ragContext": "Based on your profile, I recommend...",
  "matches": [
    {
      "id": "recXXX",
      "institution": "ANDE",
      "programa": "Check Exportador",
      "score": 92,
      "matchReason": "Matches your export needs and billing range",
      "objetivos": "...",
      "beneficios": ["..."],
      "requisitos": ["..."]
    }
  ],
  "totalMatches": 5
}
```

---

## 3. PDF Ingestion

**File:** `workflows/pdf-ingestion.workflow.json`

### Triggers
- **Schedule**: Mondays at 6:00 AM (Montevideo timezone)
- **Webhook**: POST `/webhook/ingest-pdf`

### Flow

```
Trigger (Schedule/Manual)
      │
      ▼
List PDF Files ──── Read /data/*.pdf
      │
      ▼
Filter PDFs ──── Only .pdf files
      │
      ▼
Read PDF ──── Load file
      │
      ▼
Extract with Script ──── npx tsx pdf-ingestion.ts
      │
      ▼
Parse Output ──── JSON from stdout
      │
      ▼
Success? ──No──▶ Log Error
      │
     Yes
      │
      ▼
Detect Institution ──── Identify ANDE/INEFOP/ANII
      │
      ▼
Map Problem Categories ──── Assign targetProblems
      │
      ▼
Save to Airtable ──── Upsert Program
      │
      ▼
Create Embedding ──── OpenAI
      │
      ▼
Save to Pinecone ──── Upsert vector with metadata
      │
      ▼
Log Success
```

### Extracted Fields

```json
{
  "institution": "ANDE",
  "programa": "Check RUNAEV",
  "objetivos": "Technical support for sanitary registration...",
  "ventanaPostulacion": {
    "inicio": "01/02/2025",
    "fin": "30/06/2025"
  },
  "condicionesPostulante": [
    "Food sector SME",
    "DILAVE registration"
  ],
  "beneficios": [
    "10 hours of consulting",
    "80% coverage"
  ],
  "requisitos": [
    "Valid RUT",
    "Current with BPS/DGI"
  ],
  "targetProblems": ["certification", "formalization"],
  "targetBillingRange": ["under_50k", "50k_200k", "200k_500k"]
}
```

---

## 4. PDF Generation

**File:** `workflows/pdf-generation.workflow.json`

### Trigger
- Called by WhatsApp Conversational
- Execute Workflow node

### Flow

```
Workflow Trigger
      │
      ▼
Prepare Data ──── Format programs for comparison
      │
      ▼
Generate HTML ──── Template with styles
      │
      ▼
Convert to PDF ──── html2pdf.app API
      │
      ▼
Upload to S3 ──── Public storage
      │
      ▼
Format Output ──── PDF URL
```

### Input Variables

```json
{
  "matches": [...],
  "companyName": "Alimentos del Sur S.A.",
  "identifiedProblems": ["export", "certification"]
}
```

### Output Variables

```json
{
  "success": true,
  "pdfUrl": "https://s3.../comparison-123.pdf",
  "programsCompared": 5,
  "institutions": ["ANDE", "ANII"]
}
```

---

## 5. Lead Export

**File:** `workflows/lead-export.workflow.json`

### Trigger
- Called by WhatsApp Conversational
- Execute Workflow node

### Flow

```
Workflow Trigger
      │
      ▼
Validate Consent ──── Verify user consent
      │
      ▼
Anonymize Data ──── Mask RUT and phone
      │
      ▼
Log Lead ──── Save to Airtable (anonymized)
      │
      ▼
Determine Institution ──── Based on matched programs
      │
      ▼
Send to Institution ──── Email with complete data
      │
      ▼
Update Status ──── Mark as "sent"
      │
      ▼
Format Output
```

### Input Variables

```json
{
  "whatsappNumber": "+59899123456",
  "companyName": "Mi PyME",
  "rut": "123456789012",
  "programInterest": "Check Exportador",
  "matchScore": 92,
  "identifiedProblems": ["export", "certification"],
  "targetInstitution": "ANDE",
  "consentGiven": true
}
```

### Output Variables

```json
{
  "success": true,
  "leadId": "LEAD-1234567890",
  "institution": "ANDE",
  "message": "Lead successfully sent to ANDE"
}
```

---

## Session API

The WhatsApp Conversational workflow uses a PostgreSQL-backed Session API for state persistence.

**Endpoint:** `http://session-api:3001`

### API Operations

| Method | Path | Description |
|--------|------|-------------|
| GET | `/session/:phone` | Load session state |
| POST | `/session/:phone` | Save session state |
| DELETE | `/session/:phone` | Clear session |

### Session Data Structure

```json
{
  "phone": "9899123456",
  "state": {
    "conversationHistory": [...],
    "entities": {...},
    "phase": "matching",
    "lastRAGResult": {...}
  },
  "updatedAt": "2025-01-20T12:00:00Z"
}
```

---

## Importing Workflows

### From n8n UI

1. Open n8n (http://localhost:5678)
2. Go to **Workflows** → **Import from File**
3. Select JSON file
4. Configure credentials

### Required Credentials

| Credential | Type | Used In |
|------------|------|---------|
| OpenAI API | API Key | RAG, WhatsApp |
| Twilio | API + Auth Token | WhatsApp |
| Airtable | Personal Access Token | All |
| Pinecone | API Key | RAG, Ingestion |
| SMTP | Username + Password | Lead Export |
| S3 (optional) | Access Key | PDF Generation |

### Configuring Credentials in n8n

1. Go to **Settings** → **Credentials**
2. Click **Add Credential**
3. Select type (e.g., "OpenAI API")
4. Enter values from `.env`
5. Save

---

## Troubleshooting

### Webhook Not Receiving Messages

- Verify URL in Twilio console: `https://your-domain/webhook/whatsapp-conv`
- Check that n8n is publicly accessible
- Review n8n logs
- Verify Twilio signature validation

### Session Not Persisting

- Check Session API is running: `docker-compose ps`
- Verify PostgreSQL connection
- Check session-api logs: `docker logs ana-session-api-1`
- Test manually: `curl http://localhost:3001/session/9899123456`

### RAG Returns Incorrect Results

- Check embeddings in Pinecone console
- Run `npx tsx scripts/vector-store.ts sync`
- Review vector metadata
- Verify billing range filters

### PDF Not Generating

- Verify html2pdf.app API key
- Check HTML size limits
- Use local jsPDF fallback
- Review template syntax

### Lead Not Reaching Institution

- Verify SMTP configuration
- Check n8n execution logs
- Verify email not in spam
- Review institution contact addresses

### Problem Categories Not Matching

- Verify problem detection in intent extraction
- Check targetProblems mapping in PDF ingestion
- Review company profile update logic

---

## Future Enhancements

The following features are planned for future releases:

### Voice Message Support
- Whisper API integration for audio transcription
- Spanish language optimization
- Audio download and processing nodes

### Interactive Messages
- Quick reply buttons (up to 3)
- List messages for program selection
- Confirmation buttons (yes/no)

### Reference Implementation
See `workflows/archive/whatsapp-handler.workflow.json` for reference implementation of these features.
