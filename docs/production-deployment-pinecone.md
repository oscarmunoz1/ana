# Production Deployment Guide: Pinecone & Data Ingestion

**Last Updated:** February 2026

This guide covers setting up Ana's knowledge base from scratch in a new production environment.

---

## Prerequisites

### Services Required

| Service | Purpose | Account |
|---------|---------|---------|
| **Pinecone** | Vector database for program search + documentation | pinecone.io |
| **OpenAI** | Embeddings (text-embedding-3-small) + GPT-4o extraction | platform.openai.com |
| **Airtable** | Structured program storage (CRM-like) | airtable.com |

### Environment Variables

Create a `.env` file with these values:

```bash
# Pinecone
PINECONE_API_KEY=pcsk_...
PINECONE_INDEX_NAME=ana-programs
PINECONE_HOST=ana-programs-XXXXXX.svc.XXXXX.pinecone.io

# OpenAI
OPENAI_API_KEY=sk-...
OPENAI_EMBEDDING_MODEL=text-embedding-3-small

# Airtable
AIRTABLE_API_KEY=pat...
AIRTABLE_BASE_ID=app...
AIRTABLE_TABLE_NAME=Programs
```

### Node.js Dependencies

```bash
npm install
```

Key dependencies: `@pinecone-database/pinecone`, `unpdf`, `openai`, `airtable`, `dotenv`

System dependency for PDF extraction fallback:
```bash
# macOS
brew install poppler

# Ubuntu/Debian
apt-get install poppler-utils
```

---

## Step 1: Create Pinecone Index

1. Go to [pinecone.io](https://pinecone.io) → Create Index
2. Settings:
   - **Name:** `ana-programs`
   - **Dimensions:** `1536` (matches `text-embedding-3-small`)
   - **Metric:** `cosine`
   - **Cloud/Region:** Choose closest to your deployment (e.g., AWS us-east-1)
3. Copy the **Host URL** (e.g., `ana-programs-95qku1x.svc.aped-4627-b74a.pinecone.io`) into `PINECONE_HOST` env var

The index will have two namespaces (created automatically on first upsert):
- **default (`""`)**: Structured program vectors (one per program)
- **`docs`**: Documentation chunks from official PDFs (many per program)

---

## Step 2: Ingest Structured Programs

This extracts structured data from each program's PDF (objectives, benefits, requirements, eligibility criteria) using GPT-4o and stores it in both Airtable and Pinecone's default namespace.

```bash
# Ingest a single program PDF
node -e "require('dotenv').config(); const cp = require('child_process'); \
  cp.execSync('npx tsx scripts/pdf-ingestion.ts data/docs/Bases_Semilla_ANDE_2025.pdf', \
  {stdio:'inherit', env:process.env})"
```

### Batch ingest all program bases:

```bash
node -e "require('dotenv').config(); const cp = require('child_process');
const pdfs = [
  'Bases_Semilla_ANDE_2025.pdf',
  'Bases_VIN_2025.pdf',
  'Bases_Check_Runaev_2025.pdf',
  'Bases_Redes_Nuevas_2025.pdf',
  'Bases_Redes_Existentes_2025.pdf',
  'Bases_Oportunidades_Circulares_2025.pdf',
  'Bases_Kits_Digitales_2026.pdf',
  'bases-herramientas-innovacion-anii-2025.pdf',
  'bases-implementacion-innovacion-anii-2026.pdf',
  'bases-generales-innovacion-anii-2025.pdf',
  'bases-fondo-orestes-fiandra-anii.pdf',
  'bases-emprendimientos-innovadores-anii-2024.pdf',
  'bases-generales-empresas-inefop.pdf',
];
for (const pdf of pdfs) {
  console.log('\n=== ' + pdf + ' ===');
  try {
    cp.execSync('npx tsx scripts/pdf-ingestion.ts data/docs/' + pdf,
      {stdio:'inherit', env:process.env});
  } catch (e) { console.error('FAILED:', pdf, e.message); }
}"
```

**What this produces:**
- 1 Airtable record per program (with all structured fields)
- 1 Pinecone vector per program in the default namespace
- Expected: ~13 programs

### Verify:

```bash
node -e "
require('dotenv').config();
const { Pinecone } = require('@pinecone-database/pinecone');
async function check() {
  const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });
  const idx = pc.index(process.env.PINECONE_INDEX_NAME);
  const stats = await idx.describeIndexStats();
  console.log('Default namespace:', stats.namespaces['']?.recordCount || 0, 'vectors');
}
check();
"
```

---

## Step 3: Ingest Documentation Chunks

This extracts raw text from all 25 PDFs, chunks it by section headers, and stores it in Pinecone's `docs` namespace. No LLM is used for chunking — only for generating embeddings.

```bash
# Ingest all PDFs using the manifest
node -e "require('dotenv').config(); const cp = require('child_process'); \
  cp.execSync('npx tsx scripts/docs-ingestion.ts data/docs/*.pdf --manifest data/docs/manifest.json', \
  {stdio:'inherit', env:process.env})"
```

**What this produces:**
- ~451 doc chunk vectors in the `docs` namespace
- Each chunk has metadata: `institution`, `programa`, `documentType`, `sectionTitle`, `pageNumber`, `sourceFile`, `text`

### Verify:

```bash
node -e "
require('dotenv').config();
const { Pinecone } = require('@pinecone-database/pinecone');
async function check() {
  const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });
  const idx = pc.index(process.env.PINECONE_INDEX_NAME);
  const stats = await idx.describeIndexStats();
  console.log('Docs namespace:', stats.namespaces['docs']?.recordCount || 0, 'vectors');
  console.log('Total:', stats.totalRecordCount, 'vectors');
}
check();
"
```

**Expected total: ~464 vectors** (13 structured + ~451 docs)

---

## Step 4: Deploy n8n Workflow

```bash
# Copy workflow to container
docker cp workflows/whatsapp-conversational.workflow.json ana-n8n:/tmp/

# Import and activate
docker exec ana-n8n n8n import:workflow --input=/tmp/whatsapp-conversational.workflow.json
docker exec ana-n8n n8n update:workflow --id=<WORKFLOW_ID> --active=true

# Restart required for changes to take effect
docker restart ana-n8n

# Wait ~35 seconds, then verify
docker exec ana-n8n wget -q -O - http://localhost:5678/healthz
```

### Required n8n Environment Variables

These must be set in the n8n container:

```
OPENAI_API_KEY=sk-...
PINECONE_API_KEY=pcsk_...
PINECONE_HOST=ana-programs-XXXXXX.svc.XXXXX.pinecone.io
SESSION_API_URL=http://session-api:3001
```

---

## Adding New Programs

### Adding a new program PDF:

1. Download the PDF to `data/docs/`
2. Add entry to `data/docs/manifest.json`:
   ```json
   "NewProgram_Bases.pdf": {
     "institution": "ANDE",
     "programa": "Programa Nuevo 2026",
     "documentType": "bases",
     "sourceUrl": "https://ande.org.uy/..."
   }
   ```
3. Run structured ingestion (creates Airtable record + default namespace vector):
   ```bash
   node -e "require('dotenv').config(); const cp = require('child_process'); \
     cp.execSync('npx tsx scripts/pdf-ingestion.ts data/docs/NewProgram_Bases.pdf', \
     {stdio:'inherit', env:process.env})"
   ```
4. Run docs ingestion (creates doc chunks in docs namespace):
   ```bash
   node -e "require('dotenv').config(); const cp = require('child_process'); \
     cp.execSync('npx tsx scripts/docs-ingestion.ts data/docs/NewProgram_Bases.pdf --manifest data/docs/manifest.json', \
     {stdio:'inherit', env:process.env})"
   ```

### Re-ingesting an updated PDF:

Both scripts are idempotent — they delete existing vectors before upserting:
- `pdf-ingestion.ts`: Updates Airtable record + Pinecone vector by program name
- `docs-ingestion.ts`: Deletes only the specific file's vectors (scoped by file slug), then re-upserts

```bash
# Just re-run the same commands — safe to repeat
node -e "require('dotenv').config(); const cp = require('child_process'); \
  cp.execSync('npx tsx scripts/docs-ingestion.ts data/docs/UpdatedFile.pdf --manifest data/docs/manifest.json', \
  {stdio:'inherit', env:process.env})"
```

### Deleting a program entirely:

```bash
# Delete all doc chunks for a programa
node -e "require('dotenv').config(); const cp = require('child_process'); \
  cp.execSync('npx tsx scripts/docs-ingestion.ts --delete-programa \"Programa Viejo\"', \
  {stdio:'inherit', env:process.env})"
```

---

## Important Notes

### Programa Name Alignment

The `programa` field MUST match exactly between the structured vector (default namespace) and the doc chunks (docs namespace). The Search Docs workflow node queries by `programa` filter — if names don't match, users won't get documentation results.

To check alignment:
```bash
node -e "
require('dotenv').config();
const { Pinecone } = require('@pinecone-database/pinecone');
async function check() {
  const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });
  const idx = pc.index(process.env.PINECONE_INDEX_NAME);
  const docs = idx.namespace('docs');

  // List all unique programa names in docs namespace
  const listed = await docs.listPaginated({ prefix: 'doc_' });
  const ids = (listed.vectors || []).map(v => v.id);
  const slugs = [...new Set(ids.map(id => id.split('_').slice(1, -2).join('_')))];
  console.log('Doc programa slugs:', slugs);
}
check();
"
```

### Vector ID Format

- **Default namespace**: ID = Airtable record ID
- **Docs namespace**: ID = `doc_{programaSlug}_{fileSlug}_{chunkIndex}`
  - Example: `doc_semilla-ande-2025_bases-semilla-ande-2025_014`
  - This format allows multiple files per program without collision

### Embedding Model

Both namespaces use `text-embedding-3-small` (1536 dimensions). If you change the model, you must re-ingest everything AND create a new Pinecone index with matching dimensions.

### Costs Estimate (per full ingestion)

- **OpenAI embeddings**: ~$0.02 (400 vectors x ~500 tokens each)
- **OpenAI GPT-4o extraction**: ~$2-5 (13 PDFs x structured extraction)
- **Pinecone**: Free tier supports up to 100K vectors (more than enough)
