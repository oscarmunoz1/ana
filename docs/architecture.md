# Arquitectura de Ana

## Visión General

Ana es un sistema de chatbot basado en RAG (Retrieval-Augmented Generation) que conecta PyMEs uruguayas con programas de apoyo de ANDE a través de WhatsApp.

## Componentes Principales

### 1. Capa de Interfaz (WhatsApp/Twilio)

```
Usuario WhatsApp
      │
      ▼
Twilio WhatsApp API
      │
      ▼
Webhook n8n (/whatsapp-webhook)
```

**Funcionalidades:**
- Recepción de mensajes de texto
- Transcripción de mensajes de voz (Whisper)
- Envío de respuestas (texto, media, PDF)

### 2. Capa de Orquestación (n8n)

```
┌────────────────────────────────────────────┐
│                   n8n                       │
├────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────────────┐  │
│  │ WhatsApp    │  │ PDF Ingestion       │  │
│  │ Handler     │  │ Workflow            │  │
│  └──────┬──────┘  └─────────────────────┘  │
│         │                                   │
│         ▼                                   │
│  ┌─────────────┐  ┌─────────────────────┐  │
│  │ RAG Match   │  │ Lead Export         │  │
│  │ Workflow    │  │ Workflow            │  │
│  └─────────────┘  └─────────────────────┘  │
└────────────────────────────────────────────┘
```

**Workflows:**
- `whatsapp-handler`: Punto de entrada para mensajes
- `rag-match`: Búsqueda semántica y ranking
- `pdf-ingestion`: Extracción de fichas de PDFs
- `pdf-generation`: Generación de comparaciones
- `lead-export`: Exportación de leads a ANDE

### 3. Capa de IA (OpenAI)

```
┌─────────────────────────────────────┐
│            OpenAI APIs              │
├─────────────────────────────────────┤
│  GPT-4o-mini     │  Generación     │
│  (chat)          │  de respuestas  │
├──────────────────┼─────────────────┤
│  Whisper         │  Transcripción  │
│  (audio)         │  de voz         │
├──────────────────┼─────────────────┤
│  text-embedding  │  Vectorización  │
│  -3-small        │  de queries     │
└─────────────────────────────────────┘
```

### 4. Capa de Datos

```
┌─────────────────┐     ┌─────────────────┐
│    Airtable     │     │    Pinecone     │
├─────────────────┤     ├─────────────────┤
│ Programs        │     │ Embeddings      │
│ Companies       │     │ + Metadata      │
│ Matches         │     │                 │
│ Conversations   │     │                 │
│ Leads           │     │                 │
└─────────────────┘     └─────────────────┘
```

**Airtable (Datos Estructurados):**
- `Programs`: Fichas de programas ANDE
- `Companies`: Perfiles de empresas usuarias
- `Matches`: Relaciones programa-empresa
- `Conversations`: Historial de chat
- `Leads`: Empresas interesadas en contactar ANDE

**Pinecone (Búsqueda Vectorial):**
- Embeddings de fichas de programas
- Metadata para filtros (rubro, departamento)
- Búsqueda por similitud semántica

## Flujos de Datos

### Flujo: Mensaje de Usuario

```
1. Usuario envía mensaje WhatsApp
2. Twilio webhook → n8n
3. Parse message (tipo, contenido)
4. Si voz: Whisper transcribe
5. Extrae intención y entidades
6. Si búsqueda: RAG query
   a. Genera embedding del query
   b. Busca en Pinecone (top-5)
   c. Enriquece con datos de Airtable
   d. GPT reordena y explica
7. GPT genera respuesta
8. Envía vía Twilio
9. Guarda en Conversations
```

### Flujo: Ingesta de PDF

```
1. PDF colocado en /data/
2. Trigger manual o schedule
3. Extrae texto con unpdf
4. GPT extrae campos estructurados
5. Valida con Zod schema
6. Upsert a Airtable (Programs)
7. Genera embedding
8. Upsert a Pinecone
```

### Flujo: Lead Export

```
1. Usuario solicita contacto con ANDE
2. Valida consentimiento
3. Anonimiza RUT y teléfono (logs)
4. Registra lead en Airtable
5. Envía email a ANDE
6. Actualiza estado del lead
```

## Modelo de Datos

### Programs (Airtable)

| Campo | Tipo | Descripción |
|-------|------|-------------|
| Programa | String | Nombre del programa |
| Objetivos | String | Objetivos principales |
| Ventana Inicio | Date | Inicio de postulación |
| Ventana Fin | Date | Fin de postulación |
| Condiciones | Array | Requisitos del postulante |
| Beneficios | Array | Beneficios ofrecidos |
| Requisitos | Array | Documentación necesaria |
| Contacto | String | Info de contacto |

### Companies (Airtable)

| Campo | Tipo | Descripción |
|-------|------|-------------|
| RUT | String | Identificador fiscal |
| Nombre | String | Nombre de la empresa |
| Rubro | String | Industria |
| Departamento | String | Ubicación |
| Empleados | Number | Cantidad de empleados |
| WhatsApp | String | Número de contacto |

### Vector Index (Pinecone)

| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | String | ID de Airtable |
| values | Float[] | Embedding 1536-dim |
| metadata.programa | String | Nombre |
| metadata.objetivos | String | Objetivos |
| metadata.beneficios | String[] | Lista de beneficios |
| metadata.condiciones | String[] | Lista de condiciones |

## Consideraciones de Seguridad

### Datos Sensibles

- **RUT**: Enmascarado (XX****XX) en logs y base de datos interna
- **Teléfono**: Enmascarado (+598****XXXX) en logs
- **Consentimiento**: Obligatorio antes de compartir datos con ANDE

### Secretos

- API keys en variables de entorno (`.env`)
- Docker secrets para producción
- Nunca en código fuente
- Rotación recomendada cada 90 días

### Comunicación

- HTTPS obligatorio en producción
- Webhook URL validado por Twilio
- Rate limiting en endpoints públicos

## Escalabilidad

### Actual (MVP)

- ~100 programas
- ~1000 usuarios/mes
- Railway free tier

### Futuro

- Cacheo de embeddings frecuentes
- Redis para sesiones
- CDN para PDFs generados
- Múltiples instancias n8n

## Monitoreo

### Métricas Clave

- Tiempo de respuesta < 3s
- Tasa de éxito de RAG > 80%
- Satisfacción de usuario (feedback)
- Leads generados por mes

### Logs

- n8n execution logs
- Airtable Conversations table
- Twilio message logs
