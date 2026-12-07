'use strict';
// Generates the reference rows of the City Development Pathway from assets/js/city-progression.js, so the
// database definitions cannot drift from the rules the game runs.
//
//   node scripts/build-city-progression-sql.cjs            print the INSERT statements
//   node scripts/build-city-progression-sql.cjs --write    replace the generated block in the migration
//
// An applied migration is never edited. For a new definition version, write a new migration and point FILE at it.
const fs = require('node:fs');
const path = require('node:path');
const P = require('../assets/js/city-progression');

const FILE = path.join(__dirname, '../supabase/migrations/20261207010000_city_development_pathway.sql');
const BEGIN = '-- BEGIN GENERATED DEFINITIONS (scripts/build-city-progression-sql.cjs)';
const END = '-- END GENERATED DEFINITIONS';

const q = value => (value === null || value === undefined ? 'null' : "'" + String(value).replace(/'/g, "''") + "'");
const json = value => q(JSON.stringify(value)) + '::jsonb';
const rows = (table, columns, list) => list.length
  ? `insert into public.${table}\n  (${columns.join(', ')})\nvalues\n` + list.map(r => '  (' + r.join(', ') + ')').join(',\n') + ';\n'
  : '';

function build() {
  const out = [];
  out.push(rows('city_development_stages', ['stage_number', 'stage_key', 'name', 'description', 'level_from', 'level_to'],
    P.STAGES.map(s => [s.number, q(s.key), q(s.name), q(s.description), s.from, s.to])));
  out.push(rows('city_development_branches', ['branch_key', 'name', 'description', 'icon_key', 'sort_order'],
    P.BRANCHES.map((b, i) => [q(b.key), q(b.name), q(b.description), q(b.icon), i + 1])));
  out.push(rows('city_branch_tiers', ['branch_key', 'tier', 'title', 'xp_required'],
    P.BRANCHES.flatMap(b => b.tiers.map((title, i) => [q(b.key), i + 1, q(title), P.BRANCH_TIERS[i]]))));
  // Highest level first, so each row's next_level already exists.
  out.push(rows('city_level_definitions',
    ['level_number', 'definition_version', 'level_key', 'stage_number', 'name', 'description', 'icon_key', 'xp_required', 'is_major', 'status', 'waits_for', 'next_level'],
    P.LEVELS.slice().reverse().map(l => [l.number, P.VERSION, q(l.key), l.stage, q(l.name), q(l.description), q(l.icon), l.xp, l.major, q(l.status), q(l.needs), l.number < 50 ? l.number + 1 : 'null'])));
  out.push(rows('city_level_prerequisites', ['level_number', 'requires_level'], P.LEVELS.filter(l => l.number > 1).map(l => [l.number, l.number - 1])));
  out.push(rows('city_level_requirements', ['requirement_key', 'level_number', 'sort_order', 'metric', 'params', 'target', 'counts_for_assessment', 'label', 'hint'],
    P.LEVELS.flatMap(l => l.requirements.map(r => [q(r.key), l.number, r.order, q(r.metric), json(r.params), r.target === null ? 'null' : r.target, r.assessed, q(r.label), q(r.hint)]))));
  out.push(rows('city_milestone_rewards', ['level_number', 'reward_kind', 'amount'], P.LEVELS.map(l => [l.number, q('coins'), l.coins])));
  out.push(rows('city_unlockables', ['unlock_key', 'kind', 'content_key', 'level_number', 'collection_key'],
    P.UNLOCKS.map(u => [q(u.key), q(u.kind), q(u.content), u.level, q(u.collection)])));
  out.push(rows('city_xp_sources', ['source_key', 'definition_version', 'name', 'branch_key', 'metric', 'params', 'unit_size', 'tiers', 'sort_order'],
    P.XP_SOURCES.map((s, i) => [q(s.key), P.VERSION, q(s.name), q(s.branch), q(s.metric), json(s.params), s.unit, json(s.tiers), i + 1])));
  return out.join('\n');
}

if (require.main === module) {
  const sql = build();
  if (process.argv.includes('--write')) {
    const text = fs.readFileSync(FILE, 'utf8');
    const a = text.indexOf(BEGIN), b = text.indexOf(END);
    if (a < 0 || b < a) throw Error('Generated block markers not found in ' + FILE);
    fs.writeFileSync(FILE, text.slice(0, a) + BEGIN + '\n' + sql + text.slice(b));
    console.log('city progression: definitions written to ' + path.basename(FILE));
  } else process.stdout.write(sql);
}

module.exports = { build };
