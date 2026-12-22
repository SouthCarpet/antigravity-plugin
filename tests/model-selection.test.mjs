// Oracles: the account listing, the documented default, and the CLI effort contract.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { Linter } from 'eslint';
import { parseModelsListing, selectAliasModel } from '../scripts/lib/model-alias.mjs';
import { resolveModelsPair } from '../scripts/lib/review-compare.mjs';
import * as jobs from '../scripts/lib/job-helpers.mjs';
import { captureStdio } from './helpers/capture-stdio.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => readFileSync(join(root, file), 'utf8');
const listing = read('tests/fixtures/models-agy-1.6.1.txt');
const { rows } = parseModelsListing(listing);

test('the four new families select only listed variants at the requested effort', () => {
  for (const [family, id] of Object.entries({
    neon: 'gemini-4-neon-xhigh', carbon: 'gemini-4-carbon-medium',
    helium: 'gemini-helium-xhigh', hydrogen: 'gemini-4-hydrogen-xhigh',
  })) {
    const effort = family === 'carbon' ? 'medium' : 'xhigh';
    assert.deepEqual(selectAliasModel(rows, family, effort), { ok: true, model: id });
  }
  assert.match(selectAliasModel(rows, 'carbon', 'xhigh').reason, /effort mismatch/);
});

test('pro excludes Orchestrator even when no other pro id exists', () => {
  assert.match(selectAliasModel(rows, 'pro', 'high').reason, /family absent/);
  const model = 'gemini-3.1-pro-high';
  assert.deepEqual(selectAliasModel([...rows, { id: model }], 'pro', 'high'), { ok: true, model });
});

test('review compares two xhigh aliases with one listing', async () => {
  let calls = 0;
  const pair = await resolveModelsPair(['alias:neon', 'alias:helium'], {
    effort: 'xhigh', probe: async () => { calls++; return { ok: true, text: listing }; },
  });
  assert.equal(calls, 1);
  assert.deepEqual(pair.resolved?.map(item => item.model), ['gemini-4-neon-xhigh', 'gemini-helium-xhigh']);
});

test('CLI effort values include xhigh and all published choice lists agree', () => {
  assert.deepEqual(jobs.EFFORT_CHOICES, ['low', 'medium', 'high', 'xhigh', 'agy-default']);
  const files = ['README.md', 'SKILL.md', 'plugin.json', 'docs/COMMANDS.md', 'docs/COMPATIBILITY.md',
    ...sources(['bin', 'scripts', 'commands', 'agy-skills', 'agents', '.agents', '.cursor', '.claude-plugin', '.codex-plugin'])];
  for (const file of files) {
    for (const line of read(file).split('\n')) {
      if (/^\s*(?:\*|\/\/)/.test(line) || !/low.{1,14}medium.{1,14}high/.test(line)) continue;
      if (/available:|valid:|expected low|probe-effort-xhigh/.test(line)) continue;
      assert.match(line, /high.{1,14}xhigh/, file + ': ' + line);
    }
  }
});

function sources(dirs) {
  return dirs.flatMap(dir => readdirSync(join(root, dir), { recursive: true })
    .filter(file => /\.(?:[cm]?js|mdc?|json|ya?ml|sh)$/.test(file))
    .map(file => join(dir, file)));
}

// A model id names a version, a size, a family or an effort level after its vendor prefix; the
// host name claude-code names none. Limits: an id joined from parts ('claude-' + family) is not
// seen, and neither is an id with none of these parts ('gemini-ultra').
const FAMILY_WORDS = new Set(['neon', 'carbon', 'helium', 'hydrogen', 'flash', 'argon', 'pro',
  'sonnet', 'opus', 'haiku', 'fable', 'orchestrator']);
const EFFORT_WORDS = new Set(['low', 'medium', 'high', 'xhigh']);
const namesModel = part => /^\d/.test(part) || FAMILY_WORDS.has(part) || EFFORT_WORDS.has(part);

function modelIds(text) {
  return (text.match(/\b(?:gemini|claude|gpt-oss)-[\w.-]+/gi) ?? [])
    .filter(name => name.toLowerCase().split(/[-.]/).slice(1).some(namesModel));
}

// The string and template literals of a module. Comments and regular expressions are not read.
function literalStrings(source) {
  const found = [];
  const collect = { create: () => ({
    Literal(node) { if (typeof node.value === 'string') found.push(node.value); },
    TemplateElement(node) { found.push(node.value.raw); },
  }) };
  const messages = new Linter().verify(source, [{ languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
    plugins: { inventory: { rules: { collect } } }, rules: { 'inventory/collect': 'error' } }]);
  assert.deepEqual(messages.filter(message => message.fatal), []);
  return found;
}

function fixedModelIds(file) {
  const source = read(file);
  const texts = /\.[cm]?js$/.test(file) ? literalStrings(source) : [source.replace(/^\s*#.*$/gm, '')];
  return texts.flatMap(modelIds);
}

test('runtime defaults contain no fixed model ids', () => {
  for (const file of sources(['bin', 'scripts'])) assert.deepEqual(fixedModelIds(file), [], file);
});

const HARD_CODED_IDS = ['gemini-3.5-pro', 'gemini-4-neon', 'claude-sonnet-5-5', 'gpt-oss-120b', 'gemini-helium',
  'gemini-xenon-medium', 'claude-mythos-low'];
for (const quote of ['"', "'", '`']) {
  test(`the model id check reads ids in ${quote} quotes`, () => {
    const source = HARD_CODED_IDS.map((id, i) => `const model${i} = ${quote}${id}${quote};`).join('\n');
    assert.deepEqual(literalStrings(source).flatMap(modelIds), HARD_CODED_IDS);
  });
}

test('the model id check ignores host names, family tokens and dated comments', () => {
  const source = [
    'const host = "claude-code";',
    "const manifest = '.claude-plugin/plugin.json';",
    "const aliases = ['neon', 'gpt-oss'];",
    '// measured on gemini-3.5-pro',
    '/* probed with claude-sonnet-5-5 */',
    'const seconds = 20; // measured on gemini-4-neon-medium',
  ].join('\n');
  assert.deepEqual(literalStrings(source).flatMap(modelIds), []);
});

for (const [name, text, expected, reason] of [
  ['live listing', listing, 'gemini-4-neon-medium'],
  ['newest', 'gemini-4-neon-medium\tA\ngemini-5-neon-medium\tB', 'gemini-5-neon-medium'],
  ['only older medium', 'gemini-4-neon-medium\tA\ngemini-5-neon-high\tB', null, 'Neon medium unavailable'],
  ['missing medium', 'gemini-4-neon-high\tA', null, 'Neon medium unavailable'],
  ['missing family', 'gemini-4-carbon-medium\tPrivate', null, 'Neon family absent'],
  ['Orchestrator alone', 'gemini-pro-orchestrator-neon\tPrivate', null, 'Neon family absent'],
  ['exit failure', null, null, 'listing failed'],
  ['empty', '', null, 'empty listing'],
  ['malformed', 'Private', null, 'unparsable listing'],
  ['flag injection', '-neon-medium\tPrivate', null, 'unparsable listing'],
]) {
  test('vision and media default with ' + name, async () => {
    let calls = 0;
    const probe = async () => {
      calls++;
      return text === null ? { ok: false, reason: 'unsafe\ntext' } : { ok: true, text };
    };
    const cap = captureStdio();
    try {
      const result = await jobs.resolveVisualModel('vision', {}, probe);
      assert.deepEqual(result, { ok: true, model: expected, request: {} });
      assert.equal(calls, 1);
      assert.equal(cap.err.join(''), reason
        ? 'antigravity:vision: warning: ' + reason + '. Using the agy default.\n' : '');
    } finally { cap.restore(); }
  });
}

test('exact id skips the default and explicit alias probes once, even on failure', async () => {
  let calls = 0;
  const probe = async () => { calls++; return { ok: true, text: listing }; };
  assert.equal((await jobs.resolveVisualModel('media', { model: 'exact' }, probe)).model, 'exact');
  assert.equal(calls, 0);
  assert.equal((await jobs.resolveVisualModel('media', { 'model-alias': 'carbon' }, probe)).model,
    'gemini-4-carbon-medium');
  assert.equal(calls, 1);
  assert.equal((await jobs.resolveVisualModel('media', { 'model-alias': 'flash' }, probe)).ok, false);
  assert.equal(calls, 2);
});
