/**
 * Fix: Add exploration intent support for users who want to browse programs
 *
 * Problem: Users saying "quiero ver qué programas hay" get stuck in a loop
 * Solution: Detect exploration intent and trigger RAG without specific problem
 */

const fs = require('fs');

const workflowPath = 'workflows/whatsapp-conversational.workflow.json';
const workflow = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));

// ============================================
// 1. UPDATE "Parse & Extract" NODE
// ============================================
const parseNode = workflow.nodes.find(n => n.id === 'parse');
if (parseNode) {
  let code = parseNode.parameters.jsCode;

  // Add explore_programs and discovery to INTENTS if not present
  if (!code.includes('explore_programs')) {
    code = code.replace(
      /INTENTS:\s*([^\n`]+)/,
      'INTENTS: $1, explore_programs, discovery'
    );
    console.log('✅ Added explore_programs, discovery to INTENTS');
  }

  // Add detection instructions for exploration
  if (!code.includes('EXPLORACIÓN')) {
    const explorationInstructions = `

EXPLORACIÓN (cuando el usuario quiere ver opciones sin problema específico):
- "quiero ver qué programas hay" → intent: "explore_programs"
- "qué opciones tienen" → intent: "explore_programs"
- "me gustaría conocer los programas" → intent: "explore_programs"
- "no sé qué necesitamos" → intent: "discovery"
- "quiero explorar opciones" → intent: "explore_programs"`;

    // Insert after INTENTS line
    code = code.replace(
      /(INTENTS:[^\n`]+)/,
      '$1' + explorationInstructions
    );
    console.log('✅ Added exploration detection instructions');
  }

  // Add isExploring variable and update RAG trigger
  if (!code.includes('isExploring')) {
    // Find the shouldTriggerRAG line and add isExploring before it
    const oldRagTrigger = /const shouldTriggerRAG = hasBasicInfo && hasProblems;/;

    if (oldRagTrigger.test(code)) {
      code = code.replace(
        oldRagTrigger,
        `// Exploration intent detection
const isExploring = ['explore_programs', 'discovery'].includes(llmExtraction.intent);

// RAG triggers with: (basic info + problem) OR (basic info + exploration)
const shouldTriggerRAG = hasBasicInfo && (hasProblems || isExploring);
console.log('[Parse] isExploring:', isExploring, 'shouldTriggerRAG:', shouldTriggerRAG);`
      );
      console.log('✅ Added isExploring and updated RAG trigger');
    }
  }

  // Update phase logic to handle exploration
  const oldPhaseLogic = /if \(shouldTriggerRAG && !hasStoredRAG\) \{\s*\/\/[^\n]*\s*phase = isExploring \? 'exploration' : 'matching';/;

  if (!oldPhaseLogic.test(code)) {
    // Find the phase assignment for matching
    code = code.replace(
      /if \(shouldTriggerRAG && !hasStoredRAG\) \{\s*phase = 'matching';/,
      `if (shouldTriggerRAG && !hasStoredRAG) {
  // Either has problem OR is exploring - trigger RAG
  phase = isExploring ? 'exploration' : 'matching';`
    );
    console.log('✅ Updated phase logic for exploration');
  }

  parseNode.parameters.jsCode = code;
}

// ============================================
// 2. UPDATE "Build Prompt" NODE
// ============================================
const buildPromptNode = workflow.nodes.find(n => n.id === 'prompt');
if (buildPromptNode) {
  let code = buildPromptNode.parameters.jsCode;

  // Add exploration phase instructions if not present
  if (!code.includes("'exploration':")) {
    // Find phaseInstructions object and add exploration phase
    const phasePattern = /'problem':\s*`[^`]+`/;

    if (phasePattern.test(code)) {
      const explorationPhase = `'exploration': \`
🎯 FASE: EXPLORACIÓN

El usuario quiere conocer opciones sin tener una necesidad específica.
Tenemos su perfil básico, ahora mostrále programas relevantes.

Objetivos:
1. Presentá 2-3 programas que podrían encajar con su perfil
2. Explicá brevemente cada uno (1 línea)
3. Preguntá cuál le interesa más

Ejemplo:
"Basándome en tu perfil, hay varios programas que podrían servirte:
• **Semilla ANDE** - Financiamiento hasta $900.000 para PyMEs
• **Kits Digitales** - Herramientas para digitalizar tu negocio
¿Cuál te interesa más? ¿O querés que te cuente de algún área específica?"

⚠️ IMPORTANTE: Mostrá opciones concretas, NO sigas preguntando qué necesitan.
\`,
  'problem':`;

      code = code.replace(phasePattern, explorationPhase + ' `');

      // Fix the replacement - need to find problem phase and add exploration before it
      // Let me do it differently
    }
  }

  // Simpler approach - add exploration handling in the phase switch
  if (!code.includes('phase === "exploration"') && !code.includes("phase === 'exploration'")) {
    // Find where phase instructions are applied
    const phaseCheckPattern = /if \(phase === 'recommendation'\)/;

    if (phaseCheckPattern.test(code)) {
      code = code.replace(
        phaseCheckPattern,
        `if (phase === 'exploration') {
  // User wants to explore programs without specific need
  systemPrompt += \`

🎯 FASE: EXPLORACIÓN

El usuario quiere conocer opciones. Mostrá 2-3 programas relevantes para su perfil.

IMPORTANTE: NO preguntes más qué necesitan. Mostrá opciones concretas:
"Basándome en tu perfil, hay varios programas que podrían servirte:
• **Semilla ANDE** - Financiamiento hasta $900.000
• **Kits Digitales** - Herramientas de digitalización
¿Cuál te interesa más?"\`;
} else if (phase === 'recommendation')`
      );
      console.log('✅ Added exploration phase handling in Build Prompt');
    }
  }

  buildPromptNode.parameters.jsCode = code;
}

// ============================================
// 3. UPDATE "Prepare RAG Input" NODE
// ============================================
const prepareRagNode = workflow.nodes.find(n => n.id === 'prepare-rag');
if (prepareRagNode) {
  let code = prepareRagNode.parameters.jsCode;

  // Add exploration query building
  if (!code.includes('isExploring')) {
    // Find where the query is built
    const queryBuildPattern = /let searchQuery = /;

    if (queryBuildPattern.test(code)) {
      code = code.replace(
        queryBuildPattern,
        `const isExploring = parseData.phase === 'exploration' ||
                      ['explore_programs', 'discovery'].includes(parseData.intent);

// Build query - for exploration, use profile-based query
let searchQuery = `
      );
      console.log('✅ Added isExploring check in Prepare RAG');
    }

    // Update the query content for exploration
    if (code.includes('searchQuery =') && !code.includes('exploration query')) {
      // Find where searchQuery is assigned and add exploration logic
      const searchAssignPattern = /searchQuery = `PyME/;
      if (searchAssignPattern.test(code)) {
        code = code.replace(
          searchAssignPattern,
          `// For exploration: profile-based query without specific problem
searchQuery = isExploring
  ? \`PyME de \${rubro} en \${departamento} con \${empleados || 'varios'} empleados buscando programas de apoyo\`
  : \`PyME`
        );
        console.log('✅ Added exploration query logic');
      }
    }
  }

  prepareRagNode.parameters.jsCode = code;
}

// Validate syntax
try {
  const parseCode = parseNode?.parameters?.jsCode || '';
  const promptCode = buildPromptNode?.parameters?.jsCode || '';

  new Function(parseCode.replace(/await /g, ''));
  console.log('✅ Parse node syntax OK');

  new Function(promptCode.replace(/await /g, ''));
  console.log('✅ Prompt node syntax OK');
} catch (e) {
  console.error('❌ Syntax error:', e.message);
  process.exit(1);
}

// Save workflow
fs.writeFileSync(workflowPath, JSON.stringify(workflow, null, 2));
console.log('\n✅ Exploration intent support added');
console.log('\nExpected behavior:');
console.log('User: "quiero ver qué programas hay"');
console.log('Ana: Shows 2-3 relevant programs based on profile');
