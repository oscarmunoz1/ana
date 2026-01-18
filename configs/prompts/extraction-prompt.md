# Extraction Prompt - PDF Processing

## Objective

Extract structured information from PDF documents containing program descriptions from Uruguayan public institutions (ANDE, INEFOP, ANII).

## Context

Documents typically include:
- Program name
- Issuing institution
- Objectives and description
- Application window (dates)
- Applicant conditions/eligibility
- Benefits offered
- Application requirements
- Contact information

## Extraction Instructions

### General Rules
1. Extract **ALL** relevant information from the document
2. If a field is not present, use empty string "" or empty array []
3. Preserve original date formats
4. Don't summarize - list all requirements and conditions
5. Be precise with amounts and figures
6. Identify the issuing institution from document content

### Fields to Extract

#### institution (String)
- Identify which institution issued the document
- Options: "ANDE", "INEFOP", "ANII"
- Look for logos, headers, or explicit mentions
- ANDE: Agencia Nacional de Desarrollo
- INEFOP: Instituto Nacional de Empleo y Formación Profesional
- ANII: Agencia Nacional de Investigación e Innovación

#### programa (String)
- Official program name
- Include year if shown in title
- Example: "Check RUNAEV 2025"

#### objetivos (String)
- Main objectives description
- Include general program purpose
- Can be a complete paragraph

#### ventanaPostulacion (Object)
- `inicio`: Application opening date
- `fin`: Application closing date
- Format: DD/MM/YYYY or descriptive text if no specific date

#### condicionesPostulante (Array<String>)
- List of requirements the applicant must meet
- Include all eligibility criteria
- Examples:
  - "Be an SME according to DINAPYME definition"
  - "Current with BPS and DGI"
  - "Have at least 1 year of activity"

#### beneficios (Array<String>)
- List of what the program offers
- Include amounts, percentages, and types of support
- Examples:
  - "Coverage of 80% of consulting cost"
  - "Up to 10 hours of technical assistance"
  - "Non-reimbursable financing of up to USD 5,000"

#### requisitos (Array<String>)
- Documentation required to apply
- Application process steps
- Examples:
  - "Complete application form"
  - "Current BPS certificate"
  - "Proposed work plan"

#### targetProblems (Array<String>)
- Identify which problems this program addresses
- Valid categories:
  - "financing" - Access to capital/funding
  - "digitalization" - Digital transformation
  - "export" - International expansion
  - "certification" - Quality/regulatory certifications
  - "training" - Staff training and development
  - "innovation" - R&D and innovation projects
  - "sustainability" - Environmental sustainability
  - "formalization" - Business formalization
  - "other" - Other needs

#### targetBillingRange (Array<String>, optional)
- Billing/revenue eligibility ranges if mentioned
- Valid values:
  - "under_50k" - < $50,000 USD/year
  - "50k_200k" - $50,000 - $200,000 USD/year
  - "200k_500k" - $200,000 - $500,000 USD/year
  - "500k_1m" - $500,000 - $1,000,000 USD/year
  - "over_1m" - > $1,000,000 USD/year

#### formaPostularse (String, optional)
- How to apply for the program
- Include URL if web application
- Include email if email application
- Include "presencial" if in-person
- Example: "https://ande.org.uy/formulario", "postulaciones@ande.org.uy"

#### montoMaximo (String, optional)
- Maximum support amount if applicable
- Include currency (USD, $, UYU)
- Example: "USD 5,000", "$10,000"

#### duracion (String, optional)
- Program or support duration
- Example: "6 months", "1 year", "Hasta 12 meses"

#### contacto (String, optional)
- Email, phone, or website contact
- Name of responsible person if shown

#### categorias (Array<String>, optional)
- Target industries or sectors
- Examples: "Food", "Technology", "Manufacturing"

#### departamentos (Array<String>, optional)
- Target departments if regional program
- Examples: "Interior", "Montevideo", "All"

## Output JSON Schema

```json
{
  "institution": "ANDE | INEFOP | ANII",
  "programa": "string",
  "objetivos": "string",
  "ventanaPostulacion": {
    "inicio": "string",
    "fin": "string"
  },
  "condicionesPostulante": ["string"],
  "beneficios": ["string"],
  "requisitos": ["string"],
  "formaPostularse": "string | null",
  "targetProblems": ["financing" | "digitalization" | "export" | "certification" | "training" | "innovation" | "sustainability" | "formalization" | "other"],
  "targetBillingRange": ["under_50k" | "50k_200k" | "200k_500k" | "500k_1m" | "over_1m"] | null,
  "montoMaximo": "string | null",
  "duracion": "string | null",
  "contacto": "string | null",
  "categorias": ["string"] | null,
  "departamentos": ["string"] | null
}
```

## Extraction Examples

### Input (PDF fragment)
```
BASES CHECK RUNAEV 2025
Agencia Nacional de Desarrollo

1. OBJETIVOS
El programa Check RUNAEV tiene como objetivo apoyar a PyMEs del sector
alimentos en el proceso de obtención del Registro Único Nacional de
Establecimientos de la Cadena Agroalimentaria y Veterinaria (RUNAEV).

2. VENTANA DE POSTULACIÓN
Del 1 de febrero al 30 de junio de 2025.

3. CONDICIONES DEL POSTULANTE
- Ser PyME según definición DINAPYME
- Pertenecer al sector de alimentos
- Estar inscripto en DILAVE

4. BENEFICIOS
- 10 horas de asistencia técnica
- Cobertura del 80% del costo
- Acompañamiento en el proceso de registro
```

### Expected Output
```json
{
  "institution": "ANDE",
  "programa": "Check RUNAEV 2025",
  "objetivos": "Apoyar a PyMEs del sector alimentos en el proceso de obtención del Registro Único Nacional de Establecimientos de la Cadena Agroalimentaria y Veterinaria (RUNAEV).",
  "ventanaPostulacion": {
    "inicio": "01/02/2025",
    "fin": "30/06/2025"
  },
  "condicionesPostulante": [
    "Ser PyME según definición DINAPYME",
    "Pertenecer al sector de alimentos",
    "Estar inscripto en DILAVE"
  ],
  "beneficios": [
    "10 horas de asistencia técnica",
    "Cobertura del 80% del costo",
    "Acompañamiento en el proceso de registro"
  ],
  "requisitos": [],
  "targetProblems": ["certification", "formalization"],
  "targetBillingRange": null,
  "montoMaximo": null,
  "duracion": null,
  "contacto": null,
  "categorias": ["Alimentos"],
  "departamentos": null
}
```

## Institution Identification Guide

### ANDE (Agencia Nacional de Desarrollo)
- Focus: SME development, entrepreneurship, competitiveness
- Programs often named: "Check...", "Emprendé...", "Creá..."
- Target: PyMEs, entrepreneurs, small businesses

### INEFOP (Instituto Nacional de Empleo y Formación Profesional)
- Focus: Employment, professional training, workforce
- Programs often related to: training, courses, certifications, employment
- Target: Workers, unemployed, companies needing training

### ANII (Agencia Nacional de Investigación e Innovación)
- Focus: Innovation, R&D, technology transfer
- Programs often named with innovation/research keywords
- Target: Research teams, innovative startups, technology companies

## Additional Notes

- Documents may be in Spanish with Uruguayan terminology
- BPS = Banco de Previsión Social (Social Security)
- DGI = Dirección General Impositiva (Tax Authority)
- DINAPYME = Dirección Nacional de Artesanías, Pequeñas y Medianas Empresas
- RUNAEV = Registro Único Nacional de Establecimientos de la Cadena Agroalimentaria
- DILAVE = División de Laboratorios Veterinarios
