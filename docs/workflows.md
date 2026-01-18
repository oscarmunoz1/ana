# n8n Workflows Documentation

## Overview

Ana uses 5 n8n workflows to handle different aspects of the system:

| Workflow | Trigger | Description |
|----------|---------|-------------|
| WhatsApp Handler | Webhook | Handles incoming messages |
| RAG Match | Internal | Semantic search and matching |
| PDF Ingestion | Schedule/Manual | Extracts data from PDFs |
| PDF Generation | Internal | Creates comparison documents |
| Lead Export | Internal | Sends leads to institutions |

## 1. WhatsApp Handler

**File:** `workflows/whatsapp-handler.workflow.json`

### Trigger
- Webhook POST `/webhook/whatsapp-webhook`
- Receives: Twilio data (MessageSid, From, Body, Media*)

### Flow

```
Twilio Webhook
      │
      ▼
Parse Message ──── Detect type (text/voice/image/pdf)
      │
      ▼
Is voice? ────Yes───▶ Download Audio ─▶ Whisper ─▶ Merge
      │
     No
      │
      ▼
Extract Intent ──── Detect intent, entities, and problems
      │
      ▼
Update Company Profile ──── Add identified problems
      │
      ▼
Needs RAG? ──Yes──▶ Call RAG Match
      │
     No
      │
      ▼
Generate Response ──── GPT generates response
      │
      ▼
Send WhatsApp ──── Send via Twilio
      │
      ▼
Log to Airtable ──── Save conversation
```

### Detected Intents

| Intent | Triggers | Action |
|--------|----------|--------|
| greeting | "hola", "buenas", "hi" | Greeting + menu |
| program_search | "programa", "apoyo", "help" | RAG search |
| requirements_query | "requisitos", "califico" | RAG search |
| company_profile | "empresa", "empleados" | Collect data |
| comparison_request | "comparar", "opciones" | PDF Generation |
| contact_institution | "contactar", "humano" | Lead Export |
| problem_identification | "necesito", "problema" | Update profile problems |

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

### Output Variables

```json
{
  "status": "sent",
  "messageSid": "SMxxxx",
  "intent": "greeting",
  "identifiedProblems": ["financing", "export"],
  "responseTime": 1234
}
```

---

## 2. RAG Match

**File:** `workflows/rag-match.workflow.json`

### Trigger
- Called by WhatsApp Handler
- Execute Workflow node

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
- Called by WhatsApp Handler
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
- Called by WhatsApp Handler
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

- Verify URL in Twilio console
- Check that n8n is publicly accessible
- Review n8n logs
- Verify Twilio signature validation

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
