// Oracles: the account listing, the documented default, and the CLI effort contract.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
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
    .filter(file => /\.(?:[cm]?js|mdc?|json|ya?ml)$/.test(file))
    .map(file => join(dir, file)));
}

test('runtime defaults contain no fixed model ids', () => {
  for (const file of sources(['bin', 'scripts'])) {
    const source = read(file).replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(source, /(?:gemini|claude|gpt-oss)-[\w.-]+-(?:low|medium|high|xhigh)\b/i, file);
  }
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
