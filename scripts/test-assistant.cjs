'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chunkMarkdown, GUIDE_PATH, INDEX_SOURCES, MAX_CHARS} = require('./index-assistant-docs.cjs');

const guide = fs.readFileSync(path.join(__dirname, '..', GUIDE_PATH), 'utf8');
const chunks = chunkMarkdown(guide);
assert.ok(chunks.length > 1, 'The guide should produce multiple retrieval passages.');
assert.equal(chunks[0].heading, 'Controls');
assert.ok(chunks.every(chunk => chunk.content.length <= MAX_CHARS), 'Every passage must stay within the retrieval limit.');
assert.deepEqual(chunks.map(chunk => chunk.chunk_index), chunks.map((_, index) => index));
assert.ok(chunks.some(chunk => /cloud sync/i.test(chunk.content)));
assert.ok(INDEX_SOURCES.includes('DATA_DICTIONARY.md'));
assert.ok(INDEX_SOURCES.includes('DATABASE_QUERIES.sql'));
assert.ok(INDEX_SOURCES.includes('docs/SQL_CHAT.md'));
for (const source of INDEX_SOURCES) {
  const content = fs.readFileSync(path.join(__dirname, '..', source), 'utf8');
  const sourceChunks = chunkMarkdown(content, MAX_CHARS, path.basename(source));
  assert.ok(sourceChunks.length > 0, `${source} should produce indexable passages.`);
  assert.ok(sourceChunks.length <= 200, `${source} must stay within the database RPC chunk limit.`);
}

const longText = `# Guide\n\n${'word '.repeat(400)}`;
assert.ok(chunkMarkdown(longText, 200).every(chunk => chunk.content.length <= 200));
assert.throws(() => chunkMarkdown(null), TypeError);
console.log(`PASS assistant documentation indexing: ${INDEX_SOURCES.length} sources and ${chunks.length} guide passages`);
