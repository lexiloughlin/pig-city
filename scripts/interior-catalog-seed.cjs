// The deployed release 1 catalog migration is immutable. Later catalog changes
// use separate versioned migrations. Runtime parity is checked by the isolated
// Hay Mill, Pig Post and interior tests against the complete migration chain.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createHash } = require('node:crypto');
const path = require('node:path');

const mode = process.argv[2] || '--check';
if (mode === '--write') throw Error('The deployed catalog migration is immutable. Create a new migration for catalog changes.');
assert.equal(mode, '--check', 'Expected --check');
const migration = path.resolve(__dirname, '../supabase/migrations/20261220052338_interior_furniture_catalog.sql');
const expected = 'd2dc5edfe3128bbbff9bce9eb27cbd76401599d6a959378ac24177275d764335';
const actual = createHash('sha256').update(readFileSync(migration)).digest('hex');
assert.equal(actual, expected, 'Deployed interior catalog SQL changed');
console.log('PASS deployed interior catalog release 1 checksum');
