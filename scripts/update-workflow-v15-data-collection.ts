/**
 * VERSION 15: Complete Data Collection Before RAG
 *
 * Fixes:
 * 1. Contact Name extraction bug - "soy" extracted instead of actual name
 * 2. RAG triggers too early - only needs nombre + rubro
 * 3. Now requires: nombre + rubro + (departamento OR empleados) + problems before RAG
 *
 * Goal: Collect complete company profile BEFORE searching for programs
 */

import * as fs from 'fs';

const workflowPath = 'workflows/whatsapp-conversational.workflow.json';
const workflow = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));

// ============================================
// 1. UPDATE "Parse & Extract" NODE
// ============================================
const parseNode = workflow.nodes.find((n: any) => n.id === 'parse');
if (parseNode) {
  let code = parseNode.parameters.jsCode;

  // === FIX 1: Contact Name extraction prompt ===
  // OLD: - contactName: Nombre de la persona de contacto (ej: "Soy Martin" -> "Martin")
  // NEW: Clearer instruction to NOT extract "soy"
  const oldContactNamePrompt = `- contactName: Nombre de la persona de contacto (ej: "Soy Martin" -> "Martin")`;
  const newContactNamePrompt = `- contactName: SOLO el nombre propio de la persona de contacto. NUNCA incluyas "soy", "me llamo", etc. Ejemplos: "Soy Juan" -> "Juan", "Me llamo María" -> "María", "Habla Pedro" -> "Pedro". Si solo dice "soy" sin nombre, dejá null.`;

  code = code.replace(oldContactNamePrompt, newContactNamePrompt);

  // === FIX 2: RAG trigger requires more fields ===
  // OLD: const shouldTriggerRAG = hasBasicInfo && (hasProblems || isExploring);
  // NEW: Require departamento OR empleados before RAG
  const oldRAGTrigger = `// RAG triggers with: (basic info + problem) OR (basic info + exploration)
const shouldTriggerRAG = hasBasicInfo && (hasProblems || isExploring);`;

  const newRAGTrigger = `// VERSION 15: Require MORE fields before RAG
// Need: nombre + rubro + (departamento OR empleados) + (problems OR exploration)
const hasCompanyProfile = hasBasicInfo && (entities.departamento || entities.empleados);
const shouldTriggerRAG = hasCompanyProfile && (hasProblems || isExploring);
console.log('[V15] hasBasicInfo:', hasBasicInfo, 'hasCompanyProfile:', hasCompanyProfile, 'hasProblems:', hasProblems, 'isExploring:', isExploring);`;

  code = code.replace(oldRAGTrigger, newRAGTrigger);

  // === FIX 3: Update phase logic to collect more data ===
  // The phase transition logic needs to explicitly ask for departamento/empleados
  const oldPhaseLogic = `if (shouldTriggerRAG && !hasStoredRAG) {
  // Either has problem OR is exploring - trigger RAG
  phase = isExploring ? 'exploration' : 'matching';
} else if (llmExtraction.intent === 'greeting' && !savedState.nombre) {
  phase = 'greeting';
} else if (!hasBasicInfo) {
  phase = 'basic_info';
} else if (!hasLocationOrStaff && !hasProblems && !isExploring) {
  phase = 'location_staff';
} else if (!hasProblems && !isExploring) {
  phase = 'problem';
} else if (hasStoredRAG) {
  phase = 'recommendation';
} else {
  phase = 'matching';
}`;

  const newPhaseLogic = `// VERSION 15: Stricter phase progression to collect complete profile
if (shouldTriggerRAG && !hasStoredRAG) {
  // Has complete profile + (problem OR exploring) - trigger RAG
  phase = isExploring ? 'exploration' : 'matching';
} else if (llmExtraction.intent === 'greeting' && !savedState.nombre) {
  phase = 'greeting';
} else if (!hasBasicInfo) {
  // Missing nombre OR rubro
  phase = 'basic_info';
} else if (!hasLocationOrStaff) {
  // Has nombre + rubro, but missing departamento AND empleados
  phase = 'location_staff';
} else if (!hasProblems && !isExploring) {
  // Has profile but no clear need yet
  phase = 'problem';
} else if (hasStoredRAG) {
  phase = 'recommendation';
} else if (!hasCompanyProfile) {
  // Edge case: has problems but incomplete profile - get more info first
  phase = 'location_staff';
} else {
  phase = 'matching';
}`;

  code = code.replace(oldPhaseLogic, newPhaseLogic);

  // Update version comment
  code = code.replace(
    '// Parse & Extract - VERSION 7: Program Inquiry Detection + Exploration Support',
    '// Parse & Extract - VERSION 15: Complete Data Collection Before RAG'
  );

  parseNode.parameters.jsCode = code;
  console.log('✅ Updated Parse & Extract node (VERSION 15)');
}

// ============================================
// 2. UPDATE "Build Prompt" NODE
// ============================================
const buildPromptNode = workflow.nodes.find((n: any) => n.id === 'prompt');
if (buildPromptNode) {
  let code = buildPromptNode.parameters.jsCode;

  // Update location_staff phase to be more explicit about what's needed
  const oldLocationStaff = `'location_staff': \`
🎯 FASE: UBICACIÓN Y PERSONAL

Objetivos:
1. Preguntá: ¿En qué departamento están ubicados y cuántas personas trabajan?
2. También preguntá qué tipo de apoyo buscan (financiamiento, capacitación, etc.)

IMPORTANTE: Si el usuario ya mencionó qué necesita, no vuelvas a preguntar.
\``;

  const newLocationStaff = `'location_staff': \\\`
🎯 FASE: COMPLETAR PERFIL

Ya sabés: \\\${entities.nombre ? '✓ Nombre' : '✗ Nombre'}, \\\${entities.rubro ? '✓ Rubro' : '✗ Rubro'}
Falta: \\\${!entities.departamento ? '⚠️ Departamento' : '✓ Departamento'}, \\\${!entities.empleados ? '⚠️ Empleados' : '✓ Empleados'}

Objetivos:
1. Preguntá lo que falta de forma natural y conversacional
2. Si falta departamento: "¿En qué parte de Uruguay están ubicados?"
3. Si falta empleados: "¿Cuántas personas trabajan en la empresa?"
4. Podés preguntar ambas juntas: "¿En qué departamento están y cuántas personas son en el equipo?"

IMPORTANTE:
- Necesitamos esta info para encontrar el programa más adecuado
- NO preguntes por necesidades todavía - primero completá el perfil
- Sé breve y directo
\\\``;

  code = code.replace(oldLocationStaff, newLocationStaff);

  // Update problem phase to only show when profile is complete
  const oldProblemPhase = `'problem': \`
🎯 FASE: IDENTIFICAR NECESIDADES

Perfil \${profileCompleteness}% completo

Objetivos:
1. Preguntá qué tipo de apoyo necesitan
2. Mencioná CATEGORÍAS generales: financiamiento, capacitación, digitalización, exportación

⚠️ IMPORTANTE: NO menciones nombres de programas específicos hasta que el sistema te los proporcione.
\``;

  const newProblemPhase = `'problem': \\\`
🎯 FASE: IDENTIFICAR NECESIDADES

Perfil \\\${profileCompleteness}% completo ✓

El perfil está completo. Ahora preguntá qué necesitan:

Objetivos:
1. Preguntá qué tipo de apoyo buscan
2. Mencioná CATEGORÍAS: financiamiento, capacitación, digitalización, exportación
3. O preguntá si quieren explorar opciones: "¿Querés ver qué programas hay disponibles para tu perfil?"

Ejemplo:
"Perfecto, ya tengo tu información. Ahora contame: ¿qué tipo de apoyo estás buscando? Por ejemplo: financiamiento, capacitación, digitalización... O si querés, puedo mostrarte las opciones disponibles para tu perfil."

⚠️ IMPORTANTE: NO menciones nombres de programas específicos hasta que el sistema te los proporcione.
\\\``;

  code = code.replace(oldProblemPhase, newProblemPhase);

  // Update version comment
  code = code.replace(
    '// Build phase-aware intelligent system prompt - VERSION 14.3: Program Inquiry from Cached Results',
    '// Build phase-aware intelligent system prompt - VERSION 15: Complete Data Collection'
  );

  buildPromptNode.parameters.jsCode = code;
  console.log('✅ Updated Build Prompt node (VERSION 15)');
}

// Save workflow
fs.writeFileSync(workflowPath, JSON.stringify(workflow, null, 2));
console.log('\n✅ VERSION 15 saved to workflow file');
console.log('\nChanges made:');
console.log('1. Fixed Contact Name extraction - now explicitly ignores "soy", "me llamo", etc.');
console.log('2. RAG trigger now requires: nombre + rubro + (departamento OR empleados)');
console.log('3. Phase logic updated to collect complete profile before asking about needs');
console.log('4. location_staff phase updated with clearer instructions');
console.log('5. problem phase now only shows when profile is complete');
console.log('\nExpected flow:');
console.log('1. Greeting → ask for nombre + rubro');
console.log('2. basic_info → collect nombre + rubro');
console.log('3. location_staff → ask departamento + empleados');
console.log('4. problem → ask what support they need');
console.log('5. matching → search RAG with complete profile');
console.log('\nNext: Deploy to n8n');
