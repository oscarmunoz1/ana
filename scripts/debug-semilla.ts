import OpenAI from 'openai';
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const extractionPrompt = `Sos un clasificador semantico para Ana, asistente de PyMEs uruguayas.
Analiza el mensaje del usuario y clasifica su intencion.

=== DEFINICIONES DE INTENTS ===

**explore_programs**: El usuario quiere VER o CONOCER que programas existen, sin necesidad especifica.

**program_interest**: El usuario menciona un PROGRAMA ESPECIFICO por nombre. Ejemplos: "Semilla", "RUNAEV", "Kits Digitales"

**confirmation**: Confirma algo ofrecido (si, dale, ok, quiero).

**conversation**: Cualquier otro mensaje.

=== INSTRUCCIONES ===

1. Determina la INTENCION PRINCIPAL
2. Si menciona programa especifico -> intent: "program_interest", programRequested: "[nombre]"

Responde SOLO JSON valido:
{"entities":{},"intent":"conversation","programRequested":null,"isConfirmation":false,"isDecline":false}`;

async function test() {
  const testMessages = [
    'Me interesa el de Semilla',
    'Contame sobre Semilla',
    'El programa Semilla'
  ];

  for (const msg of testMessages) {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      temperature: 0,
      max_tokens: 300,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: extractionPrompt },
        { role: 'user', content: msg }
      ]
    });

    const result = JSON.parse(response.choices[0].message.content);
    console.log('Message:', msg);
    console.log('  intent:', result.intent);
    console.log('  programRequested:', result.programRequested);

    // Compute what the workflow would compute
    const programRequested = result.programRequested || null;
    const isProgramInterest = result.intent === 'program_interest' && Boolean(programRequested);
    console.log('  isProgramInterest:', isProgramInterest);

    // Simulate stored match from previous step
    const hasStoredRAG = true;
    const storedTopMatch = { programa: 'Asistencia Técnica RUNAEV' };

    let needsNewProgramSearch = false;
    if (isProgramInterest && hasStoredRAG && storedTopMatch) {
      const currentProgram = (storedTopMatch.programa || '').toLowerCase();
      const requestedLower = (programRequested || '').toLowerCase();
      const notSameCurrent = !currentProgram.includes(requestedLower);
      const notSameRequested = !requestedLower.includes(currentProgram.split(' ')[0].toLowerCase());
      console.log('  currentProgram:', currentProgram);
      console.log('  requestedLower:', requestedLower);
      console.log('  notSameCurrent:', notSameCurrent);
      console.log('  notSameRequested:', notSameRequested);
      if (notSameCurrent && notSameRequested) {
        needsNewProgramSearch = true;
      }
    }
    console.log('  needsNewProgramSearch:', needsNewProgramSearch);

    // Final calculation
    const shouldTriggerRAG = false; // not needed for this test
    const forceRAG = false;
    const needsNewRAG = ((shouldTriggerRAG || forceRAG) && !hasStoredRAG) || needsNewProgramSearch;
    const readyForRAG = Boolean(needsNewRAG);
    console.log('  needsNewRAG:', needsNewRAG);
    console.log('  readyForRAG:', readyForRAG);
    console.log('');
  }
}

test();
