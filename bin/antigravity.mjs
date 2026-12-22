#!/usr/bin/env node
// antigravity-plugin — standalone CLI: `npx @southcarpet/antigravity-plugin <command>`.
// Dispatches to scripts/commands/<name>.mjs so behaviour is identical to
// the Claude Code and Codex CLI hosts.
import processExit from '../scripts/lib/process-exit.cjs';
const { endProcess } = processExit;
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import { readFileSync, existsSync } from 'node:fs';
import { isPluginRoot, invalidPluginRootMessage } from '../scripts/lib/plugin-root.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
// ANTIGRAVITY_SCRIPT_ROOT names a directory that must hold this plugin's
// manifest (plugin.json) beside the command modules; checked before import.
const SCRIPT_ROOT_OVERRIDE = process.env.ANTIGRAVITY_SCRIPT_ROOT
  ? resolve(process.env.ANTIGRAVITY_SCRIPT_ROOT)
  : null;
const SCRIPT_ROOT = SCRIPT_ROOT_OVERRIDE ?? resolve(ROOT, 'scripts', 'commands');

const INSTALL_URL = 'https://antigravity.google/download';
const KNOWN = ['media', 'setup', 'review', 'rescue', 'task', 'vision', 'status', 'result', 'cancel', 'doctor'];
// Commands that shell out to `agy`. status/result/cancel/doctor only read
// disk state (doctor also probes agy read-only, but a missing agy is one of
// its findings, not a preflight failure: it never needs this fast-fail).
const AGY_REQUIRED = new Set(['setup', 'review', 'rescue', 'task', 'vision']);

/** Help text per command — flag/positional contract. */
const PREVIEW_HELP = '\n  --preview               show a fresh request; no probe, download or state write.\n' +
  '                          Aliases stay unresolved. Refuses background, wait,\n' +
  '                          continuation, request-id and show-result flags.\n';
const COMMAND_HELP = {
  media: 'Default model for analysis: Neon medium from agy models.\nUsage: media <file-path | youtube-url> [--prompt <text>] [--model <id> | --model-alias <alias>] [--expect <text>]... [--quality 360p|480p|720p] [--audio] [--transcript [--timestamps]] [--keep] [--output <path>] [--json] [--cwd <path>]',
  setup:
    'antigravity-plugin setup — one-time OAuth wizard.\n\n' +
    'Usage: antigravity-plugin setup [--skip-vision|--remove-vision] [--json]\n\n' +
    'Runs `agy --print` once so the OAuth URL surfaces. Idempotent.\n' +
    'Also registers the vision MCP server + one exact permission (skip with --skip-vision).\n' +
    '--remove-vision removes only persistent entries this plugin added.\n' +
    'Exits non-zero if `agy` is not on PATH.',
  review:
    'antigravity-plugin review — review uncommitted changes or a branch diff.\n\n' +
    'Usage: antigravity-plugin review [flags]\n\n' +
    'Flags:\n' +
    '  --base <ref>            base ref for a branch diff\n' +
    '  --scope <auto|working-tree|branch>\n' +
    '  --background            fork a worker, return immediately\n' +
    '  --wait                  block until the job finishes\n' +
    '  --continue              resume the last review conversation\n' +
    '  --conversation <id>     resume a specific conversation\n' +
    '  --model-alias <alias>   resolve a listed family (conflicts with --model)\n' +
    '  --model <id>            agy model id for this run\n' +
    '  --effort <low|medium|high|xhigh|agy-default>  agy reasoning effort for this run\n' +
    "  --focus <text>          narrow the review's attention (max 500 chars)\n" +
    '  --preview               show what would be sent, no agy call (conflicts with\n' +
    '                          --background, --wait, --continue, --conversation)\n' +
    '  --require-complete      refuse an incomplete input instead of a warning\n' +
    '  --show-result           after --wait, print the finished job instead of\n' +
    '                          the dispatch envelope (needs --wait --background)\n' +
    '  --findings-json         also return structured findings, checked against\n' +
    '                          the shipped schema, in details.findings\n' +
    '  --check-locations       heuristically check each path:line citation the\n' +
    '                          answer names against the sent diff\'s own hunks;\n' +
    '                          local only, adds nothing to the agy call\n' +
    '  --models <a,b>          run the same review against two different models\n' +
    '                          and compare their findings (needs --findings-json;\n' +
    '                          conflicts with --model, --model-alias, --background,\n' +
    '                          --wait, --continue, --conversation, --show-result,\n' +
    '                          --preview)\n' +
    '  --json                  emit JSON instead of markdown\n' +
    '  --cwd <path>            override working directory',
  rescue:
    'antigravity-plugin rescue — delegate a free-form task to agy.\n\n' +
    'Usage: antigravity-plugin rescue <prompt> [flags]\n\n' +
    'Flags:\n' +
    '  --background, --wait, --resume, --continue, --fresh\n' +
    '  --conversation <id>     resume a specific conversation\n' +
    '  --add-dir <path>        extra workspace dir (repeatable)\n' +
    '  --mode <plan|accept-edits>  agy execution mode for this run\n' +
    '  --model-alias <alias>   resolve a listed family (conflicts with --model)\n' +
    '  --model <id>            agy model id for this run\n' +
    '  --effort <low|medium|high|xhigh|agy-default>  agy reasoning effort for this run\n' +
    '  --show-result           after --wait, print the finished job instead of\n' +
    '                          the dispatch envelope (needs --wait --background)\n' +
    '  --request-id <id>       idempotent dispatch: a repeat of the same request\n' +
    '                          reports the existing job (needs --background)\n' +
    '  --json                  emit JSON instead of markdown\n' +
    '  --cwd <path>            override working directory',
  task:
    'antigravity-plugin task — free-form prompt with state tracking.\n\n' +
    'Usage: antigravity-plugin task <prompt> [flags]\n' +
    'Defaults to BACKGROUND. Use --foreground to inline, --wait to block.\n\n' +
    'Flags:\n' +
    '  --wait, --foreground, --background, --continue\n' +
    '  --conversation <id>     resume a specific conversation\n' +
    '  --add-dir <path>        extra workspace dir (repeatable)\n' +
    '  --mode <plan|accept-edits>  agy execution mode for this run\n' +
    '  --model-alias <alias>   resolve a listed family (conflicts with --model)\n' +
    '  --model <id>            agy model id for this run\n' +
    '  --effort <low|medium|high|xhigh|agy-default>  agy reasoning effort for this run\n' +
    '  --show-result           after a background --wait, print the finished\n' +
    '                          job instead of the dispatch envelope (needs --wait)\n' +
    '  --request-id <id>       idempotent dispatch: a repeat of the same request\n' +
    '                          reports the existing job (not with --foreground)\n' +
    '  --prompt-file <path>    read the prompt from a file (UTF-8, 512 KiB max)\n' +
    '                          instead of a positional prompt; cannot combine\n' +
    '                          with one. `-` reads stdin to EOF (standalone CLI\n' +
    '                          only; not available through a host wrapper)\n' +
    '  --json                  emit JSON\n' +
    '  --cwd <path>            override working directory',
  vision:
    'antigravity-plugin vision — ask agy to look at one or more images.\n\n' +
    'Usage: antigravity-plugin vision <image-path> [<image-path>...] [flags]\n\n' +
    'Flags:\n' +
    '  --prompt <text>         question to ask about the image(s)\n' +
    '  --model-alias <alias>   resolve a listed family (conflicts with --model)\n' +
    '  --model <id>            agy model id (default Neon medium from agy models)\n' +
    '  --expect <text>         repeatable; check this text against the answer\'s\n' +
    '                          `## Transcription` section after a completed run\n' +
    '                          (substring check, not a truth check of the image)\n' +
    '  --json                  emit JSON instead of markdown\n' +
    '  --cwd <path>            override working directory\n\n' +
    'Foreground only — no --background/--wait. Requires `setup` to have\n' +
    'registered the vision MCP server (skip with `setup --skip-vision`).',
  status:
    'antigravity-plugin status — list active/recent jobs or inspect one.\n\n' +
    'Usage: antigravity-plugin status [<job-id>] [flags]\n\n' +
    'Flags:\n' +
    '  --wait                  block until terminal state\n' +
    '  --timeout-ms <ms>       override wait timeout (default 15m)\n' +
    '  --exit-status           with a job id and --wait, exit by that job\'s\n' +
    '                          own outcome (0/1/2, or 3 on wait timeout)\n' +
    '                          instead of the usual 0\n' +
    '  --json                  emit JSON instead of markdown\n' +
    '  --cwd <path>            override working directory',
  result:
    "antigravity-plugin result — fetch a finished job's stored output.\n\n" +
    'Usage: antigravity-plugin result [<job-id>] [flags]\n\n' +
    'Flags:\n' +
    '  --head <n>             show the first n lines\n' +
    '  --tail <n>             show the last n lines\n' +
    '  --check-locations      heuristically check each path:line citation the\n' +
    '                         stored answer names against the job\'s own stored\n' +
    '                         request.hunks; works on a job reviewed without\n' +
    '                         the flag\n' +
    '  --check-current        tell whether a review job\'s input still matches\n' +
    '                         the repository now (match, changed or unknown);\n' +
    '                         a snapshot, read-only, git only, review jobs only\n' +
    '  --export <path>        write the stored record (the plain --json text)\n' +
    '                         to a NEW file; never overwrites\n' +
    '  --json                 emit JSON instead of markdown\n' +
    '  --cwd <path>           override working directory\n' +
    'Both --head and --tail may be given; markdown output notes a cut.\n' +
    'Exit codes: 0 completed, 1 failed/missing, 2 cancelled.',
  cancel:
    'antigravity-plugin cancel — terminate an active background job.\n\n' +
    'Usage: antigravity-plugin cancel [<job-id>] [flags]\n\n' +
    'Flags: --json, --cwd <path>',
  doctor:
    'antigravity-plugin doctor: read-only environment and configuration check.\n\n' +
    'Usage: antigravity-plugin doctor [flags]\n\n' +
    'Flags:\n' +
    '  --receipt               print a redacted compatibility receipt\n' +
    '  --json                  emit JSON instead of markdown\n' +
    '  --cwd <path>            override working directory\n\n' +
    'Checks Node version, the agy binary and version, which forwarded flags\n' +
    'agy --help lists, the vision configuration, and the job-state root.\n' +
    'Never runs OAuth, never calls a model, never writes a file, never opens\n' +
    'the network. Exit 0 for ok or warnings, 1 for problems.',
  update:
    'antigravity-plugin update — check npm for a newer plugin version.\n\n' +
    'Usage: antigravity-plugin update [--apply] [--json]\n\n' +
    'Standalone only; not a runtime verb, so no host exposes it.\n' +
    'Asks the npm registry for the latest published version (up to three\n' +
    'attempts inside one 25 s budget, cached 24 h), compares it with this copy,\n' +
    'and prints the update command\n' +
    'for each host found on PATH (Claude Code, Codex CLI, agy). It never\n' +
    'changes an installed copy by itself.\n\n' +
    'Flags:\n' +
    "  --apply                 run each present host's update command, printing it first\n" +
    '  --json                  emit JSON (a convenience; unstable in 3.x)\n' +
    'Env: ANTIGRAVITY_NO_UPDATE_CHECK=1 skips the registry call.',
};

for (const kind of ['task', 'rescue', 'vision', 'media']) COMMAND_HELP[kind] += PREVIEW_HELP;
COMMAND_HELP.rescue += '\n  --prompt-file <path>     UTF-8 file, 512 KiB max; - is standalone stdin.\n                          No positional prompt; preview also refuses --resume.\n';

const [, , raw, ...rest] = process.argv;
const arg0 = (raw || '').toLowerCase();

if (arg0 === '--version' || arg0 === '-v') {
  process.stdout.write(`${readVersion()}\n`);
  await endProcess(0);
}

if (!arg0 || arg0 === '-h' || arg0 === '--help' || arg0 === 'help') {
  const sub = (rest[0] || '').toLowerCase();
  if (arg0 === 'help' && sub) {
    if (COMMAND_HELP[sub]) {
      process.stdout.write(`${COMMAND_HELP[sub]}\n`);
      await endProcess(0);
    }
    process.stderr.write(`antigravity-plugin: no help for '${rest[0]}'.\n`);
    suggest(sub);
    await endProcess(2);
  }
  printHelp();
  await endProcess(0);
}

// `update` is a dispatcher convenience like `help`/`--version`, not a ninth
// runtime verb: it stays out of KNOWN and out of every host surface.
if (arg0 === 'update') {
  if (rest.includes('--help') || rest.includes('-h')) {
    process.stdout.write(`${COMMAND_HELP.update}\n`);
    await endProcess(0);
  }
  try {
    const { runUpdate } = await import('../scripts/lib/update.mjs');
    await endProcess(await runUpdate(rest, { cwd: process.cwd() }));
  } catch (err) {
    process.stderr.write(`antigravity-plugin: ${err?.message ?? err}\n`);
    await endProcess(1);
  }
}

if (!KNOWN.includes(arg0)) {
  process.stderr.write(`antigravity-plugin: unknown command '${raw}'.\n`);
  suggest(arg0);
  await endProcess(2);
}

if (rest.includes('--help') || rest.includes('-h')) {
  process.stdout.write(`${COMMAND_HELP[arg0]}\n`);
  await endProcess(0);
}

// Friendly preflight: AGY_BIN set but missing → install URL + exit 127.
const removingVision = arg0 === 'setup' && rest.includes('--remove-vision');
const previewOnly = ['review', 'task', 'rescue', 'vision', 'media'].includes(arg0) && rest.slice(0, rest.indexOf('--') < 0 ? rest.length : rest.indexOf('--')).includes('--preview');
if (AGY_REQUIRED.has(arg0) && !previewOnly && !removingVision && process.env.AGY_BIN && !existsSync(process.env.AGY_BIN)) {
  process.stderr.write(
    `antigravity-plugin: \`agy\` not found at AGY_BIN=${process.env.AGY_BIN}.\n` +
    `Install Google Antigravity CLI from ${INSTALL_URL} or unset AGY_BIN.\n`,
  );
  await endProcess(127);
}

if (SCRIPT_ROOT_OVERRIDE && !isPluginRoot(SCRIPT_ROOT_OVERRIDE)) {
  process.stderr.write(`${invalidPluginRootMessage(SCRIPT_ROOT_OVERRIDE, arg0)}\n`);
  await endProcess(1);
}

const modPath = resolve(SCRIPT_ROOT, `${arg0}.mjs`);
if (!existsSync(modPath)) {
  process.stderr.write(`antigravity-plugin: command module not found at ${modPath}.\n`);
  await endProcess(2);
}

let cmd;
try {
  cmd = await import(pathToFileURL(modPath).href);
} catch (err) {
  if (err?.code === 'ERR_MODULE_NOT_FOUND') {
    process.stderr.write(`antigravity-plugin: command '${arg0}' is not implemented yet.\n`);
    await endProcess(2);
  }
  process.stderr.write(`antigravity-plugin: ${err?.message ?? err}\n`);
  await endProcess(1);
}

const run = cmd.run ?? cmd.default;
if (typeof run !== 'function') {
  process.stderr.write(`antigravity-plugin: command '${arg0}' has no exported run().\n`);
  await endProcess(2);
}

try {
  const code = await run(rest, { host: 'standalone', cwd: process.cwd() });
  await endProcess(typeof code === 'number' ? code : 0);
} catch (err) {
  process.stderr.write(`antigravity-plugin: ${err?.message ?? err}\n`);
  await endProcess(1);
}

function readVersion() {
  try {
    const raw = readFileSync(resolve(ROOT, 'plugin.json'), 'utf8');
    const parsed = JSON.parse(raw);
    return parsed?.version || '0.0.0';
  } catch {
    return '0.0.0';
  }
}

function suggest(input) {
  const guess = closest(input, KNOWN);
  if (guess) process.stderr.write(`Did you mean '${guess}'?\n`);
  else printHelp(process.stderr);
}

/** Closest match by Levenshtein, with a length-scaled threshold. */
function closest(input, choices) {
  if (!input) return null;
  let best = null;
  let bestScore = Infinity;
  for (const c of choices) {
    const d = levenshtein(input, c);
    if (d < bestScore) { bestScore = d; best = c; }
  }
  const threshold = Math.min(3, Math.max(1, Math.floor(input.length / 2)));
  return bestScore <= threshold ? best : null;
}

function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  const dp = new Array(n + 1);
  for (let j = 0; j <= n; j++) dp[j] = j;
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      dp[j] = a[i - 1] === b[j - 1]
        ? prev
        : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = tmp;
    }
  }
  return dp[n];
}

function printHelp(stream = process.stdout) {
  stream.write([
    `antigravity-plugin v${readVersion()} — delegate to Google Antigravity (agy)`,
    '',
    'Usage:',
    '  npx @southcarpet/antigravity-plugin <command> [args]',
    '  npx @southcarpet/antigravity-plugin help <command>      detailed help for a command',
    '  npx @southcarpet/antigravity-plugin --version           print version and exit',
    '',
    'Commands:',
    '  setup      One-time interactive OAuth wizard',
    '  review     Review uncommitted changes (--base <ref> for a branch diff)',
    '  rescue     Hand a task off to agy (investigate, fix, refactor, ...)',
    '  task       Free-form prompt with state tracking',
    '  media      Read audio, video or a YouTube transcript',
    '  vision     Ask agy to look at one or more images',
    '  status     List active/recent delegation jobs',
    '  result     Fetch the result of a finished job',
    '  cancel     Cancel a running job',
    '  doctor     Read-only environment and configuration check',
    '',
    'Standalone only (not a runtime verb):',
    '  update     Check npm for a newer version; --apply runs each host\'s update command',
    '',
    'Common output flag: --json. Other flags vary by command; see help <command>.',
    'Env: AGY_BIN, ANTIGRAVITY_NO_UPDATE_CHECK, ANTIGRAVITY_SCRIPT_ROOT (testing only)',
    '',
    `Install agy: ${INSTALL_URL}`,
    'Docs:        https://github.com/SouthCarpet/antigravity-plugin',
    '',
  ].join('\n'));
}
