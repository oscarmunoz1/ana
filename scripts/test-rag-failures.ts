import { Pinecone } from '@pinecone-database/pinecone';
import OpenAI from 'openai';

const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY! });
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY! });
const index = pc.index('ana-programs');

interface TestCase {
  name: string;
  query: string;
  expected: string;
  userProblems: string[];
  problematicaText: string;
  companyProfile: {
    antiguedad: number;
    empleados: number;
    facturacion: number;
    rubro: string;
    isPreBusiness?: boolean;
  };
}

const testCases: TestCase[] = [
  {
    name: 'Chat 1: Don Cacho Tambo',
    query: 'Tambo. Rubro: agro. Ubicacion: Rivera. Empleados: 3. Antiguedad: 2 años. Necesidad: financiamiento para maquinaria',
    expected: 'Semilla ANDE 2025',
    userProblems: ['FINANCIAMIENTO'],
    problematicaText: 'precisamos plata para comprar unas maquinas',
    companyProfile: { antiguedad: 2, empleados: 3, facturacion: 720000, rubro: 'agro tambo' }
  },
  {
    name: 'Chat 4: Quesos del Sur (Sustainability)',
    query: 'Quesería artesanal. Rubro: alimentos. Ubicacion: Colonia. Empleados: 15. Antiguedad: 10 años. Necesidad: SOSTENIBILIDAD',
    expected: 'Oportunidades Circulares',
    userProblems: ['SOSTENIBILIDAD'],
    problematicaText: 'queremos aprovechar el suero del queso que tiramos y ser más sustentables',
    companyProfile: { antiguedad: 10, empleados: 15, facturacion: 4800000, rubro: 'queseria alimentos' }
  },
  {
    name: 'Chat 6: AgroTech UY (Tech Startup)',
    query: 'Startup agritech sensores ganado. Rubro: tecnologia agro. Ubicacion: Maldonado. Empleados: 4. Antiguedad: 1 año. Necesidad: financiamiento innovación',
    expected: 'APOYO A EMPRENDIMIENTOS INNOVADORES',
    userProblems: ['FINANCIAMIENTO', 'INNOVACION'],
    problematicaText: 'financiamiento para desarrollar el producto y hacer las primeras ventas',
    companyProfile: { antiguedad: 1, empleados: 4, facturacion: 480000, rubro: 'tecnologia sensor startup agro' }
  },
  {
    name: 'Chat 7: Cítricos del Litoral (Blockchain)',
    query: 'Empacadora cítricos. Rubro: agro alimentos. Tamano: mediana empresa (45 empleados). Antiguedad: empresa consolidada (20 años). Necesidades: INNOVACION, EXPORTACION. innovacion investigacion desarrollo I+D blockchain trazabilidad implementar proyecto innovador exportacion comercio exterior europa',
    expected: 'Implementación de la Innovación',
    userProblems: ['INNOVACION', 'EXPORTACION'],
    problematicaText: 'implementar un sistema de trazabilidad nuevo con blockchain para exportar a Europa',
    companyProfile: { antiguedad: 20, empleados: 45, facturacion: 36000000, rubro: 'agro citricos empacadora' }
  },
  {
    name: 'Chat 8: Carnicería El Gaucho (Training)',
    query: 'Carnicería. Rubro: alimentos. Empleados: 6. Antiguedad: 15 años. Necesidad: capacitación manipulación alimentos',
    expected: 'Apoyos a Empresas',
    userProblems: ['CAPACITACION'],
    problematicaText: 'capacitar a los gurises en manipulación de alimentos y atención al cliente',
    companyProfile: { antiguedad: 15, empleados: 6, facturacion: 1440000, rubro: 'carniceria alimentos' }
  },
  {
    name: 'Chat 17: Cerveza Idea (VIN)',
    query: 'Idea de negocio cerveza artesanal. Rubro: alimentos bebidas. Ubicacion: Río Negro. Pre-business.',
    expected: 'Validación de Ideas de Negocio (VIN)',
    userProblems: [],
    problematicaText: 'queremos hacer cerveza artesanal pero no sabemos si da, necesitamos validar la idea antes de invertir',
    companyProfile: { antiguedad: 0, empleados: 3, facturacion: 0, rubro: 'cerveza alimentos bebidas', isPreBusiness: true }
  },
  {
    name: 'Chat 18: MateApp (RUNAEV)',
    query: 'App delivery comida. Rubro: tecnologia. Empleados: 2. Antiguedad: 1.5 años. Registrados en RUNAEV.',
    expected: 'Asistencia Técnica RUNAEV',
    userProblems: ['HABILITACION'],
    problematicaText: 'estamos registrados en el RUNAEV y necesitamos asistencia técnica para mejorar el modelo de negocio',
    companyProfile: { antiguedad: 1.5, empleados: 2, facturacion: 360000, rubro: 'app tecnologia delivery comida' }
  }
];

async function testCase(tc: TestCase) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`TEST: ${tc.name}`);
  console.log(`Expected: ${tc.expected}`);
  console.log(`${'='.repeat(60)}`);

  // Get embedding
  const embResponse = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: tc.query
  });
  const embedding = embResponse.data[0].embedding;

  // Query Pinecone with increased topK
  const results = await index.query({
    vector: embedding,
    topK: 12,
    includeMetadata: true
  });

  console.log('\nRAW PINECONE SCORES:');
  for (const m of results.matches || []) {
    const meta = m.metadata as any;
    console.log(`  ${(m.score! * 100).toFixed(1).padStart(4)}% - ${meta.programa}`);
  }

  // Simulate Process Results scoring
  const { companyProfile, userProblems, problematicaText } = tc;

  console.log(`\nCompany: antiguedad=${companyProfile.antiguedad}, empleados=${companyProfile.empleados}, rubro=${companyProfile.rubro}`);
  console.log(`User problems: ${userProblems.join(', ') || '(none)'}`);
  console.log(`isPreBusiness: ${companyProfile.isPreBusiness || false}`);

  console.log('\nADJUSTED SCORES:');

  const scored = (results.matches || []).map(m => {
    const meta = m.metadata as any;
    const programName = meta.programa || 'Unknown';
    const programProblems = meta.targetProblems || [];
    const overlapping = programProblems.filter((p: string) => userProblems.includes(p));
    let adjustedScore = m.score || 0;
    const adjustments: string[] = [];

    // Problem match bonus
    adjustedScore += overlapping.length * 0.15;
    if (overlapping.length > 0) adjustments.push(`+${(overlapping.length * 0.15).toFixed(2)} problem overlap`);

    // Zero overlap penalty
    if (userProblems.length > 0 && overlapping.length === 0) {
      adjustedScore -= 0.4;
      adjustments.push('-0.40 no overlap');
    }

    // Lowercase for all string matching
    const probTextLower = problematicaText.toLowerCase();

    // VIN boost
    const isVIN = programName.toLowerCase().includes('vin') || programName.toLowerCase().includes('validaci');
    const needsValidation = probTextLower.includes('viable') || probTextLower.includes('validar') ||
                            probTextLower.includes('idea') || probTextLower.includes('si da');
    if (isVIN && (companyProfile.isPreBusiness || needsValidation)) {
      adjustedScore += 0.6;
      adjustments.push('+0.60 VIN BOOST');
    }

    // Oportunidades Circulares boost
    const isOportunidadesCirculares = programName.toLowerCase().includes('circular') || programName.toLowerCase().includes('oportunidades');
    const isSustainability = probTextLower.includes('sustentab') || probTextLower.includes('circular') ||
                             probTextLower.includes('residuo') || probTextLower.includes('aprovech');
    if (isSustainability) {
      if (isOportunidadesCirculares) {
        adjustedScore += 0.5;
        adjustments.push('+0.50 CIRCULAR BOOST');
      } else if (!programName.includes('Innovaci') && !programProblems.includes('SOSTENIBILIDAD')) {
        adjustedScore -= 0.15;
        adjustments.push('-0.15 sustainability mismatch');
      }
    }

    // RUNAEV explicit mention
    if (programName.includes('RUNAEV')) {
      const isRunaevMentioned = probTextLower.includes('runaev') || probTextLower.includes('registrado');
      if (isRunaevMentioned) {
        adjustedScore += 0.55;
        adjustments.push('+0.55 RUNAEV explicit');
      } else {
        const needsHabilitacion = probTextLower.includes('habilita') || probTextLower.includes('bromatolog');
        if (!needsHabilitacion) {
          adjustedScore -= 0.25;
          adjustments.push('-0.25 RUNAEV not habilitacion');
        }
      }
      // Pre-business penalty
      if (companyProfile.isPreBusiness) {
        adjustedScore -= 0.35;
        adjustments.push('-0.35 RUNAEV pre-business');
      }
    }

    // CAPACITACION - boost INEFOP
    const institution = meta.institution || meta.institucion || '';
    if (userProblems.includes('CAPACITACION') && programProblems.includes('CAPACITACION')) {
      if (institution === 'INEFOP') {
        adjustedScore += 0.1;
        adjustments.push('+0.10 INEFOP capacitacion');
      }
    }

    // Tech startup boost for ANII Emprendimientos
    const isEmprendimientosInnovadores = programName.toLowerCase().includes('emprendimiento') && programName.toLowerCase().includes('innovador');
    const isTechStartup = companyProfile.rubro.includes('tech') || companyProfile.rubro.includes('startup') ||
                          companyProfile.rubro.includes('sensor') || companyProfile.rubro.includes('app');
    if (isEmprendimientosInnovadores && isTechStartup && companyProfile.antiguedad <= 3) {
      adjustedScore += 0.2;
      adjustments.push('+0.20 tech startup');
    }

    // Implementación boost for established + concrete project
    const isImplementacion = programName.toLowerCase().includes('implementaci') && programName.toLowerCase().includes('innovaci');
    const hasConcreteProject = probTextLower.includes('blockchain') || probTextLower.includes('trazabilidad') ||
                               probTextLower.includes('sistema nuevo') || probTextLower.includes('implementar');
    const hasInnovationNeed = userProblems.includes('INNOVACION') || userProblems.includes('EXPORTACION');
    if (isImplementacion && hasConcreteProject && companyProfile.antiguedad >= 5) {
      adjustedScore += 0.45; // Increased for established + concrete
      adjustments.push('+0.45 implementacion project');
    } else if (isImplementacion && hasInnovationNeed && companyProfile.antiguedad >= 5) {
      adjustedScore += 0.25;
      adjustments.push('+0.25 implementacion innovation need');
    }

    // Penalize Oportunidades Circulares when need is NOT sustainability
    if (isOportunidadesCirculares && !isSustainability && hasInnovationNeed) {
      adjustedScore -= 0.35;
      adjustments.push('-0.35 Circulares wrong match');
    }

    // Kits Digitales scope penalty
    const isSmallScopeProgram = programName === 'Kits Digitales';
    const isLargeCompany = companyProfile.empleados >= 20 || companyProfile.facturacion >= 10000000;
    const hasMultipleNeeds = userProblems.length >= 3;
    const isComplexNeed = problematicaText.includes('blockchain') || problematicaText.includes('trazabilidad');
    if (isSmallScopeProgram && (isLargeCompany || isComplexNeed)) {
      adjustedScore -= 0.3;
      adjustments.push('-0.30 Kits scope mismatch');
    }

    // Semilla boost for early stage
    const isSemilla = programName.toLowerCase().includes('semilla');
    const isEarlyStage = companyProfile.antiguedad <= 3 && companyProfile.empleados <= 10;
    if (isSemilla && isEarlyStage && userProblems.includes('FINANCIAMIENTO')) {
      adjustedScore += 0.15;
      adjustments.push('+0.15 Semilla early stage');
    }

    adjustedScore = Math.max(0, Math.min(1, adjustedScore));

    return { programName, rawScore: m.score!, adjustedScore, adjustments, institution };
  });

  scored.sort((a, b) => b.adjustedScore - a.adjustedScore);

  for (const s of scored) {
    const matchScore = Math.round(s.adjustedScore * 100);
    const isExpected = tc.expected.toLowerCase().includes(s.programName.toLowerCase().split(' ')[0]) ||
                       s.programName.toLowerCase().includes(tc.expected.toLowerCase().split(' ')[0]);
    const marker = isExpected ? '★' : ' ';
    console.log(`${marker} ${matchScore.toString().padStart(3)}% - ${s.programName} [raw: ${(s.rawScore * 100).toFixed(0)}%] ${s.adjustments.join(', ')}`);
  }

  const winner = scored[0];
  const isPass = tc.expected.toLowerCase().includes(winner.programName.toLowerCase().split(' ')[0]) ||
                 winner.programName.toLowerCase().includes(tc.expected.toLowerCase().split(' ')[0]);
  console.log(`\n>>> RESULT: ${isPass ? 'PASS ✓' : 'FAIL ✗'} - Got: ${winner.programName}`);
}

async function main() {
  for (const tc of testCases) {
    await testCase(tc);
  }
}

main().catch(console.error);
