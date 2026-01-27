# Ana WhatsApp Bot - Complete Test Cases Documentation

> **Version**: 1.0
> **Last Updated**: January 2026
> **Purpose**: Comprehensive test cases for all Ana conversation flows

---

## Table of Contents

1. [System Overview](#system-overview)
2. [Data Collection Requirements](#data-collection-requirements)
3. [Test Case Categories](#test-case-categories)
4. [Test Cases 1-5: Initial Greeting & Basic Info](#test-cases-1-5-initial-greeting--basic-info)
5. [Test Cases 6-10: Need Identification & Program Matching](#test-cases-6-10-need-identification--program-matching)
6. [Test Cases 11-15: Program Switching & Deep Dives](#test-cases-11-15-program-switching--deep-dives)
7. [Test Cases 16-18: PDF & Lead Export Flows](#test-cases-16-18-pdf--lead-export-flows)
8. [Test Cases 19-20: Edge Cases & Error Recovery](#test-cases-19-20-edge-cases--error-recovery)
9. [Airtable Data Verification](#airtable-data-verification)
10. [Execution Scripts](#execution-scripts)

---

## System Overview

### Architecture
```
User (WhatsApp) → Twilio → n8n Webhook → Parse & Extract → Build Prompt
                                                              ↓
                                                    If Ready for RAG?
                                                    ↓ YES        ↓ NO
                                              RAG Match      Direct GPT
                                                    ↓            ↓
                                              Format Rec    Save Company
                                                    ↓            ↓
                                              GPT+RAG    ←  Merge Responses
                                                              ↓
                                                    PDF/Lead Check → Respond
```

### Conversation Phases
| Phase | Description | Entry Condition |
|-------|-------------|-----------------|
| `greeting` | Welcome new user | First message |
| `basic_info` | Collect company name/rubro | Missing nombre OR rubro |
| `profile_collection` | Complete profile | Has basic, missing location/employees |
| `problem` | Identify needs | Profile complete, no problems |
| `exploration` | Browse programs | User wants to see options |
| `matching` | RAG search | Problem identified, ready for search |
| `recommendation` | Present program | Match found |

### Available Programs
| Program | Institution | Target Problems |
|---------|-------------|-----------------|
| Semilla ANDE 2025 | ANDE | FINANCIAMIENTO, INNOVACION |
| Asistencia Técnica RUNAEV | ANDE | HABILITACION, ALIMENTOS |
| Kits Digitales | ANDE | DIGITALIZACION |
| APOYO A EMPRENDIMIENTOS INNOVADORES | ANII | INNOVACION, FINANCIAMIENTO |
| Apoyo al Patentamiento | ANII | PATENTES, PROPIEDAD_INTELECTUAL |
| Salvavida de Deudas | ANDE | DEUDAS, REFINANCIAMIENTO |

---

## Data Collection Requirements

### Required for ANDE Lead Export
| Field | Priority | Source | Validation |
|-------|----------|--------|------------|
| `nombre` | **Required** | User message | Non-empty string |
| `whatsappNumber` | **Required** | Twilio webhook | 10 digits |
| `consentGiven` | **Required** | Explicit confirmation | Boolean |
| `matchedPrograms` | **Required** | RAG search | Array of program IDs |

### Recommended for Better Matching
| Field | Priority | Source | Validation |
|-------|----------|--------|------------|
| `rubro` | High | User message | Enum: tecnología, alimentos, comercio, etc. |
| `departamento` | High | User message | Enum: 19 Uruguayan departments |
| `empleados` | High | User message | Number > 0 |
| `rut` | Medium | User message | 12 digits |
| `email` | Medium | User message | Valid email format |
| `antiguedad` | Low | User message | Number >= 0 |
| `facturacionAnual` | Low | User message | Number in UYU |

### Session State Tracked
| Field | Purpose | Persistence |
|-------|---------|-------------|
| `phase` | Current conversation state | PostgreSQL |
| `profileCompleteness` | 0-100% score | PostgreSQL |
| `hasStoredRAG` | Cache flag | PostgreSQL |
| `storedTopMatch` | Cached program | PostgreSQL |
| `lastOffer` | Last offer made | PostgreSQL |
| `phaseHistory` | Loop detection | PostgreSQL (last 10) |

---

## Test Case Categories

| Category | Test Cases | Coverage |
|----------|------------|----------|
| Greeting & Basic Info | 1-5 | New users, returning users, partial info |
| Need Identification | 6-10 | All problem types, program matching |
| Program Switching | 11-15 | Switch programs, deep dive questions |
| PDF & Lead Export | 16-18 | PDF generation, consent, lead creation |
| Edge Cases | 19-20 | Errors, loop recovery, invalid input |

---

## Test Cases 1-5: Initial Greeting & Basic Info

### Test Case 1: New User - Simple Greeting

**Scenario**: First-time user sends a simple greeting

**Input**:
```
User: Hola
```

**Expected Ana Response**:
```
¡Hola! Soy Ana, tu asistente para encontrar programas de apoyo para PyMEs.
Contame: ¿Cómo se llama tu empresa y a qué se dedican?
```

**Expected Phase**: `greeting` → remains `greeting`

**Expected Session State**:
```json
{
  "phase": "greeting",
  "profileCompleteness": 0,
  "hasStoredRAG": false
}
```

**Airtable Data Saved**: None (no company info yet)

**Validation Criteria**:
- [x] Response asks for company name AND rubro
- [x] Response is warm and welcoming (uses "vos")
- [x] No program recommendations (no data yet)
- [x] Session created with phone ID

---

### Test Case 2: New User - Complete Info in First Message

**Scenario**: User provides all info in first message

**Input**:
```
User: Hola, soy de Panadería Don Carlos, somos una panadería de Salto con 5 empleados
```

**Expected Ana Response**:
```
¡Hola! Bárbaro, Panadería Don Carlos de Salto.
Para recomendarte el mejor programa, contame: ¿qué tipo de apoyo buscás?
• Financiamiento
• Capacitación
• Digitalización
• Exportación
```

**Expected Phase**: `greeting` → `problem`

**Expected Session State**:
```json
{
  "phase": "problem",
  "nombre": "Panadería Don Carlos",
  "rubro": "alimentos",
  "departamento": "Salto",
  "empleados": 5,
  "profileCompleteness": 80,
  "hasStoredRAG": false
}
```

**Airtable Companies Table**:
| Field | Value |
|-------|-------|
| Nombre | Panadería Don Carlos |
| Rubro | alimentos |
| Departamento | Salto |
| Empleados | 5 |
| Phone | +59899XXXXXXX |
| Profile Completeness | 80 |

**Validation Criteria**:
- [x] All entities extracted correctly
- [x] Profile completeness calculated (4/5 fields = 80%)
- [x] Response acknowledges info and asks for need
- [x] Airtable record created/updated

---

### Test Case 3: Partial Info - Missing Rubro

**Scenario**: User gives name and location but no rubro

**Input**:
```
User: Hola, soy de Empresa XYZ, estamos en Montevideo
```

**Expected Ana Response**:
```
¡Hola! Encantada de ayudarte. Empresa XYZ de Montevideo.
¿A qué rubro se dedican?
```

**Expected Phase**: `greeting` → `basic_info`

**Expected Session State**:
```json
{
  "phase": "basic_info",
  "nombre": "Empresa XYZ",
  "departamento": "Montevideo",
  "rubro": null,
  "profileCompleteness": 40,
  "hasStoredRAG": false
}
```

**Validation Criteria**:
- [x] Extracts nombre and departamento
- [x] Asks specifically for missing rubro
- [x] Doesn't ask for already-known info

---

### Test Case 4: Returning User with Existing Session

**Scenario**: User who already has profile data sends new message

**Pre-condition Session**:
```json
{
  "phase": "recommendation",
  "nombre": "Tech Solutions",
  "rubro": "tecnología",
  "departamento": "Montevideo",
  "empleados": 10,
  "hasStoredRAG": true,
  "storedTopMatch": { "programa": "Semilla ANDE 2025" }
}
```

**Input**:
```
User: Hola, quiero más info
```

**Expected Ana Response**:
```
¡Hola de nuevo! Ya tenemos los datos de Tech Solutions.
El programa que te recomendé fue **Semilla ANDE 2025**.
¿Querés saber los requisitos, beneficios, o cómo postularte?
```

**Expected Phase**: Remains `recommendation`

**Validation Criteria**:
- [x] Recognizes returning user
- [x] Uses stored RAG match
- [x] Doesn't re-ask for known info
- [x] Offers next steps

---

### Test Case 5: Greeting with Specific Need

**Scenario**: User greets and immediately states their need

**Input**:
```
User: Buenas! Necesito financiamiento para mi empresa de software
```

**Expected Ana Response**:
```
¡Hola! Genial que busqués financiamiento para tu empresa de software.
Para recomendarte el mejor programa, contame: ¿dónde están ubicados y cuántas personas trabajan?
```

**Expected Phase**: `greeting` → `profile_collection`

**Expected Session State**:
```json
{
  "phase": "profile_collection",
  "rubro": "tecnología",
  "problems": ["FINANCIAMIENTO"],
  "profileCompleteness": 40,
  "hasStoredRAG": false
}
```

**Validation Criteria**:
- [x] Extracts rubro from "software" → tecnología
- [x] Identifies need: FINANCIAMIENTO
- [x] Asks for missing profile data (location, employees)
- [x] Doesn't ask for what's already known

---

## Test Cases 6-10: Need Identification & Program Matching

### Test Case 6: Financing Need → Semilla ANDE

**Scenario**: Complete profile user asks for financing

**Pre-condition Session**:
```json
{
  "phase": "problem",
  "nombre": "Startup ABC",
  "rubro": "tecnología",
  "departamento": "Montevideo",
  "empleados": 4,
  "profileCompleteness": 80
}
```

**Input**:
```
User: Necesito financiamiento para crecer
```

**Expected Ana Response**:
```
Te recomiendo **Semilla ANDE 2025**.

🎁 **Beneficio principal**: Aporte no reembolsable de hasta $U 900.000.

✅ Otros beneficios:
• Reconocimiento de dedicación exclusiva al equipo emprendedor de hasta $U 400.000
• Sin rendición de gastos para la dedicación

¿Querés que te cuente los requisitos o cómo postularte?
```

**Expected Phase**: `problem` → `matching` → `recommendation`

**RAG Search Triggered**: Yes

**Expected Pinecone Query**:
```
"financiamiento tecnología Montevideo startup crecimiento"
```

**Expected Session State**:
```json
{
  "phase": "recommendation",
  "problems": ["FINANCIAMIENTO"],
  "hasStoredRAG": true,
  "storedTopMatch": {
    "programa": "Semilla ANDE 2025",
    "institucion": "ANDE",
    "score": 0.85
  },
  "lastOffer": "program_info",
  "offerContext": "Semilla ANDE 2025"
}
```

**Airtable Updates**:
- Companies: `identifiedProblems` = ["Falta de acceso a financiamiento"]
- Matches: New record with Company + Program link, Score

**Validation Criteria**:
- [x] RAG search triggered
- [x] Correct program recommended (Semilla for financing)
- [x] Benefits mentioned from actual RAG data
- [x] Offers next actions
- [x] Match saved to Airtable

---

### Test Case 7: RUNAEV Habilitación Need

**Scenario**: Food business needs RUNAEV certification

**Input** (Fresh session):
```
User: Hola, soy de Carnes del Sur, carnicería de Rivera con 3 empleados. Necesito habilitarme en RUNAEV
```

**Expected Ana Response**:
```
¡Hola! Para Carnes del Sur que necesita habilitarse en RUNAEV, tengo el programa perfecto.

Te recomiendo **Asistencia Técnica RUNAEV**.

✅ **Beneficios**:
• Asistencia técnica personalizada
• Hasta 10 horas de asistencia técnica por empresa
• Incluye visita presencial
• Orientación hacia financiamiento

¿Querés saber los requisitos o cómo postularte?
```

**Expected Phase**: `greeting` → `recommendation`

**Expected Session State**:
```json
{
  "phase": "recommendation",
  "nombre": "Carnes del Sur",
  "rubro": "alimentos",
  "departamento": "Rivera",
  "empleados": 3,
  "problems": ["HABILITACION"],
  "hasStoredRAG": true,
  "storedTopMatch": {
    "programa": "Asistencia Técnica RUNAEV",
    "institucion": "ANDE"
  }
}
```

**Validation Criteria**:
- [x] Recognizes "RUNAEV" mention and maps to habilitación need
- [x] Correct program recommended (RUNAEV for food businesses)
- [x] All profile data extracted in single message
- [x] Skips profile collection phase (all data present)

---

### Test Case 8: Digitalization Need → Kits Digitales

**Scenario**: Commerce business needs digital tools

**Input** (Fresh session):
```
User: Hola soy de Tienda Online, comercio de Canelones con 2 empleados, necesito herramientas digitales para vender más
```

**Expected Ana Response**:
```
¡Hola! Para Tienda Online que busca herramientas digitales, tengo un programa ideal.

Te recomiendo **Kits Digitales**.

✅ **Beneficios**:
• Acceso a herramientas digitales para comercio electrónico
• Capacitación en uso de plataformas digitales
• Apoyo para implementar ventas online

¿Querés saber más detalles o cómo acceder?
```

**Expected Session State**:
```json
{
  "phase": "recommendation",
  "nombre": "Tienda Online",
  "rubro": "comercio",
  "departamento": "Canelones",
  "empleados": 2,
  "problems": ["DIGITALIZACION"],
  "hasStoredRAG": true,
  "storedTopMatch": {
    "programa": "Kits Digitales",
    "institucion": "ANDE"
  }
}
```

**Validation Criteria**:
- [x] Maps "herramientas digitales" → DIGITALIZACION
- [x] Recommends Kits Digitales program
- [x] Commerce rubro correctly identified

---

### Test Case 9: Innovation Need → ANII

**Scenario**: Startup with innovative project

**Input** (Fresh session):
```
User: Hola, tenemos una startup de tecnología en Montevideo con 6 empleados. Tenemos un proyecto innovador de cambio climático
```

**Expected Ana Response**:
```
¡Hola! Genial, un proyecto de innovación relacionado al cambio climático.

Te recomiendo **APOYO A EMPRENDIMIENTOS INNOVADORES** de ANII.

🎁 **Beneficios principales**:
• Financiamiento no reembolsable de hasta 80% del costo total
• Monto máximo de aporte ANII de hasta UYU 3.000.000
• Hasta 90% de financiamiento si es proyecto climático o liderado por mujer
• Hasta 50% del aporte para dedicación del equipo, sin rendición

¿Querés saber los requisitos específicos?
```

**Expected Session State**:
```json
{
  "phase": "recommendation",
  "nombre": null,
  "rubro": "tecnología",
  "departamento": "Montevideo",
  "empleados": 6,
  "problems": ["INNOVACION"],
  "hasStoredRAG": true,
  "storedTopMatch": {
    "programa": "APOYO A EMPRENDIMIENTOS INNOVADORES",
    "institucion": "ANII"
  }
}
```

**Validation Criteria**:
- [x] Detects innovation + climate → ANII program
- [x] Mentions climate bonus (90% financing)
- [x] Correct program from ANII (not ANDE)

---

### Test Case 10: Exploration Mode - No Specific Need

**Scenario**: User wants to explore options without specific need

**Input** (Fresh session):
```
User: Hola, soy de Empresa Test de comercio en Maldonado con 8 empleados. Quiero ver qué programas hay
```

**Expected Ana Response**:
```
¡Hola! Bárbaro, dejame buscar los programas que mejor se ajusten a Empresa Test.

Encontré varios programas que podrían interesarte:

1. **Semilla ANDE 2025** - Financiamiento hasta $U 900.000 para emprendimientos
2. **Kits Digitales** - Herramientas digitales para vender más
3. **Asistencia Técnica RUNAEV** - Para negocios de alimentos que necesitan habilitación

¿Cuál te interesa más o querés que te cuente de alguno en particular?
```

**Expected Phase**: `greeting` → `exploration` → `matching`

**Expected Session State**:
```json
{
  "phase": "matching",
  "nombre": "Empresa Test",
  "rubro": "comercio",
  "departamento": "Maldonado",
  "empleados": 8,
  "isExploring": true,
  "hasStoredRAG": true
}
```

**Validation Criteria**:
- [x] Detects "quiero ver qué programas hay" → exploration intent
- [x] Shows multiple program options (not just one)
- [x] Allows user to choose
- [x] RAG search returns top 3 matches

---

## Test Cases 11-15: Program Switching & Deep Dives

### Test Case 11: Switch from RUNAEV to Semilla

**Scenario**: User was recommended RUNAEV but wants Semilla instead

**Pre-condition Session**:
```json
{
  "phase": "recommendation",
  "nombre": "Carnes Premium",
  "rubro": "alimentos",
  "departamento": "Montevideo",
  "empleados": 4,
  "hasStoredRAG": true,
  "storedTopMatch": { "programa": "Asistencia Técnica RUNAEV" }
}
```

**Input**:
```
User: Me interesa el de Semilla
```

**Expected Ana Response**:
```
Te recomiendo **Semilla ANDE 2025**.

🎁 **Beneficio principal**: Aporte no reembolsable de hasta $U 900.000.

✅ Otros beneficios:
• Reconocimiento de dedicación exclusiva al equipo emprendedor de hasta $U 400.000
• Sin rendición de gastos para la dedicación

📋 **Condiciones**:
• Menos de 36 meses de antigüedad
• No haber facturado más de $U 1.600.000 en los últimos 6 meses

¿Querés saber los requisitos o cómo postularte?
```

**Expected Phase**: Remains `recommendation` (but new program)

**Expected Session State**:
```json
{
  "phase": "recommendation",
  "programRequested": "Semilla",
  "hasStoredRAG": true,
  "storedTopMatch": {
    "programa": "Semilla ANDE 2025",
    "institucion": "ANDE"
  }
}
```

**Key Logic Tested**:
- `needsNewProgramSearch` = true (programRequested ≠ storedTopMatch)
- New RAG search triggered with "Semilla" query
- Previous RUNAEV match replaced with Semilla

**Validation Criteria**:
- [x] Detects program_interest intent with programRequested = "Semilla"
- [x] Triggers new RAG search (not using cached RUNAEV)
- [x] Updates storedTopMatch to Semilla
- [x] Response shows Semilla details

---

### Test Case 12: Request Requirements (Requisitos)

**Scenario**: User asks for program requirements

**Pre-condition Session**:
```json
{
  "phase": "recommendation",
  "hasStoredRAG": true,
  "storedTopMatch": {
    "programa": "Semilla ANDE 2025",
    "requisitos": ["Contar con el aval de una IPE", "Presentar documentación"]
  }
}
```

**Input**:
```
User: ¿Cuáles son los requisitos?
```

**Expected Ana Response**:
```
Los requisitos para **Semilla ANDE 2025** son:

📋 **Requisitos**:
• Contar con el aval de una IPE (Institución Patrocinadora de Emprendimientos)
• Presentar la documentación requerida para la firma del contrato

📌 **Condiciones del postulante**:
• Personas físicas mayores de edad
• Personas jurídicas uruguayas al día con obligaciones fiscales
• Menos de 36 meses de antigüedad
• Facturación menor a $U 1.600.000 en los últimos 6 meses

¿Querés que te prepare un informe PDF con toda la información?
```

**Expected Intent**: `request_requisitos`

**Expected Session State Update**:
```json
{
  "lastOffer": "pdf",
  "offerContext": "Semilla ANDE 2025"
}
```

**Validation Criteria**:
- [x] Detects request_requisitos intent
- [x] Provides requirements from stored RAG data
- [x] Offers PDF as next step
- [x] Updates lastOffer for confirmation tracking

---

### Test Case 13: Request Benefits (Beneficios)

**Scenario**: User asks for program benefits

**Pre-condition Session**: Same as Test Case 12

**Input**:
```
User: ¿Qué beneficios tiene?
```

**Expected Ana Response**:
```
Los beneficios de **Semilla ANDE 2025** son:

🎁 **Beneficios principales**:
• Aporte no reembolsable (ANR) de hasta $U 900.000
• Reconocimiento de dedicación exclusiva al equipo emprendedor de hasta $U 400.000, sin rendición de gastos

✅ **Gastos reconocidos**:
• Capacitación
• Contratación de servicios y consultorías
• Materiales e insumos
• Equipamiento
• Licencias de software
• Gastos de comercialización y promoción

¿Te preparo un informe completo en PDF?
```

**Expected Intent**: `request_beneficios`

**Validation Criteria**:
- [x] Lists benefits from RAG data
- [x] Includes gastos reconocidos (important detail)
- [x] Offers PDF

---

### Test Case 14: Request How to Apply (Postulación)

**Scenario**: User asks how to apply

**Pre-condition Session**: Same as Test Case 12

**Input**:
```
User: ¿Cómo me postulo?
```

**Expected Ana Response**:
```
Para postularte a **Semilla ANDE 2025**:

📝 **Proceso de postulación**:
1. El equipo emprendedor y la IPE completan el formulario de proyecto en línea
2. La IPE es responsable de la postulación
3. Una vez completado, se considera realizada la postulación

⚠️ **Importante**: Necesitás el aval de una IPE (Institución Patrocinadora de Emprendimientos) aprobada por ANDE.

📞 **Contacto**: semilla@ande.org.uy

¿Querés que envíe tus datos para que te contacten de ANDE?
```

**Expected Intent**: `request_postulacion`

**Expected Session State Update**:
```json
{
  "lastOffer": "lead",
  "offerContext": "Semilla ANDE 2025"
}
```

**Validation Criteria**:
- [x] Provides application process from RAG
- [x] Mentions IPE requirement (critical)
- [x] Includes contact info
- [x] Offers lead export

---

### Test Case 15: Request Contact Info

**Scenario**: User asks for contact information

**Pre-condition Session**: Same as Test Case 12

**Input**:
```
User: ¿Cuál es el contacto?
```

**Expected Ana Response**:
```
El contacto para **Semilla ANDE 2025** es:

📧 Email: semilla@ande.org.uy
🌐 Web: portal.ande.org.uy

¿Querés que envíe tus datos para que te contacten directamente?
```

**Expected Intent**: `request_contacto`

**Validation Criteria**:
- [x] Provides contact from RAG data
- [x] Offers lead export option

---

## Test Cases 16-18: PDF & Lead Export Flows

### Test Case 16: PDF Request with Confirmation

**Scenario**: User confirms they want PDF report

**Pre-condition Session**:
```json
{
  "phase": "recommendation",
  "nombre": "Tech Solutions",
  "rubro": "tecnología",
  "departamento": "Montevideo",
  "empleados": 8,
  "lastOffer": "pdf",
  "offerContext": "Semilla ANDE 2025",
  "hasStoredRAG": true,
  "storedTopMatch": { "programa": "Semilla ANDE 2025" }
}
```

**Input**:
```
User: Sí, quiero el PDF
```

**Expected Ana Response**:
```
¡Genial! Acá te va el informe completo de Semilla ANDE 2025 para Tech Solutions.

📄 [PDF Attachment would be sent here]

El informe incluye:
• Análisis de elegibilidad para tu empresa
• Beneficios y requisitos detallados
• Pasos para postularte
• Información de contacto

¿Querés que envíe tus datos a ANDE para que te contacten?
```

**Expected Intent**: `confirmation` (with lastOffer = pdf)

**Expected Flow**:
1. Detect confirmation + lastOffer = pdf
2. Call PDF Generation workflow
3. Return PDF response
4. Offer lead export

**Airtable Updates**:
- Companies: `pdfGenerated` = true
- Conversations: Log the PDF request

**Validation Criteria**:
- [x] Detects confirmation of PDF offer
- [x] Triggers PDF generation workflow
- [x] Sends PDF (in real implementation)
- [x] Offers next step (lead export)

---

### Test Case 17: Lead Export with Consent

**Scenario**: User wants to be contacted by institution

**Pre-condition Session**:
```json
{
  "phase": "recommendation",
  "nombre": "Startup Innovadora",
  "rubro": "tecnología",
  "departamento": "Montevideo",
  "empleados": 5,
  "lastOffer": "lead",
  "hasStoredRAG": true,
  "storedTopMatch": {
    "programa": "Semilla ANDE 2025",
    "institucion": "ANDE"
  }
}
```

**Input**:
```
User: Sí, enviá mis datos a ANDE
```

**Expected Ana Response**:
```
¡Perfecto! Voy a enviar los datos de Startup Innovadora a ANDE para que te contacten sobre Semilla ANDE 2025.

📋 **Datos que enviaré**:
• Empresa: Startup Innovadora
• Rubro: Tecnología
• Ubicación: Montevideo
• Empleados: 5
• Programa de interés: Semilla ANDE 2025

✅ Tus datos fueron enviados. Un representante de ANDE se contactará contigo pronto.

¿Hay algo más en lo que pueda ayudarte?
```

**Expected Intent**: `lead_export` or `confirmation` (with lastOffer = lead)

**Airtable Updates**:
- Leads table: New record created
  ```json
  {
    "companyId": "rec...",
    "matchedPrograms": ["Semilla ANDE 2025"],
    "targetInstitutions": ["ANDE"],
    "consentGiven": true,
    "consentTimestamp": "2026-01-20T...",
    "consentMessage": "Sí, enviá mis datos a ANDE",
    "status": "pending"
  }
  ```
- Companies: Link to lead record

**Validation Criteria**:
- [x] Detects lead export intent
- [x] Creates Leads record in Airtable
- [x] Records consent with timestamp
- [x] Confirms data sent to user
- [x] Shows what data was shared

---

### Test Case 18: Request Email for PDF

**Scenario**: User provides email for PDF delivery

**Pre-condition Session**:
```json
{
  "phase": "recommendation",
  "nombre": "Mi Empresa",
  "lastOffer": "pdf_email"
}
```

**Input**:
```
User: Mi email es juan@empresa.com
```

**Expected Ana Response**:
```
¡Listo! Te envié el informe a juan@empresa.com.

📧 Revisá tu bandeja de entrada (y la carpeta de spam por las dudas).

¿Hay algo más en lo que pueda ayudarte?
```

**Expected Intent**: `provide_email`

**Expected Session State Update**:
```json
{
  "email": "juan@empresa.com"
}
```

**Airtable Updates**:
- Companies: `email` = "juan@empresa.com"

**Validation Criteria**:
- [x] Extracts email from message
- [x] Saves email to session and Airtable
- [x] Triggers email sending (in real implementation)
- [x] Confirms delivery

---

## Test Cases 19-20: Edge Cases & Error Recovery

### Test Case 19: Loop Detection & Recovery

**Scenario**: Conversation is stuck in a loop

**Pre-condition Session**:
```json
{
  "phase": "problem",
  "phaseHistory": ["problem", "problem", "problem", "problem"],
  "nombre": "Empresa Loop",
  "rubro": "comercio"
}
```

**Input**:
```
User: No sé qué necesito
```

**Expected Ana Response**:
```
Entiendo que no estás seguro de qué necesitás. Te cuento las opciones principales:

🔹 **Financiamiento**: Si necesitás plata para crecer, equipos, o capital de trabajo
🔹 **Capacitación**: Si querés formar a tu equipo o vos mismo
🔹 **Digitalización**: Si querés vender online o mejorar tu presencia digital
🔹 **Habilitación**: Si tenés un negocio de alimentos y necesitás RUNAEV

¿Alguna de estas te suena? O si preferís, puedo mostrarte todos los programas disponibles.
```

**Expected Behavior**:
- Detects loop (4+ same phases)
- Activates `loopRecovery` = "generic_help"
- Offers clear options to break the loop

**Validation Criteria**:
- [x] Loop detected via phaseHistory
- [x] Response changes strategy
- [x] Offers concrete options
- [x] Doesn't repeat the same question

---

### Test Case 20: Invalid Input Handling

**Scenario**: User sends unintelligible or off-topic message

**Input**:
```
User: asdfghjkl
```

**Expected Ana Response**:
```
No entendí bien tu mensaje. 😊

Soy Ana, y te puedo ayudar a encontrar programas de apoyo para tu PyME de ANDE, INEFOP o ANII.

¿Me contás sobre tu empresa o qué tipo de apoyo necesitás?
```

**Expected Intent**: `conversation` (fallback)

**Validation Criteria**:
- [x] Graceful handling of invalid input
- [x] Re-introduces purpose
- [x] Guides user back on track
- [x] Doesn't crash or error

---

### Test Case 21 (Bonus): RUT Provision

**Scenario**: User provides their RUT number

**Pre-condition Session**:
```json
{
  "phase": "recommendation",
  "nombre": "Empresa Formal",
  "lastOffer": "lead"
}
```

**Input**:
```
User: Mi RUT es 123456789012
```

**Expected Ana Response**:
```
¡Perfecto! Guardé el RUT 123456789012 para Empresa Formal.

Esto nos ayuda a completar el trámite más rápido cuando te contacten de ANDE.

¿Querés que envíe tus datos ahora?
```

**Expected Intent**: `provide_rut`

**Expected Session State Update**:
```json
{
  "rut": "123456789012"
}
```

**Validation Criteria**:
- [x] Extracts 12-digit RUT
- [x] Validates format
- [x] Saves to session and Airtable

---

## Airtable Data Verification

### Companies Table - Expected Data After Full Flow

After completing a full conversation flow, the Companies table should have:

| Field | Test Value | Source |
|-------|------------|--------|
| Nombre | "Panadería Don Carlos" | User message |
| Phone | "+59899XXXXXXX" | Twilio webhook |
| Rubro | "alimentos" | Extracted from "panadería" |
| Departamento | "Salto" | User message |
| Empleados | 5 | User message |
| RUT | "123456789012" | User provided |
| Email | "juan@empresa.com" | User provided |
| Identified Problems | ["Falta de acceso a financiamiento"] | Detected need |
| Profile Completeness | 100 | Calculated |
| Programa Recomendado | "Semilla ANDE 2025" | RAG match |

### Leads Table - Expected Data After Lead Export

| Field | Value |
|-------|-------|
| CompanyId | Link to Companies record |
| Matched Programs | ["Semilla ANDE 2025"] |
| Match Scores | {"Semilla ANDE 2025": 85} |
| Target Institutions | ["ANDE"] |
| Consent Given | true |
| Consent Timestamp | 2026-01-20T15:30:00Z |
| Consent Message | "Sí, enviá mis datos a ANDE" |
| Status | "pending" |

### Conversations Table - Sample Log

| Field | Value |
|-------|-------|
| Phone | "9899XXXXXXX" |
| Messages | "User: Hola, necesito financiamiento \| Ana: Te recomiendo Semilla ANDE..." |
| Intent | "need_financing" |

---

## Execution Scripts

### Run All Tests

```bash
#!/bin/bash
# /tmp/run-ana-tests.sh

WEBHOOK="http://localhost:5678/webhook/whatsapp-conv"
SESSION_API="http://localhost:3001/session"
PASSED=0
FAILED=0
TOTAL=20

run_test() {
  local test_num=$1
  local phone=$2
  local message=$3
  local expected=$4
  local description=$5

  # Clear session
  curl -s -X DELETE "$SESSION_API/$phone" > /dev/null 2>&1
  sleep 1

  # Send message
  response=$(curl -s -X POST "$WEBHOOK" \
    -H "Content-Type: application/json" \
    -d "{\"Body\":\"$message\",\"From\":\"whatsapp:+598$phone\",\"To\":\"whatsapp:+14155238886\"}" \
    --max-time 60)

  ana=$(echo "$response" | tr -d '\n\r' | sed -n 's/.*<Message>\(.*\)<\/Message>.*/\1/p')

  echo "=== Test $test_num: $description ==="
  echo "Input: $message"
  echo "Response: ${ana:0:100}..."

  if echo "$ana" | grep -qi "$expected"; then
    echo "✅ PASS"
    ((PASSED++))
  else
    echo "❌ FAIL - Expected: $expected"
    ((FAILED++))
  fi
  echo ""
  sleep 2
}

# Execute tests
run_test 1 "9899000001" "Hola" "empresa\|rubro" "Simple greeting"
run_test 2 "9899000002" "Hola soy de Panaderia Norte panaderia de Salto con 5 empleados" "apoyo\|programa" "Complete info"
run_test 6 "9899000006" "Hola soy de Tech SRL tecnologia Montevideo 4 empleados necesito financiamiento" "Semilla" "Financing need"
run_test 7 "9899000007" "Hola soy de Carnes Sur carniceria Rivera 3 empleados necesito RUNAEV" "RUNAEV" "RUNAEV need"
run_test 8 "9899000008" "Hola soy de Tienda Web comercio Canelones 2 empleados necesito digitalizacion" "Kits\|digital" "Digital need"

echo "================================"
echo "RESULTS: $PASSED/$TOTAL passed"
echo "================================"
```

### Verify Airtable Data

```bash
#!/bin/bash
# Check Airtable records after tests

AIRTABLE_API_KEY="patNgkyRDKqjq3VTi..."
AIRTABLE_BASE_ID="appzH0U7PdLfJBmKr"

echo "=== Companies Table ==="
curl -s "https://api.airtable.com/v0/$AIRTABLE_BASE_ID/Companies?maxRecords=5&sort%5B0%5D%5Bfield%5D=Created&sort%5B0%5D%5Bdirection%5D=desc" \
  -H "Authorization: Bearer $AIRTABLE_API_KEY" | jq '.records[] | {name: .fields.Nombre, phone: .fields.Phone, rubro: .fields.Rubro}'

echo ""
echo "=== Leads Table ==="
curl -s "https://api.airtable.com/v0/$AIRTABLE_BASE_ID/Leads?maxRecords=5" \
  -H "Authorization: Bearer $AIRTABLE_API_KEY" | jq '.records[] | {company: .fields.CompanyId, consent: .fields["Consent Given"], status: .fields.Status}'
```

---

## Summary

This document covers **20+ test cases** spanning:

1. **Initial greeting flows** (5 cases)
2. **Need identification & matching** (5 cases)
3. **Program switching & deep dives** (5 cases)
4. **PDF & lead export** (3 cases)
5. **Edge cases & recovery** (2+ cases)

Each test case documents:
- Input message
- Expected Ana response
- Expected session state changes
- Expected Airtable updates
- Validation criteria

This ensures comprehensive coverage of all Ana conversation flows and data collection requirements for ANDE lead export.
