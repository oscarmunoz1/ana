import { Pinecone } from '@pinecone-database/pinecone';
import OpenAI from 'openai';

const pinecone = new Pinecone({ apiKey: process.env.PINECONE_API_KEY! });
const index = pinecone.index(process.env.PINECONE_INDEX_NAME || 'ana-programs');
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// Eligibility data keyed by keywords that match program names
const eligibilityData: Record<string, any> = {
  'Semilla': {
    maxAntiguedad: 3,           // Menos de 36 meses = 3 years
    targetAudience: 'Emprendimientos nuevos (menos de 3 años)',
    maxEmpleados: 10,
    maxFacturacionAnual: 3200000,
    minFacturacionAnual: 0,
    targetProblems: ['FINANCIAMIENTO', 'INNOVACION', 'MENTORIA']
  },
  'RUNAEV': {
    maxAntiguedad: 999,
    targetAudience: 'PyMEs establecidas de cualquier antigüedad',
    maxEmpleados: 99,
    maxFacturacionAnual: 999999999,
    minFacturacionAnual: 0,
    targetProblems: ['FINANCIAMIENTO', 'CAPACITACION', 'EXPORTACION', 'CERTIFICACION']
  },
  'Kits': {
    maxAntiguedad: 999,
    targetAudience: 'MiPyMEs que buscan digitalización',
    maxEmpleados: 99,
    maxFacturacionAnual: 999999999,
    minFacturacionAnual: 0,
    targetProblems: ['DIGITALIZACION']
  },
  'EMPRENDIMIENTOS INNOVADORES': {
    maxAntiguedad: 999,
    targetAudience: 'Emprendimientos innovadores de cualquier antigüedad',
    maxEmpleados: 99,
    maxFacturacionAnual: 999999999,
    minFacturacionAnual: 0,
    targetProblems: ['FINANCIAMIENTO', 'INNOVACION']
  },
  'Orestes Fiandra': {
    maxAntiguedad: 999,
    targetAudience: 'Empresas innovadoras medianas-grandes (USD 500K-4M facturación)',
    maxEmpleados: 999,
    maxFacturacionAnual: 176000000,  // 4M USD * 44 UYU/USD
    minFacturacionAnual: 22000000,   // 500K USD * 44 UYU/USD — CRITICAL minimum
    targetProblems: ['FINANCIAMIENTO', 'INNOVACION', 'EXPANSION']
  },
  'Validación de Ideas': {
    maxAntiguedad: 1,
    targetAudience: 'Ideas de negocio en etapa de validación',
    maxEmpleados: 10,
    maxFacturacionAnual: 999999999,
    minFacturacionAnual: 0,
    targetProblems: ['INNOVACION', 'FINANCIAMIENTO']
  },
  'Redes Empresariales': {
    maxAntiguedad: 999,
    targetAudience: 'Grupos de 5-20 empresas formando redes',
    maxEmpleados: 99,
    maxFacturacionAnual: 999999999,
    minFacturacionAnual: 0,
    targetProblems: ['COMERCIALIZACION', 'EXPANSION', 'CAPACITACION']
  },
  'Oportunidades Circulares': {
    maxAntiguedad: 999,
    targetAudience: 'Empresas implementando economía circular o bioeconomía',
    maxEmpleados: 999,
    maxFacturacionAnual: 999999999,
    minFacturacionAnual: 0,
    targetProblems: ['INNOVACION', 'SOSTENIBILIDAD']
  },
  'Herramientas para la innovación': {
    maxAntiguedad: 999,
    targetAudience: 'Empresas incorporando herramientas de gestión de innovación',
    maxEmpleados: 999,
    maxFacturacionAnual: 999999999,
    minFacturacionAnual: 0,
    targetProblems: ['INNOVACION', 'CAPACITACION']
  },
  'Implementación de la Innovación': {
    maxAntiguedad: 999,
    targetAudience: 'Empresas con proyectos concretos de innovación',
    maxEmpleados: 999,
    maxFacturacionAnual: 999999999,
    minFacturacionAnual: 0,
    targetProblems: ['INNOVACION', 'EXPORTACION', 'EXPANSION']
  },
  'Apoyos a Empresas': {
    maxAntiguedad: 999,
    targetAudience: 'Empresas que necesitan capacitación profesional',
    maxEmpleados: 999,
    maxFacturacionAnual: 999999999,
    minFacturacionAnual: 0,
    targetProblems: ['CAPACITACION']
  },
  'Respuestas Innovadoras': {
    maxAntiguedad: 999,
    targetAudience: 'Organizaciones con proyectos innovadores de capacitación',
    maxEmpleados: 999,
    maxFacturacionAnual: 999999999,
    minFacturacionAnual: 0,
    targetProblems: ['CAPACITACION', 'INNOVACION']
  },
  'Demandas Institucionales': {
    maxAntiguedad: 999,
    targetAudience: 'Instituciones con demandas de capacitación para trabajadores',
    maxEmpleados: 999,
    maxFacturacionAnual: 999999999,
    minFacturacionAnual: 0,
    targetProblems: ['CAPACITACION']
  },
  'Patentamiento': {
    maxAntiguedad: 999,
    targetAudience: 'Empresas con invenciones patentables',
    maxEmpleados: 99,
    maxFacturacionAnual: 999999999,
    minFacturacionAnual: 0,
    targetProblems: ['PATENTES', 'PROPIEDAD_INTELECTUAL', 'INNOVACION']
  },
  'Salvavida': {
    maxAntiguedad: 999,
    targetAudience: 'Empresas con problemas de deuda',
    maxEmpleados: 19,
    maxFacturacionAnual: 999999999,
    minFacturacionAnual: 0,
    targetProblems: ['DEUDAS', 'REFINANCIAMIENTO', 'EDUCACION_FINANCIERA']
  }
};

async function main() {
  console.log('Querying Pinecone for all programs...\n');

  // Use a semantic query to find all programs
  const embeddingResp = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: 'programa apoyo PyME Uruguay financiamiento capacitación digitalización innovación'
  });

  const queryResponse = await index.query({
    vector: embeddingResp.data[0].embedding,
    topK: 20,
    includeMetadata: true
  });

  console.log('Found', queryResponse.matches?.length || 0, 'programs\n');

  for (const match of queryResponse.matches || []) {
    const programa = match.metadata?.programa as string;
    if (!programa) continue;

    // Find matching eligibility config by keyword
    let eligibility = null;
    let matchedKeyword = '';
    for (const [keyword, config] of Object.entries(eligibilityData)) {
      if (programa.toUpperCase().includes(keyword.toUpperCase())) {
        eligibility = config;
        matchedKeyword = keyword;
        break;
      }
    }

    if (!eligibility) {
      console.log('⚠️  No eligibility data for:', programa);
      continue;
    }

    const newMetadata = {
      ...match.metadata,
      maxAntiguedad: eligibility.maxAntiguedad,
      maxEmpleados: eligibility.maxEmpleados,
      maxFacturacionAnual: eligibility.maxFacturacionAnual,
      minFacturacionAnual: eligibility.minFacturacionAnual,
      targetAudience: eligibility.targetAudience,
      targetProblems: eligibility.targetProblems
    };

    await index.update({
      id: match.id,
      metadata: newMetadata
    });

    console.log('✅ Updated:', programa, `(matched: "${matchedKeyword}")`);
    console.log('   - maxAntiguedad:', eligibility.maxAntiguedad, 'years');
    console.log('   - maxEmpleados:', eligibility.maxEmpleados);
    console.log('   - maxFacturacionAnual:', eligibility.maxFacturacionAnual.toLocaleString());
    console.log('   - minFacturacionAnual:', eligibility.minFacturacionAnual.toLocaleString());
    console.log('');
  }

  console.log('✅ Done updating Pinecone vectors with eligibility metadata!');
}

main().catch(console.error);
