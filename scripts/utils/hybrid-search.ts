/**
 * Hybrid Search with Re-ranking
 *
 * Combines:
 * 1. Semantic search (Pinecone embeddings)
 * 2. Keyword search (Airtable text matching)
 * 3. Cohere re-ranking for better relevance (optional)
 *
 * 2025 Best Practice: Hybrid search significantly improves retrieval quality
 */

import { queryPrograms, type VectorMatch, type QueryResult } from './pinecone-client.js';
import { getAllPrograms, type Program } from './airtable-client.js';

// ===========================================
// Configuration
// ===========================================

const COHERE_API_KEY = process.env.COHERE_API_KEY;

// Cohere re-ranking via REST API (avoids SDK compatibility issues with Node 24)
let cohereEnabled = false;
let cohereInitialized = false;

async function initCohere(): Promise<void> {
  if (cohereInitialized) return;
  cohereInitialized = true;

  if (!COHERE_API_KEY) {
    console.log('⚠️ COHERE_API_KEY not set - re-ranking disabled, using semantic search only');
    return;
  }

  cohereEnabled = true;
  console.log('✅ Cohere re-ranking enabled (REST API)');
}

/**
 * Call Cohere rerank API directly via fetch
 */
async function cohereRerank(
  query: string,
  documents: string[],
  topN: number
): Promise<Array<{ index: number; relevanceScore: number }>> {
  const response = await fetch('https://api.cohere.com/v1/rerank', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${COHERE_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'rerank-v3.5',
      query,
      documents,
      top_n: topN,
    }),
  });

  if (!response.ok) {
    throw new Error(`Cohere API error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json() as { results: Array<{ index: number; relevance_score: number }> };
  return data.results.map(r => ({
    index: r.index,
    relevanceScore: r.relevance_score,
  }));
}

// ===========================================
// Types
// ===========================================

export interface HybridSearchResult {
  id: string;
  name: string;
  institution: string;
  score: number;
  relevanceScore?: number; // Cohere re-rank score
  source: 'semantic' | 'keyword' | 'both';
  metadata: Record<string, unknown>;
}

export interface HybridSearchOptions {
  topK?: number;
  useReranking?: boolean;
  semanticWeight?: number; // 0-1, how much to weight semantic vs keyword
  filters?: {
    institution?: string;
    problemCategory?: string;
  };
}

// ===========================================
// Keyword Search
// ===========================================

/**
 * Simple keyword-based search using Airtable data
 */
async function keywordSearch(
  query: string,
  topK: number = 10
): Promise<Array<{ program: Program; score: number }>> {
  const programs = await getAllPrograms();
  const queryTerms = query.toLowerCase().split(/\s+/).filter(t => t.length > 2);

  const scored = programs.map(program => {
    let score = 0;
    const searchText = [
      program.programa,
      program.objetivos,
      program.beneficios.join(' '),
      program.requisitos.join(' '),
      program.contrapartida || '',
      program.gastosReconocidos?.join(' ') || '',
    ].join(' ').toLowerCase();

    // Score based on term matches
    for (const term of queryTerms) {
      if (searchText.includes(term)) {
        score += 1;
        // Bonus for exact program name match
        if (program.programa.toLowerCase().includes(term)) {
          score += 2;
        }
      }
    }

    // Normalize score
    score = score / (queryTerms.length * 3);

    return { program, score };
  });

  return scored
    .filter(r => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

// ===========================================
// Cohere Re-ranking
// ===========================================

/**
 * Re-rank results using Cohere for better relevance
 */
async function rerankWithCohere(
  query: string,
  documents: Array<{ id: string; text: string; metadata: Record<string, unknown> }>,
  topK: number = 5
): Promise<Array<{ id: string; relevanceScore: number; metadata: Record<string, unknown> }>> {
  if (!cohereEnabled || documents.length === 0) {
    // Return documents with original order scores
    return documents.map((doc, i) => ({
      id: doc.id,
      relevanceScore: 1 - (i / documents.length),
      metadata: doc.metadata,
    }));
  }

  try {
    const results = await cohereRerank(
      query,
      documents.map(d => d.text),
      Math.min(topK, documents.length)
    );

    return results.map(result => ({
      id: documents[result.index].id,
      relevanceScore: result.relevanceScore,
      metadata: documents[result.index].metadata,
    }));
  } catch (error) {
    console.error('Cohere re-ranking failed:', error);
    // Fallback to original order
    return documents.slice(0, topK).map((doc, i) => ({
      id: doc.id,
      relevanceScore: 1 - (i / documents.length),
      metadata: doc.metadata,
    }));
  }
}

// ===========================================
// Hybrid Search
// ===========================================

/**
 * Perform hybrid search combining semantic and keyword search with re-ranking
 */
export async function hybridSearch(
  query: string,
  options: HybridSearchOptions = {}
): Promise<HybridSearchResult[]> {
  // Initialize Cohere (lazy load with error handling)
  await initCohere();

  const {
    topK = 5,
    useReranking = true,
    semanticWeight = 0.7,
    filters,
  } = options;

  console.log(`\n🔍 Hybrid search: "${query.substring(0, 50)}..."`);

  // 1. Semantic search (Pinecone)
  const semanticFilter: Record<string, unknown> = {};
  if (filters?.institution) {
    semanticFilter.institution = filters.institution;
  }
  if (filters?.problemCategory) {
    semanticFilter.targetProblems = { $in: [filters.problemCategory] };
  }

  const semanticResults = await queryPrograms(query, {
    topK: topK * 2, // Get more for merging
    filter: Object.keys(semanticFilter).length > 0 ? semanticFilter : undefined,
  });

  console.log(`   Semantic: ${semanticResults.matches.length} results`);

  // 2. Keyword search (Airtable)
  const keywordResults = await keywordSearch(query, topK * 2);
  console.log(`   Keyword: ${keywordResults.length} results`);

  // 3. Merge and deduplicate results
  const merged = new Map<string, {
    id: string;
    name: string;
    institution: string;
    semanticScore: number;
    keywordScore: number;
    source: 'semantic' | 'keyword' | 'both';
    metadata: Record<string, unknown>;
    text: string;
  }>();

  // Add semantic results
  for (const match of semanticResults.matches) {
    const name = match.metadata.programa as string;
    merged.set(name, {
      id: match.id,
      name,
      institution: match.metadata.institution as string,
      semanticScore: match.score,
      keywordScore: 0,
      source: 'semantic',
      metadata: match.metadata,
      text: `${name}: ${match.metadata.objetivos}. ${(match.metadata.beneficios as string[])?.join('. ') || ''}`,
    });
  }

  // Add keyword results (merge if exists)
  for (const { program, score } of keywordResults) {
    const name = program.programa;
    const existing = merged.get(name);

    if (existing) {
      existing.keywordScore = score;
      existing.source = 'both';
    } else {
      merged.set(name, {
        id: program.id,
        name,
        institution: program.institution,
        semanticScore: 0,
        keywordScore: score,
        source: 'keyword',
        metadata: program as unknown as Record<string, unknown>,
        text: `${name}: ${program.objetivos}. ${program.beneficios.join('. ')}`,
      });
    }
  }

  // 4. Calculate combined scores
  const combined = Array.from(merged.values()).map(item => ({
    ...item,
    combinedScore: (item.semanticScore * semanticWeight) + (item.keywordScore * (1 - semanticWeight)),
  }));

  // Sort by combined score
  combined.sort((a, b) => b.combinedScore - a.combinedScore);

  // 5. Re-rank with Cohere (if enabled)
  let finalResults: HybridSearchResult[];

  if (useReranking && cohereEnabled && combined.length > 0) {
    console.log(`   Re-ranking ${Math.min(combined.length, topK * 2)} results with Cohere...`);

    const toRerank = combined.slice(0, topK * 2);
    const reranked = await rerankWithCohere(
      query,
      toRerank.map(item => ({
        id: item.id,
        text: item.text,
        metadata: item.metadata,
      })),
      topK
    );

    finalResults = reranked.map(r => {
      const original = combined.find(c => c.id === r.id)!;
      return {
        id: r.id,
        name: original.name,
        institution: original.institution,
        score: original.combinedScore,
        relevanceScore: r.relevanceScore,
        source: original.source,
        metadata: original.metadata,
      };
    });

    console.log(`   Re-ranked: ${finalResults.length} final results`);
  } else {
    finalResults = combined.slice(0, topK).map(item => ({
      id: item.id,
      name: item.name,
      institution: item.institution,
      score: item.combinedScore,
      source: item.source,
      metadata: item.metadata,
    }));
  }

  return finalResults;
}

// ===========================================
// Simple API for Agent
// ===========================================

/**
 * Search programs with hybrid search (simplified API for agent)
 */
export async function searchProgramsHybrid(
  query: string,
  options?: {
    topK?: number;
    institution?: string;
    problemCategory?: string;
  }
): Promise<HybridSearchResult[]> {
  await initCohere(); // Ensure initialized
  return hybridSearch(query, {
    topK: options?.topK || 5,
    useReranking: cohereEnabled,
    filters: {
      institution: options?.institution,
      problemCategory: options?.problemCategory,
    },
  });
}

// ===========================================
// CLI Test
// ===========================================

async function main() {
  console.log('🧪 Testing Hybrid Search\n');

  const testQueries = [
    'financiamiento para emprendedores',
    'programa semilla contrapartida',
    'digitalización herramientas',
    'capacitación PyMEs Montevideo',
  ];

  for (const query of testQueries) {
    console.log(`\n${'='.repeat(50)}`);
    console.log(`Query: "${query}"`);

    const results = await hybridSearch(query, { topK: 3 });

    for (const r of results) {
      console.log(`\n  📌 ${r.name} (${r.institution})`);
      console.log(`     Score: ${(r.score * 100).toFixed(1)}%`);
      if (r.relevanceScore !== undefined) {
        console.log(`     Relevance: ${(r.relevanceScore * 100).toFixed(1)}%`);
      }
      console.log(`     Source: ${r.source}`);
    }
  }
}

if (process.argv[1]?.includes('hybrid-search')) {
  main().catch(console.error);
}
