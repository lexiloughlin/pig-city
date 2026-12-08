'use strict';

const fs = require('node:fs');
const path = require('node:path');

const GUIDE_PATH = 'docs/PLAYER_GUIDE.md';
const INDEX_SOURCES = [
  GUIDE_PATH,
  'docs/RAG_ASSISTANT.md',
  'docs/SQL_CHAT.md',
  'DATABASE_COVERAGE_AUDIT.md',
  'MASTER_DATABASE_ARCHITECTURE.md',
  'MASTER_ERD.md',
  'DATA_DICTIONARY.md',
  'DATABASE_EXPANSION_ROADMAP.md',
  'DATABASE_MIGRATION_HISTORY.md',
  'FEATURE_DEPENDENCIES.md',
  'ECONOMY_CONFIGURATION.md',
  'FEATURE_IMPLEMENTATION_CHECKLIST.md',
  'DATABASE_QUERIES.sql'
];
const MAX_CHARS = 1200;

function splitLongParagraph(paragraph, limit) {
  const pieces = [];
  let rest = paragraph.trim();
  while (rest.length > limit) {
    let splitAt = rest.lastIndexOf(' ', limit);
    if (splitAt < 1) splitAt = limit;
    pieces.push(rest.slice(0, splitAt).trim());
    rest = rest.slice(splitAt).trim();
  }
  if (rest) pieces.push(rest);
  return pieces;
}

function chunkMarkdown(markdown, maxChars = MAX_CHARS, initialHeading = 'Player guide') {
  if (typeof markdown !== 'string' || !Number.isInteger(maxChars) || maxChars < 100
      || typeof initialHeading !== 'string' || !initialHeading.trim()) {
    throw new TypeError('Expected Markdown text and a chunk limit of at least 100 characters.');
  }
  const chunks = [];
  let heading = initialHeading.trim().slice(0, 160);
  let sectionLines = [];
  let chunkIndex = 0;

  function flushSection() {
    const body = sectionLines.join('\n').trim();
    sectionLines = [];
    if (!body) return;
    const paragraphs = splitLongParagraph(body, maxChars);
    let content = '';
    for (const paragraph of paragraphs) {
      const next = content ? `${content}\n\n${paragraph}` : paragraph;
      if (next.length > maxChars && content) {
        chunks.push({chunk_index: chunkIndex++, heading, content});
        content = paragraph;
      } else {
        content = next;
      }
    }
    if (content) chunks.push({chunk_index: chunkIndex++, heading, content});
  }

  for (const line of markdown.replace(/\r\n/g, '\n').split('\n')) {
    const match = /^(#{1,3})\s+(.+)$/.exec(line);
    if (match) {
      flushSection();
      heading = match[2].trim().slice(0, 160);
    } else {
      sectionLines.push(line);
    }
  }
  flushSection();
  return chunks;
}

async function main() {
  const baseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!baseUrl || !serviceRoleKey) {
    throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the environment.');
  }
  let total = 0;
  for (const sourcePath of INDEX_SOURCES) {
    const source = fs.readFileSync(path.resolve(__dirname, '..', sourcePath), 'utf8');
    const label = path.basename(sourcePath);
    const chunks = chunkMarkdown(source, MAX_CHARS, label);
    if (!chunks.length) throw new Error(`No documentation passages were found in ${sourcePath}.`);

    const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/rest/v1/rpc/replace_pigcity_knowledge_chunks`, {
      method: 'POST',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({p_source_path: sourcePath, p_chunks: chunks})
    });
    if (!response.ok) {
      throw new Error(`Supabase rejected the index update for ${sourcePath} (HTTP ${response.status}).`);
    }
    const indexed = await response.json();
    if (!Number.isInteger(indexed) || indexed !== chunks.length) {
      throw new Error(`Expected ${chunks.length} passages for ${sourcePath}, received ${indexed}.`);
    }
    total += indexed;
  }
  console.log(`Indexed ${total} passages from ${INDEX_SOURCES.length} game and database documentation sources.`);
}

module.exports = {chunkMarkdown, GUIDE_PATH, INDEX_SOURCES, MAX_CHARS};

if (require.main === module) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
