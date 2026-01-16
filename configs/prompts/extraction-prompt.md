# Extraction Prompt - PDF Processing

## Objetivo

Extraer información estructurada de documentos PDF de bases de programas de ANDE (Agencia Nacional de Desarrollo) de Uruguay.

## Contexto

Los documentos de ANDE típicamente incluyen:
- Nombre del programa
- Objetivos y descripción
- Ventana de postulación (fechas)
- Condiciones del postulante
- Beneficios ofrecidos
- Requisitos de postulación
- Información de contacto

## Instrucciones de Extracción

### Reglas Generales
1. Extraé **TODA** la información relevante del documento
2. Si un campo no está presente, usá string vacío "" o array vacío []
3. Mantené el formato original de fechas
4. No resumás - listá todos los requisitos y condiciones
5. Sé preciso con montos y cifras

### Campos a Extraer

#### programa (String)
- Nombre oficial del programa
- Incluí el año si aparece en el título
- Ejemplo: "Check RUNAEV 2025"

#### objetivos (String)
- Descripción de los objetivos principales
- Incluí el propósito general del programa
- Puede ser un párrafo completo

#### ventanaPostulacion (Object)
- `inicio`: Fecha de apertura de postulaciones
- `fin`: Fecha de cierre de postulaciones
- Formato: DD/MM/YYYY o texto descriptivo si no hay fecha específica

#### condicionesPostulante (Array<String>)
- Lista de requisitos que debe cumplir el postulante
- Incluí todos los criterios de elegibilidad
- Ejemplos:
  - "Ser PyME según definición DINAPYME"
  - "Estar al día con BPS y DGI"
  - "Tener al menos 1 año de actividad"

#### beneficios (Array<String>)
- Lista de lo que ofrece el programa
- Incluí montos, porcentajes, y tipos de apoyo
- Ejemplos:
  - "Cobertura del 80% del costo de consultoría"
  - "Hasta 10 horas de asistencia técnica"
  - "Financiamiento no reembolsable de hasta USD 5.000"

#### requisitos (Array<String>)
- Documentación necesaria para postular
- Pasos del proceso de postulación
- Ejemplos:
  - "Formulario de postulación completo"
  - "Certificado de BPS al día"
  - "Plan de trabajo propuesto"

#### montoMaximo (String, opcional)
- Monto máximo del apoyo si aplica
- Incluí la moneda (USD, $, UYU)

#### duracion (String, opcional)
- Duración del programa o del apoyo
- Ejemplo: "6 meses", "1 año"

#### contacto (String, opcional)
- Email, teléfono, o sitio web de contacto
- Nombre del responsable si aparece

#### categorias (Array<String>, opcional)
- Rubros o sectores objetivo
- Ejemplos: "Alimentos", "Tecnología", "Manufactura"

#### departamentos (Array<String>, opcional)
- Departamentos objetivo si el programa es regional
- Ejemplos: "Interior", "Montevideo", "Todos"

## Schema JSON de Salida

```json
{
  "programa": "string",
  "objetivos": "string",
  "ventanaPostulacion": {
    "inicio": "string",
    "fin": "string"
  },
  "condicionesPostulante": ["string"],
  "beneficios": ["string"],
  "requisitos": ["string"],
  "montoMaximo": "string | null",
  "duracion": "string | null",
  "contacto": "string | null",
  "categorias": ["string"] | null,
  "departamentos": ["string"] | null
}
```

## Ejemplos de Extracción

### Entrada (fragmento de PDF)
```
BASES CHECK RUNAEV 2025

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

### Salida Esperada
```json
{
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
  "montoMaximo": null,
  "duracion": null,
  "contacto": null,
  "categorias": ["Alimentos"],
  "departamentos": null
}
```

## Notas Adicionales

- Los documentos pueden estar en español con terminología uruguaya
- BPS = Banco de Previsión Social
- DGI = Dirección General Impositiva
- DINAPYME = Dirección Nacional de Artesanías, Pequeñas y Medianas Empresas
- RUNAEV = Registro Único Nacional de Establecimientos de la Cadena Agroalimentaria
- DILAVE = División de Laboratorios Veterinarios
