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
    targetProblems: ['FINANCIAMIENTO', 'INNOVACION', 'MENTORIA']
  },
  'RUNAEV': {
    maxAntiguedad: 999,
    targetAudience: 'PyMEs establecidas de cualquier antigüedad',
    maxEmpleados: 99,
    maxFacturacionAnual: 999999999,
    targetProblems: ['FINANCIAMIENTO', 'CAPACITACION', 'EXPORTACION', 'CERTIFICACION']
  },
  'Kits': {
    maxAntiguedad: 999,
    targetAudience: 'MiPyMEs que buscan digitalización',
    maxEmpleados: 99,
    maxFacturacionAnual: 999999999,
    targetProblems: ['DIGITALIZACION']
  },
  'EMPRENDIMIENTOS INNOVADORES': {
    maxAntiguedad: 999,
    targetAudience: 'Emprendimientos innovadores de cualquier antigüedad',
    maxEmpleados: 99,
    maxFacturacionAnual: 999999999,
    targetProblems: ['FINANCIAMIENTO', 'INNOVACION']
  },
  'Patentamiento': {
    maxAntiguedad: 999,
    targetAudience: 'Empresas con invenciones patentables',
    maxEmpleados: 99,
    maxFacturacionAnual: 999999999,
    targetProblems: ['PATENTES', 'PROPIEDAD_INTELECTUAL', 'INNOVACION']
  },
  'Salvavida': {
    maxAntiguedad: 999,
    targetAudience: 'Empresas con problemas de deuda',
    maxEmpleados: 19,
    maxFacturacionAnual: 999999999,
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
    console.log('');
  }

  console.log('✅ Done updating Pinecone vectors with eligibility metadata!');
}

main().catch(console.error);
