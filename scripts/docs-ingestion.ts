/**
 * Documentation Ingestion Script
 * Chunks official program PDFs and upserts to Pinecone "docs" namespace
 * for procedural question answering (e.g., "how to apply", "IPE payment process")
 *
 * Unlike pdf-ingestion.ts (structured extraction → Ficha), this script:
 * - Extracts raw text from PDFs
 * - Splits into semantic chunks by section headers with overlap
 * - Embeds each chunk with text-embedding-3-small
 * - Upserts to Pinecone "docs" namespace (separate from program vectors)
 *
 * Usage:
 *   npx tsx scripts/docs-ingestion.ts data/docs/file.pdf --institution ANDE --programa "Semilla ANDE 2025"
 *   npx tsx scripts/docs-ingestion.ts data/docs/*.pdf --manifest data/docs/manifest.json
 *   npx tsx scripts/docs-ingestion.ts data/docs/file.pdf --dry-run
 */

import { readFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { execSync } from 'node:child_process';
import { extractText } from 'unpdf';
import { Pinecone } from '@pinecone-database/pinecone';

// ===========================================
// Configuration
// ===========================================

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const PINECONE_API_KEY = process.env.PINECONE_API_KEY;
const PINECONE_INDEX_NAME = process.env.PINECONE_INDEX_NAME ?? 'ana-programs';
const EMBEDDING_MODEL = process.env.OPENAI_EMBEDDING_MODEL ?? 'text-embedding-3-small';
const DOCS_NAMESPACE = 'docs';

// Chunking parameters
const TARGET_CHUNK_SIZE = 2500;  // ~625 tokens
const MAX_CHUNK_SIZE = 3500;     // ~875 tokens
const CHUNK_OVERLAP = 400;       // ~100 tokens
const MIN_CHUNK_SIZE = 200;      // ~50 tokens - skip tiny fragments

if (!OPENAI_API_KEY) throw new Error('OPENAI_API_KEY is required');
if (!PINECONE_API_KEY) throw new Error('PINECONE_API_KEY is required');

// ===========================================
// Types
// ===========================================

interface DocChunkMetadata {
  institution: string;
  programa: string;
  documentType: string;
  sectionTitle: string;
  pageNumber: number;
  sourceFile: string;
  sourceUrl: string;
  chunkIndex: number;
  text: string;
}

interface ManifestEntry {
  institution: string;
  programa: string;
  documentType: string;
  sourceUrl: string;
}

interface ChunkResult {
  text: string;
  sectionTitle: string;
  pageNumber: number;
  chunkIndex: number;
}

// ===========================================
// PDF Text Extraction (same as pdf-ingestion.ts)
// ===========================================

async function extractPdfText(pdfPath: string): Promise<string> {
  console.log(`  Reading PDF: ${pdfPath}`);

  // Try unpdf first
  try {
    const pdfBuffer = await readFile(pdfPath);
    const pdfData = new Uint8Array(pdfBuffer);
    const { text } = await extractText(pdfData);

    if (text.length > 100) {
      console.log(`  Extracted ${text.length} characters (unpdf)`);
      return text;
    }
    console.log(`  unpdf extracted only ${text.length} chars, trying pdftotext...`);
  } catch {
    console.log(`  unpdf failed, trying pdftotext fallback...`);
  }

  // Fallback to pdftotext (poppler)
  try {
    const text = execSync(`pdftotext "${pdfPath}" -`, {
      encoding: 'utf-8',
      maxBuffer: 10 * 1024 * 1024,
    });
    console.log(`  Extracted ${text.length} characters (pdftotext)`);
    return text;
  } catch (err) {
    throw new Error(`Failed to extract PDF text from ${pdfPath}: ${err}`);
  }
}

// ===========================================
// Text Chunking
// ===========================================

/**
 * Detect if a line is a section header
 * Matches: ALL CAPS lines, numbered sections (1., 2.1, ARTICULO 3),
 * lines starting with "CAPITULO", "SECCION", "TITULO"
 */
function isSectionHeader(line: string): boolean {
  const trimmed = line.trim();
  if (trimmed.length < 3 || trimmed.length > 200) return false;

  // All-caps lines (at least 3 words or keywords)
  if (/^[A-ZÁÉÍÓÚÑÜ\s\d.,:\-()]+$/.test(trimmed) && trimmed.length >= 10) return true;

  // Numbered sections: "1.", "2.1", "ARTICULO 3", etc.
  if (/^\d+(\.\d+)*[\.\-\s]/.test(trimmed)) return true;

  // Section keywords
  if (/^(CAPITULO|CAPÍTULO|SECCION|SECCIÓN|TITULO|TÍTULO|ARTICULO|ARTÍCULO)\s/i.test(trimmed)) return true;

  // Lines ending with colon that are short (likely sub-headers)
  if (trimmed.endsWith(':') && trimmed.length < 80) return true;

  return false;
}

/**
 * Estimate page number from character position
 * Average PDF page has ~2500-3500 chars
 */
function estimatePageNumber(charPosition: number, totalChars: number, totalPages?: number): number {
  const avgCharsPerPage = totalPages ? totalChars / totalPages : 3000;
  return Math.max(1, Math.ceil(charPosition / avgCharsPerPage));
}

/**
 * Split text into semantic chunks with section awareness and overlap
 */
function chunkText(text: string): ChunkResult[] {
  const lines = text.split('\n');
  const chunks: ChunkResult[] = [];

  let currentChunk = '';
  let currentSection = 'Introduccion';
  let chunkStartPos = 0;
  let charPosition = 0;
  let chunkIndex = 0;

  // Count form feeds to estimate page count
  const pageBreaks = (text.match(/\f/g) || []).length;
  const estimatedPages = pageBreaks > 0 ? pageBreaks + 1 : undefined;

  function flushChunk() {
    const trimmed = currentChunk.trim();
    if (trimmed.length >= MIN_CHUNK_SIZE) {
      chunks.push({
        text: trimmed,
        sectionTitle: currentSection,
        pageNumber: estimatePageNumber(chunkStartPos, text.length, estimatedPages),
        chunkIndex: chunkIndex++,
      });
    }
    currentChunk = '';
    chunkStartPos = charPosition;
  }

  for (const line of lines) {
    charPosition += line.length + 1; // +1 for newline

    // Skip empty lines but don't break chunks
    if (line.trim().length === 0) {
      currentChunk += '\n';
      continue;
    }

    // Detect section header
    if (isSectionHeader(line)) {
      // Flush current chunk if it's big enough
      if (currentChunk.trim().length >= MIN_CHUNK_SIZE) {
        flushChunk();
      }
      currentSection = line.trim().substring(0, 100); // Cap section title length
    }

    currentChunk += line + '\n';

    // Check if chunk exceeds target size
    if (currentChunk.length >= TARGET_CHUNK_SIZE) {
      // Try to break at paragraph boundary
      const lastParaBreak = currentChunk.lastIndexOf('\n\n', TARGET_CHUNK_SIZE);
      const lastSentenceBreak = currentChunk.lastIndexOf('. ', TARGET_CHUNK_SIZE);

      if (lastParaBreak > MIN_CHUNK_SIZE) {
        // Split at paragraph break
        const keepText = currentChunk.substring(0, lastParaBreak);
        const overflowText = currentChunk.substring(lastParaBreak).trim();
        currentChunk = keepText;
        flushChunk();
        // Overlap: start next chunk with end of previous
        const overlapStart = Math.max(0, keepText.length - CHUNK_OVERLAP);
        currentChunk = keepText.substring(overlapStart) + '\n' + overflowText;
      } else if (lastSentenceBreak > MIN_CHUNK_SIZE) {
        // Split at sentence boundary
        const keepText = currentChunk.substring(0, lastSentenceBreak + 1);
        const overflowText = currentChunk.substring(lastSentenceBreak + 1).trim();
        currentChunk = keepText;
        flushChunk();
        const overlapStart = Math.max(0, keepText.length - CHUNK_OVERLAP);
        currentChunk = keepText.substring(overlapStart) + ' ' + overflowText;
      } else if (currentChunk.length >= MAX_CHUNK_SIZE) {
        // Hard break at max size
        flushChunk();
      }
    }
  }

  // Flush remaining text
  if (currentChunk.trim().length >= MIN_CHUNK_SIZE) {
    flushChunk();
  }

  return chunks;
}

// ===========================================
// Embedding Generation
// ===========================================

async function createEmbedding(text: string): Promise<number[]> {
  const response = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${OPENAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: EMBEDDING_MODEL,
      input: text,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`OpenAI embedding failed: ${response.status} ${err}`);
  }

  const data = await response.json() as { data: Array<{ embedding: number[] }> };
  return data.data[0]?.embedding ?? [];
}

async function createEmbeddingsBatch(texts: string[]): Promise<number[][]> {
  // Process in batches of 20 to avoid rate limits
  const batchSize = 20;
  const results: number[][] = [];

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);

    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: EMBEDDING_MODEL,
        input: batch,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`OpenAI embedding batch failed: ${response.status} ${err}`);
    }

    const data = await response.json() as { data: Array<{ embedding: number[] }> };
    results.push(...data.data.map(d => d.embedding));

    if (i + batchSize < texts.length) {
      // Rate limit pause between batches
      await new Promise(r => setTimeout(r, 500));
    }
  }

  return results;
}

// ===========================================
// Pinecone Operations
// ===========================================

function createProgramSlug(programa: string): string {
  return programa
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Remove accents
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Delete vectors from the docs namespace.
 * When sourceFile is provided, only deletes vectors for that specific file (scoped delete).
 * When sourceFile is omitted, deletes ALL vectors for the programa (full delete).
 */
async function deleteDocVectors(programa: string, sourceFile?: string, dryRun: boolean = false): Promise<number> {
  const programSlug = createProgramSlug(programa);
  // Scoped prefix includes file slug; full prefix matches all files for this programa
  const prefix = sourceFile
    ? `doc_${programSlug}_${createProgramSlug(sourceFile)}_`
    : `doc_${programSlug}_`;

  const pinecone = new Pinecone({ apiKey: PINECONE_API_KEY! });
  const idx = pinecone.index(PINECONE_INDEX_NAME);
  const docsIndex = idx.namespace(DOCS_NAMESPACE);

  if (dryRun) {
    console.log(`  [DRY RUN] Would delete vectors with prefix "${prefix}" for "${programa}"${sourceFile ? ` (file: ${sourceFile})` : ''}`);
    return 0;
  }

  // List vectors by prefix to count them, then delete
  const listed = await docsIndex.listPaginated({ prefix });
  const ids = (listed.vectors ?? []).map(v => v.id);

  // Paginate to get all IDs
  let paginationToken = listed.pagination?.next;
  while (paginationToken) {
    const page = await docsIndex.listPaginated({ prefix, paginationToken });
    ids.push(...(page.vectors ?? []).map(v => v.id));
    paginationToken = page.pagination?.next;
  }

  if (ids.length > 0) {
    for (let i = 0; i < ids.length; i += 1000) {
      await docsIndex.deleteMany(ids.slice(i, i + 1000));
    }
    console.log(`  Deleted ${ids.length} existing vectors for "${programa}"${sourceFile ? ` (file: ${sourceFile})` : ''}`);
  } else {
    console.log(`  No existing vectors found for "${programa}"${sourceFile ? ` (file: ${sourceFile})` : ''}`);
  }

  return ids.length;
}

// Backwards-compatible alias for CLI --delete-programa
async function deleteByPrograma(programa: string, dryRun: boolean = false): Promise<number> {
  return deleteDocVectors(programa, undefined, dryRun);
}

async function upsertDocChunks(
  chunks: ChunkResult[],
  metadata: { institution: string; programa: string; documentType: string; sourceFile: string; sourceUrl: string },
  dryRun: boolean = false
): Promise<void> {
  const programSlug = createProgramSlug(metadata.programa);

  const fileSlug = createProgramSlug(metadata.sourceFile.replace(/\.pdf$/i, ''));

  if (dryRun) {
    console.log(`\n  [DRY RUN] Would upsert ${chunks.length} chunks for ${metadata.programa} (file: ${metadata.sourceFile})`);
    for (const chunk of chunks) {
      const id = `doc_${programSlug}_${fileSlug}_${String(chunk.chunkIndex).padStart(3, '0')}`;
      console.log(`    ${id} | ${chunk.sectionTitle.substring(0, 50)} | p.${chunk.pageNumber} | ${chunk.text.length} chars`);
      console.log(`      "${chunk.text.substring(0, 120).replace(/\n/g, ' ')}..."`);
    }
    return;
  }

  // Delete existing vectors for this specific file before upserting (scoped, won't affect other files for same programa)
  await deleteDocVectors(metadata.programa, metadata.sourceFile);

  console.log(`  Generating embeddings for ${chunks.length} chunks...`);
  const embeddings = await createEmbeddingsBatch(chunks.map(c => c.text));

  const pinecone = new Pinecone({ apiKey: PINECONE_API_KEY! });
  const index = pinecone.index(PINECONE_INDEX_NAME);
  const docsIndex = index.namespace(DOCS_NAMESPACE);

  // Prepare vectors
  const vectors = chunks.map((chunk, i) => ({
    id: `doc_${programSlug}_${fileSlug}_${String(chunk.chunkIndex).padStart(3, '0')}`,
    values: embeddings[i],
    metadata: {
      institution: metadata.institution,
      programa: metadata.programa,
      documentType: metadata.documentType,
      sectionTitle: chunk.sectionTitle,
      pageNumber: chunk.pageNumber,
      sourceFile: metadata.sourceFile,
      sourceUrl: metadata.sourceUrl,
      chunkIndex: chunk.chunkIndex,
      text: chunk.text.substring(0, 10000), // Pinecone metadata limit
    } satisfies DocChunkMetadata,
  }));

  // Upsert in batches of 100
  const batchSize = 100;
  for (let i = 0; i < vectors.length; i += batchSize) {
    const batch = vectors.slice(i, i + batchSize);
    await docsIndex.upsert(batch);
    console.log(`  Upserted batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(vectors.length / batchSize)} (${batch.length} vectors)`);
  }
}

// ===========================================
// Main Processing
// ===========================================

async function processDocument(
  pdfPath: string,
  meta: ManifestEntry,
  dryRun: boolean = false
): Promise<number> {
  const sourceFile = basename(pdfPath);
  console.log(`\nProcessing: ${sourceFile}`);
  console.log(`  Institution: ${meta.institution} | Program: ${meta.programa} | Type: ${meta.documentType}`);

  // Extract text
  const text = await extractPdfText(pdfPath);

  // Chunk text
  const chunks = chunkText(text);
  console.log(`  Created ${chunks.length} chunks from ${text.length} chars`);

  if (chunks.length === 0) {
    console.log(`  WARNING: No chunks created (text too short or empty)`);
    return 0;
  }

  // Show chunk stats
  const avgSize = Math.round(chunks.reduce((sum, c) => sum + c.text.length, 0) / chunks.length);
  const sections = [...new Set(chunks.map(c => c.sectionTitle))];
  console.log(`  Avg chunk size: ${avgSize} chars | Sections: ${sections.length}`);

  // Upsert to Pinecone
  await upsertDocChunks(chunks, {
    institution: meta.institution,
    programa: meta.programa,
    documentType: meta.documentType,
    sourceFile,
    sourceUrl: meta.sourceUrl,
  }, dryRun);

  return chunks.length;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.log('Usage:');
    console.log('  npx tsx scripts/docs-ingestion.ts <pdf-path> --institution <inst> --programa "<name>"');
    console.log('  npx tsx scripts/docs-ingestion.ts <pdf-paths...> --manifest <manifest.json>');
    console.log('  npx tsx scripts/docs-ingestion.ts <pdf-path> --dry-run');
    console.log('  npx tsx scripts/docs-ingestion.ts --delete-programa "<name>"  # Delete all vectors for a programa');
    process.exit(1);
  }

  // Handle --delete-programa mode (standalone delete, no PDF needed)
  const deleteIdx = args.indexOf('--delete-programa');
  if (deleteIdx !== -1) {
    const programa = args[deleteIdx + 1];
    if (!programa) {
      console.error('Error: --delete-programa requires a programa name');
      process.exit(1);
    }
    const dryRun = args.includes('--dry-run');
    const deleted = await deleteByPrograma(programa, dryRun);
    console.log(dryRun ? '[DRY RUN]' : `Deleted ${deleted} vectors for "${programa}"`);
    return;
  }

  const dryRun = args.includes('--dry-run');
  const manifestIdx = args.indexOf('--manifest');
  const instIdx = args.indexOf('--institution');
  const progIdx = args.indexOf('--programa');

  // Collect PDF paths (everything that's not a flag or flag value)
  const flagArgs = new Set(['--dry-run', '--manifest', '--institution', '--programa', '--delete-programa']);
  const pdfPaths: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (flagArgs.has(args[i])) {
      if (args[i] !== '--dry-run') i++; // Skip flag value
      continue;
    }
    pdfPaths.push(resolve(args[i]));
  }

  if (pdfPaths.length === 0) {
    console.error('Error: No PDF paths provided');
    process.exit(1);
  }

  // Load manifest if provided
  let manifest: Record<string, ManifestEntry> = {};
  if (manifestIdx !== -1) {
    const manifestPath = resolve(args[manifestIdx + 1]);
    const manifestContent = await readFile(manifestPath, 'utf-8');
    manifest = JSON.parse(manifestContent);
    console.log(`Loaded manifest with ${Object.keys(manifest).length} entries`);
  }

  // Process each PDF
  let totalChunks = 0;
  let processed = 0;
  let failed = 0;

  for (const pdfPath of pdfPaths) {
    const filename = basename(pdfPath);

    // Get metadata from manifest, CLI args, or error
    let meta: ManifestEntry;
    if (manifest[filename]) {
      meta = manifest[filename];
    } else if (instIdx !== -1 && progIdx !== -1) {
      meta = {
        institution: args[instIdx + 1],
        programa: args[progIdx + 1],
        documentType: 'bases',
        sourceUrl: '',
      };
    } else {
      console.error(`Error: No metadata for ${filename}. Use --manifest or --institution + --programa`);
      failed++;
      continue;
    }

    try {
      const chunks = await processDocument(pdfPath, meta, dryRun);
      totalChunks += chunks;
      processed++;
    } catch (err) {
      console.error(`Error processing ${filename}:`, err);
      failed++;
    }
  }

  console.log(`\n${'='.repeat(50)}`);
  console.log(`Done! Processed: ${processed} | Failed: ${failed} | Total chunks: ${totalChunks}`);
  if (dryRun) console.log('[DRY RUN - nothing was upserted]');
}

main().catch(console.error);
