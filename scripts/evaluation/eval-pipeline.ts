/**
 * Ana Evaluation Pipeline
 *
 * Measures:
 * 1. Retrieval accuracy (are we finding the right programs?)
 * 2. Response quality (is the LLM response good?)
 * 3. Tool usage (are tools being called correctly?)
 * 4. End-to-end accuracy (does the final answer contain correct info?)
 *
 * 2025 Best Practice: Always measure your RAG system!
 */

import { writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { AnaAgent, askAna } from '../agents/ana-agent.js';
import { searchProgramsHybrid } from '../utils/hybrid-search.js';
import { getAllPrograms } from '../utils/airtable-client.js';

// ===========================================
// Types
// ===========================================

interface TestCase {
  id: string;
  query: string;
  expectedPrograms?: string[];  // Programs that should be found
  expectedInfo?: string[];       // Key info that should be in response
  shouldNotContain?: string[];   // Info that should NOT be in response (hallucinations)
  category: 'retrieval' | 'factual' | 'conversation' | 'eligibility';
}

interface EvalResult {
  testId: string;
  query: string;
  passed: boolean;
  score: number;
  metrics: {
    retrievalAccuracy?: number;
    factualAccuracy?: number;
    responseQuality?: number;
    toolUsage?: string[];
  };
  response?: string;
  errors?: string[];
  duration: number;
}

interface EvalReport {
  timestamp: string;
  totalTests: number;
  passed: number;
  failed: number;
  overallScore: number;
  byCategory: Record<string, { passed: number; total: number; score: number }>;
  results: EvalResult[];
}

// ===========================================
// Test Cases
// ===========================================

const TEST_CASES: TestCase[] = [
  // Retrieval tests
  {
    id: 'R001',
    query: 'Qué programas hay para emprendedores?',
    expectedPrograms: ['Semilla'],
    category: 'retrieval',
  },
  {
    id: 'R002',
    query: 'Necesito digitalizar mi empresa',
    expectedPrograms: ['Kits Digitales'],
    category: 'retrieval',
  },
  {
    id: 'R003',
    query: 'Programas de ANDE para PyMEs',
    expectedPrograms: ['Semilla', 'RUNAEV', 'Kits'],
    category: 'retrieval',
  },

  // Factual accuracy tests
  {
    id: 'F001',
    query: 'Cuánto de contrapartida necesito para Semilla?',
    expectedInfo: ['20%', 'costo total'],
    shouldNotContain: ['50%', '10%', 'no requiere'],
    category: 'factual',
  },
  {
    id: 'F002',
    query: 'Qué gastos puedo cubrir con Semilla?',
    expectedInfo: ['Capacitación', 'Consultorías', 'Equipamiento'],
    // Note: inmuebles/vehículos are actually in gastosExcluidos data, so mentioning them as excluded is correct
    shouldNotContain: ['salarios de empleados', 'terrenos'],  // Things NOT in the actual data
    category: 'factual',
  },
  {
    id: 'F003',
    query: 'Cuánto tiempo tengo para ejecutar el proyecto Semilla?',
    expectedInfo: ['12 meses'],
    category: 'factual',
  },

  // Conversation flow tests
  {
    id: 'C001',
    query: 'Hola',
    // Must introduce as Ana and offer help
    expectedInfo: ['Ana', 'ayud'],  // ayudar/ayudo/ayuda
    category: 'conversation',
  },
  {
    id: 'C002',
    query: 'Gracias',
    // Should have farewell expressions (any of these)
    expectedInfo: ['nada', 'gusto'],  // de nada / un gusto
    category: 'conversation',
  },

  // Eligibility tests
  {
    id: 'E001',
    query: 'Tengo una empresa de tecnología con 10 empleados, califico para algo?',
    expectedInfo: ['programa', 'requisitos'],
    category: 'eligibility',
  },
];

// ===========================================
// Evaluation Functions
// ===========================================

/**
 * Evaluate retrieval accuracy
 */
async function evaluateRetrieval(
  query: string,
  expectedPrograms: string[]
): Promise<{ accuracy: number; found: string[]; missing: string[] }> {
  const results = await searchProgramsHybrid(query, { topK: 5 });
  const foundNames = results.map(r => r.name.toLowerCase());

  const found: string[] = [];
  const missing: string[] = [];

  for (const expected of expectedPrograms) {
    const expectedLower = expected.toLowerCase();
    if (foundNames.some(name => name.includes(expectedLower))) {
      found.push(expected);
    } else {
      missing.push(expected);
    }
  }

  const accuracy = expectedPrograms.length > 0
    ? found.length / expectedPrograms.length
    : 1;

  return { accuracy, found, missing };
}

/**
 * Evaluate factual accuracy of a response
 */
function evaluateFactualAccuracy(
  response: string,
  expectedInfo: string[],
  shouldNotContain: string[] = []
): { accuracy: number; found: string[]; missing: string[]; hallucinations: string[] } {
  const responseLower = response.toLowerCase();

  const found: string[] = [];
  const missing: string[] = [];
  const hallucinations: string[] = [];

  // Check expected info
  for (const expected of expectedInfo) {
    if (responseLower.includes(expected.toLowerCase())) {
      found.push(expected);
    } else {
      missing.push(expected);
    }
  }

  // Check for hallucinations
  for (const notExpected of shouldNotContain) {
    if (responseLower.includes(notExpected.toLowerCase())) {
      hallucinations.push(notExpected);
    }
  }

  // Calculate accuracy (penalize hallucinations)
  const infoScore = expectedInfo.length > 0 ? found.length / expectedInfo.length : 1;
  const hallucinationPenalty = hallucinations.length * 0.2;
  const accuracy = Math.max(0, infoScore - hallucinationPenalty);

  return { accuracy, found, missing, hallucinations };
}

/**
 * Evaluate response quality (basic heuristics)
 */
function evaluateResponseQuality(response: string): { score: number; issues: string[] } {
  const issues: string[] = [];
  let score = 1.0;

  // Check length (too short or too long)
  if (response.length < 20) {
    issues.push('Response too short');
    score -= 0.3;
  }
  if (response.length > 2000) {
    issues.push('Response too long for WhatsApp');
    score -= 0.1;
  }

  // Check for error indicators
  if (response.toLowerCase().includes('error') || response.toLowerCase().includes('no pude')) {
    issues.push('Contains error indicators');
    score -= 0.2;
  }

  // Check for Uruguayan Spanish
  const uruguayanWords = ['vos', 'bárbaro', 'dale', 'ta', 'querés', 'podés', 'tenés'];
  const hasUruguayan = uruguayanWords.some(word => response.toLowerCase().includes(word));
  if (!hasUruguayan) {
    issues.push('Missing Uruguayan Spanish expressions');
    score -= 0.1;
  }

  return { score: Math.max(0, score), issues };
}

/**
 * Run a single test case
 */
async function runTestCase(testCase: TestCase): Promise<EvalResult> {
  const startTime = Date.now();
  const errors: string[] = [];

  try {
    // Run the agent
    const agentResponse = await askAna(testCase.query);
    const response = agentResponse.message;
    const duration = Date.now() - startTime;

    // Evaluate based on category
    let retrievalAccuracy: number | undefined;
    let factualAccuracy: number | undefined;
    let responseQuality: number | undefined;

    // Retrieval evaluation
    if (testCase.expectedPrograms) {
      const retrieval = await evaluateRetrieval(testCase.query, testCase.expectedPrograms);
      retrievalAccuracy = retrieval.accuracy;
      if (retrieval.missing.length > 0) {
        errors.push(`Missing programs: ${retrieval.missing.join(', ')}`);
      }
    }

    // Factual accuracy evaluation
    if (testCase.expectedInfo) {
      const factual = evaluateFactualAccuracy(
        response,
        testCase.expectedInfo,
        testCase.shouldNotContain
      );
      factualAccuracy = factual.accuracy;
      if (factual.missing.length > 0) {
        errors.push(`Missing info: ${factual.missing.join(', ')}`);
      }
      if (factual.hallucinations.length > 0) {
        errors.push(`Hallucinations: ${factual.hallucinations.join(', ')}`);
      }
    }

    // Response quality evaluation
    const quality = evaluateResponseQuality(response);
    responseQuality = quality.score;
    errors.push(...quality.issues);

    // Calculate overall score
    const scores = [retrievalAccuracy, factualAccuracy, responseQuality].filter(
      (s): s is number => s !== undefined
    );
    const overallScore = scores.length > 0
      ? scores.reduce((a, b) => a + b, 0) / scores.length
      : 0;

    const passed = overallScore >= 0.7 && errors.filter(e => !e.includes('Missing')).length === 0;

    return {
      testId: testCase.id,
      query: testCase.query,
      passed,
      score: overallScore,
      metrics: {
        retrievalAccuracy,
        factualAccuracy,
        responseQuality,
        toolUsage: agentResponse.toolsUsed,
      },
      response,
      errors: errors.length > 0 ? errors : undefined,
      duration,
    };
  } catch (error) {
    return {
      testId: testCase.id,
      query: testCase.query,
      passed: false,
      score: 0,
      metrics: {},
      errors: [error instanceof Error ? error.message : 'Unknown error'],
      duration: Date.now() - startTime,
    };
  }
}

// ===========================================
// Main Evaluation Runner
// ===========================================

export async function runEvaluation(
  testCases: TestCase[] = TEST_CASES
): Promise<EvalReport> {
  console.log(`\n🧪 Ana Evaluation Pipeline`);
  console.log(`${'='.repeat(50)}`);
  console.log(`Running ${testCases.length} test cases...\n`);

  const results: EvalResult[] = [];
  const byCategory: Record<string, { passed: number; total: number; scores: number[] }> = {};

  for (const testCase of testCases) {
    console.log(`📝 Test ${testCase.id}: ${testCase.query.substring(0, 40)}...`);

    const result = await runTestCase(testCase);
    results.push(result);

    // Track by category
    if (!byCategory[testCase.category]) {
      byCategory[testCase.category] = { passed: 0, total: 0, scores: [] };
    }
    byCategory[testCase.category].total++;
    byCategory[testCase.category].scores.push(result.score);
    if (result.passed) {
      byCategory[testCase.category].passed++;
    }

    const status = result.passed ? '✅' : '❌';
    console.log(`   ${status} Score: ${(result.score * 100).toFixed(1)}% (${result.duration}ms)`);
    if (result.errors && result.errors.length > 0) {
      console.log(`   ⚠️  ${result.errors.join('; ')}`);
    }
  }

  // Calculate summary
  const passed = results.filter(r => r.passed).length;
  const overallScore = results.reduce((sum, r) => sum + r.score, 0) / results.length;

  const categoryReport: Record<string, { passed: number; total: number; score: number }> = {};
  for (const [cat, data] of Object.entries(byCategory)) {
    categoryReport[cat] = {
      passed: data.passed,
      total: data.total,
      score: data.scores.reduce((a, b) => a + b, 0) / data.scores.length,
    };
  }

  const report: EvalReport = {
    timestamp: new Date().toISOString(),
    totalTests: testCases.length,
    passed,
    failed: testCases.length - passed,
    overallScore,
    byCategory: categoryReport,
    results,
  };

  // Print summary
  console.log(`\n${'='.repeat(50)}`);
  console.log(`📊 EVALUATION SUMMARY`);
  console.log(`${'='.repeat(50)}`);
  console.log(`Total: ${report.totalTests} | Passed: ${report.passed} | Failed: ${report.failed}`);
  console.log(`Overall Score: ${(report.overallScore * 100).toFixed(1)}%\n`);

  console.log(`By Category:`);
  for (const [cat, data] of Object.entries(report.byCategory)) {
    const emoji = data.passed === data.total ? '✅' : data.passed > 0 ? '⚠️' : '❌';
    console.log(`  ${emoji} ${cat}: ${data.passed}/${data.total} (${(data.score * 100).toFixed(1)}%)`);
  }

  return report;
}

/**
 * Save evaluation report to file
 */
export async function saveEvalReport(report: EvalReport, outputDir: string = 'data/eval'): Promise<string> {
  if (!existsSync(outputDir)) {
    await mkdir(outputDir, { recursive: true });
  }

  const filename = `eval-${report.timestamp.replace(/[:.]/g, '-')}.json`;
  const filepath = `${outputDir}/${filename}`;

  await writeFile(filepath, JSON.stringify(report, null, 2));
  console.log(`\n📁 Report saved to: ${filepath}`);

  return filepath;
}

// ===========================================
// CLI
// ===========================================

async function main() {
  const report = await runEvaluation();
  await saveEvalReport(report);

  // Exit with error if too many failures
  if (report.overallScore < 0.6) {
    console.log('\n❌ Evaluation score below threshold (60%)');
    process.exit(1);
  }

  console.log('\n✅ Evaluation complete!');
}

if (process.argv[1]?.includes('eval-pipeline')) {
  main().catch(console.error);
}
