# Ana - Asistente IA para PyMEs Uruguayas

Ana es un chatbot conversacional impulsado por IA que ayuda a pequeñas y medianas empresas (PyMEs) uruguayas a descubrir y postular a programas de apoyo de ANDE (Agencia Nacional de Desarrollo).

## Problema que Resuelve

- **Desconocimiento**: PyMEs no conocen los programas disponibles
- **Complejidad**: Dificultad para entender requisitos y procesos
- **Desigualdad territorial**: Acceso limitado en zonas rurales

## Solución

Ana ofrece asistencia 24/7 vía WhatsApp para:
- Buscar programas según el perfil de la empresa
- Explicar requisitos en lenguaje simple
- Generar comparaciones de programas (PDF)
- Conectar leads con ANDE

## Arquitectura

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
        │(Datos)  │  │(Vectores)│  │  (TS)   │
        └─────────┘  └─────────┘  └─────────┘
```

## Tecnologías

| Componente | Tecnología |
|------------|------------|
| Orquestación | n8n (self-hosted) |
| IA/LLM | OpenAI GPT-4o-mini, Whisper |
| Embeddings | text-embedding-3-small |
| Base de datos | Airtable |
| Vectores | Pinecone |
| WhatsApp | Twilio API |
| Scripts | TypeScript (Node.js) |
| Deploy | Railway / Docker |

## Estructura del Proyecto

```
ana-project/
├── scripts/              # Scripts TypeScript
│   ├── pdf-ingestion.ts  # Extracción de PDFs
│   ├── vector-store.ts   # Gestión de Pinecone
│   ├── airtable-sync.ts  # Sincronización
│   ├── fine-tune-generator.ts  # Dataset fine-tuning
│   └── utils/            # Clientes de APIs
├── workflows/            # n8n workflows (JSON)
├── configs/prompts/      # System prompts
├── docs/                 # Documentación
├── data/                 # PDFs de ANDE
├── docker-compose.yml    # Dev local
└── railway.toml          # Deploy Railway
```

## Inicio Rápido

### Prerrequisitos

- Node.js >= 20
- Docker & Docker Compose
- Cuentas en: OpenAI, Twilio, Airtable, Pinecone

### Instalación

```bash
# 1. Clonar repositorio
git clone <repo-url>
cd ana-project

# 2. Instalar dependencias
npm install

# 3. Configurar variables de entorno
cp .env.example .env
# Editar .env con tus API keys

# 4. Iniciar n8n localmente
docker-compose up -d

# 5. Acceder a n8n
open http://localhost:5678
# Usuario: admin / Contraseña: admin (cambiar en .env)
```

### Ingestar PDFs

```bash
# Procesar un PDF de ANDE
npx tsx scripts/pdf-ingestion.ts data/Bases_RUNAEV_2025.pdf

# Sincronizar con Pinecone
npx tsx scripts/vector-store.ts sync

# Verificar estadísticas
npx tsx scripts/vector-store.ts stats
```

### Buscar Programas

```bash
# Búsqueda semántica
npx tsx scripts/vector-store.ts search "programa para exportar alimentos"
```

## Workflows de n8n

1. **whatsapp-handler**: Maneja mensajes entrantes (texto/voz)
2. **rag-match**: Búsqueda semántica de programas
3. **pdf-ingestion**: Extracción automática de PDFs
4. **pdf-generation**: Genera comparaciones en PDF
5. **lead-export**: Envía leads a ANDE

Para importar workflows en n8n:
1. Ir a n8n > Workflows > Import from File
2. Seleccionar archivo JSON de `/workflows/`

## Configuración de Twilio

1. Crear cuenta en Twilio
2. Activar WhatsApp Sandbox o número dedicado
3. Configurar webhook: `https://tu-dominio/webhook/whatsapp-webhook`
4. Agregar credenciales en `.env`

## Deploy en Railway

```bash
# 1. Instalar CLI de Railway
npm install -g @railway/cli

# 2. Login
railway login

# 3. Crear proyecto
railway init

# 4. Agregar PostgreSQL
railway add --plugin postgres

# 5. Configurar variables de entorno en Railway dashboard

# 6. Deploy
railway up
```

## Fine-Tuning (Opcional)

Generar dataset para personalizar GPT con estilo uruguayo:

```bash
# Generar JSONL desde conversaciones
npx tsx scripts/fine-tune-generator.ts

# Subir a OpenAI
openai api fine_tunes.create -t "data/fine-tune-dataset.jsonl" -m gpt-4o-mini-2024-07-18
```

## Seguridad

- **RUT**: Se enmascara antes de guardar en logs
- **Secrets**: Nunca en código, solo en `.env`
- **Consentimiento**: Requerido antes de enviar leads a ANDE
- **Cifrado**: HTTPS obligatorio en producción

## Licencia

MIT

## Contacto

Para contribuir o reportar issues, abrir un PR o issue en este repositorio.
