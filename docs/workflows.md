# Documentación de Workflows n8n

## Visión General

Ana utiliza 5 workflows de n8n para manejar diferentes aspectos del sistema:

| Workflow | Trigger | Descripción |
|----------|---------|-------------|
| WhatsApp Handler | Webhook | Maneja mensajes entrantes |
| RAG Match | Interno | Búsqueda semántica |
| PDF Ingestion | Schedule/Manual | Extrae datos de PDFs |
| PDF Generation | Interno | Genera comparaciones |
| Lead Export | Interno | Envía leads a ANDE |

## 1. WhatsApp Handler

**Archivo:** `workflows/whatsapp-handler.workflow.json`

### Trigger
- Webhook POST `/webhook/whatsapp-webhook`
- Recibe: datos de Twilio (MessageSid, From, Body, Media*)

### Flujo

```
Twilio Webhook
      │
      ▼
Parse Message ──── Detecta tipo (texto/voz/imagen/pdf)
      │
      ▼
¿Es voz? ────Yes───▶ Download Audio ─▶ Whisper ─▶ Merge
      │
     No
      │
      ▼
Extract Intent ──── Detecta intención y entidades
      │
      ▼
¿Necesita RAG? ──Yes──▶ Call RAG Match
      │
     No
      │
      ▼
Generate Response ──── GPT genera respuesta
      │
      ▼
Send WhatsApp ──── Envía vía Twilio
      │
      ▼
Log to Airtable ──── Guarda conversación
```

### Intenciones Detectadas

| Intent | Trigger | Acción |
|--------|---------|--------|
| greeting | "hola", "buenas" | Saludo + menú |
| program_search | "programa", "apoyo" | RAG search |
| requirements_query | "requisitos", "califico" | RAG search |
| company_profile | "empresa", "empleados" | Recopilar datos |
| comparison_request | "comparar", "opciones" | PDF Generation |
| contact_ande | "contactar", "humano" | Lead Export |

### Variables de Entrada (Webhook)

```json
{
  "MessageSid": "SMxxxx",
  "From": "whatsapp:+59899123456",
  "Body": "Hola, necesito ayuda",
  "NumMedia": "0",
  "ProfileName": "Juan"
}
```

### Variables de Salida

```json
{
  "status": "sent",
  "messageSid": "SMxxxx",
  "intent": "greeting",
  "responseTime": 1234
}
```

---

## 2. RAG Match

**Archivo:** `workflows/rag-match.workflow.json`

### Trigger
- Llamado por WhatsApp Handler
- Execute Workflow node

### Flujo

```
Workflow Trigger
      │
      ▼
Prepare Query ──── Enriquece con contexto de empresa
      │
      ▼
Create Embedding ──── OpenAI text-embedding-3-small
      │
      ▼
Query Pinecone ──── Busca top-5 similares
      │
      ▼
Fetch Airtable ──── Obtiene datos completos
      │
      ▼
Merge Data ──── Combina scores + detalles
      │
      ▼
Rerank & Explain ──── GPT reordena y explica
      │
      ▼
Format Output
```

### Variables de Entrada

```json
{
  "body": "programa para exportar alimentos",
  "entities": {
    "rubro": "alimentos",
    "departamento": "Montevideo"
  },
  "topK": 5
}
```

### Variables de Salida

```json
{
  "ragContext": "Te recomiendo el programa...",
  "matches": [
    {
      "id": "recXXX",
      "programa": "Check Exportador",
      "score": 92,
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

**Archivo:** `workflows/pdf-ingestion.workflow.json`

### Triggers
- **Schedule**: Lunes 6:00 AM (Montevideo)
- **Webhook**: POST `/webhook/ingest-pdf`

### Flujo

```
Trigger (Schedule/Manual)
      │
      ▼
List PDF Files ──── Lee /data/*.pdf
      │
      ▼
Filter PDFs ──── Solo archivos .pdf
      │
      ▼
Read PDF ──── Carga archivo
      │
      ▼
Extract with Script ──── npx tsx pdf-ingestion.ts
      │
      ▼
Parse Output ──── JSON de stdout
      │
      ▼
¿Éxito? ──No──▶ Log Error
      │
     Yes
      │
      ▼
Save to Airtable ──── Upsert Program
      │
      ▼
Create Embedding ──── OpenAI
      │
      ▼
Save to Pinecone ──── Upsert vector
      │
      ▼
Log Success
```

### Campos Extraídos

```json
{
  "programa": "Check RUNAEV",
  "objetivos": "Apoyo técnico para registro sanitario...",
  "ventanaPostulacion": {
    "inicio": "01/02/2025",
    "fin": "30/06/2025"
  },
  "condicionesPostulante": [
    "PyME del sector alimentos",
    "Registro en DILAVE"
  ],
  "beneficios": [
    "10 horas de consultoría",
    "Cobertura del 80%"
  ],
  "requisitos": [
    "RUT vigente",
    "Al día con BPS/DGI"
  ]
}
```

---

## 4. PDF Generation

**Archivo:** `workflows/pdf-generation.workflow.json`

### Trigger
- Llamado por WhatsApp Handler
- Execute Workflow node

### Flujo

```
Workflow Trigger
      │
      ▼
Prepare Data ──── Formatea programas para comparación
      │
      ▼
Generate HTML ──── Template con estilos
      │
      ▼
Convert to PDF ──── API html2pdf.app
      │
      ▼
Upload to S3 ──── Almacenamiento público
      │
      ▼
Format Output ──── URL del PDF
```

### Variables de Entrada

```json
{
  "matches": [...],
  "companyName": "Alimentos del Sur S.A."
}
```

### Variables de Salida

```json
{
  "success": true,
  "pdfUrl": "https://s3.../comparacion-123.pdf",
  "programsCompared": 5
}
```

---

## 5. Lead Export

**Archivo:** `workflows/lead-export.workflow.json`

### Trigger
- Llamado por WhatsApp Handler
- Execute Workflow node

### Flujo

```
Workflow Trigger
      │
      ▼
Validate Consent ──── Verifica consentimiento
      │
      ▼
Anonymize Data ──── Enmascara RUT y teléfono
      │
      ▼
Log Lead ──── Guarda en Airtable (anonimizado)
      │
      ▼
Send to ANDE ──── Email con datos completos
      │
      ▼
Update Status ──── Marca como "sent"
      │
      ▼
Format Output
```

### Variables de Entrada

```json
{
  "whatsappNumber": "+59899123456",
  "companyName": "Mi PyME",
  "rut": "123456789012",
  "programInterest": "Check Exportador",
  "matchScore": 92,
  "consentGiven": true
}
```

### Variables de Salida

```json
{
  "success": true,
  "leadId": "LEAD-1234567890",
  "message": "Lead enviado exitosamente a ANDE"
}
```

---

## Importar Workflows

### Desde n8n UI

1. Abrir n8n (http://localhost:5678)
2. Ir a **Workflows** → **Import from File**
3. Seleccionar archivo JSON
4. Configurar credenciales

### Credenciales Requeridas

| Credential | Tipo | Usado en |
|------------|------|----------|
| OpenAI API | API Key | RAG, WhatsApp |
| Twilio | API + Auth Token | WhatsApp |
| Airtable | Personal Access Token | Todos |
| Pinecone | API Key | RAG, Ingestion |
| SMTP | Usuario + Password | Lead Export |
| S3 (opcional) | Access Key | PDF Generation |

### Configurar Credenciales en n8n

1. Ir a **Settings** → **Credentials**
2. Click **Add Credential**
3. Seleccionar tipo (ej: "OpenAI API")
4. Ingresar valores de `.env`
5. Guardar

---

## Troubleshooting

### Webhook no recibe mensajes

- Verificar URL en Twilio console
- Verificar que n8n está accesible públicamente
- Revisar logs de n8n

### RAG devuelve resultados incorrectos

- Verificar embeddings en Pinecone console
- Ejecutar `npx tsx scripts/vector-store.ts sync`
- Revisar metadata de vectores

### PDF no se genera

- Verificar API key de html2pdf.app
- Revisar límites de tamaño de HTML
- Usar fallback a jsPDF local

### Lead no llega a ANDE

- Verificar configuración SMTP
- Revisar logs de n8n execution
- Verificar email no en spam
