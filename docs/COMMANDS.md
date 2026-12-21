# Commands reference

This is the argument and execution reference for the ten public 3.x verbs,
and for the standalone `update` convenience at the end. The broader
versioning, output, environment, and state promises are in the
[3.x compatibility contract](./COMPATIBILITY.md).

## Invocation forms

All hosts route to the same `scripts/commands/<verb>.mjs` implementation:

```text
/antigravity:<verb> ...                              # Claude Code
$antigravity <verb> ...                              # Codex CLI
/antigravity:<verb> ...                              # agy interactive TUI (copied plugin tree)
npx @southcarpet/antigravity-plugin <verb> ...       # standalone; also the agy fallback that always works
node bin/antigravity.mjs <verb> ...                  # standalone from a checkout
```

`npx @southcarpet/antigravity-plugin <verb>` is the supported standalone
invocation. After install the binary name remains `antigravity-plugin`.

Documented value flags require a following token. `--` ends flag parsing.
Repeating a scalar value flag uses its last value; repeating `--add-dir`
preserves all values. Unknown flags return exit 1 with
`antigravity:<verb> — unknown flag --<name>; put prompt text after --`.
Put prompt words that begin with `--` after the `--` terminator. Undocumented
extra positionals may be ignored and may become errors in 3.x.

`--cwd <path>` changes the working directory used to resolve the workspace on
every verb except `setup`. A Git repository root is used when one can be
found; otherwise the supplied/current directory is the workspace.

When `agy` is missing, every verb that runs it except `setup` exits 1 with
one line, `antigravity:<verb> — \`agy\` is not on PATH (<reason>). Run
/antigravity:setup.`, before it writes a job record or starts anything;
`setup` keeps its own line and exit 2. `review` collects the diff first: with
nothing to review it prints the `no_changes` result and exits 0 without
touching `agy`; with changes to send and no `agy` it prints the line and
exits 1.

## Execution budgets and failure messages

Foreground and background jobs have a 30-minute agy execution budget.
`ANTIGRAVITY_AGY_TIMEOUT_MS` sets a positive integer number of milliseconds
(at most 2147483647); exactly `0` disables the budget. Invalid values are
ignored with a warning. Background jobs store this setting at enqueue and
use the full stored budget when the worker starts agy, excluding queue time.
Older job records without the setting use 30 minutes.

Every print-mode invocation forwards agy's own `--print-timeout` as the job
budget plus 60 seconds, rounded up to whole seconds (`1860s` for the
30-minute default). A `0` plugin budget ("no deadline") still forwards a fixed `24h`.
The plugin still enforces its own budget (`ANTIGRAVITY_AGY_TIMEOUT_MS`, the
`timeoutMs` deadline with 60 seconds of headroom); the forwarded
`--print-timeout` is the agy-side backstop.
Before 1.2.6, agy's default was `5m0s` and a literal `0` meant an immediate
timeout. Since 1.2.6 the default is unlimited; agy 1.2.7 help lists `0s`,
where `0` waits until the turn completes (`agy-help-1.2.7.txt`). The raw
1.2.7 `--print-timeout 0` probe answered `ZERO` and exited 0
(`raw-print-timeout-zero.txt`). The raw `--print-timeout 4s` probe printed
`[agy] print timeout after 4s with turn in progress; returning partial output`,
exited 0, and returned an empty response (`raw-print-timeout-short.txt`).

When the budget expires, the plugin terminates the agy process tree and
stores a failed job with `agy did not finish within <ms> ms`. Output above
16 MiB on stdout or 4 MiB on stderr also terminates the tree and fails with
`agy output exceeded <n> bytes`. Only output received before the offending
chunk is retained; a partial answer is never reported as success.

A foreground verb interrupted with Ctrl+C terminates agy and its child
processes before it exits, on every platform. On Windows the same holds for
Ctrl+Break and for a closed terminal window (see
[Windows console windows](./COMPATIBILITY.md#windows-console-windows-320)).

Final output is collected until stdio closes. Inherited pipes that remain
open five seconds after exit are closed with the stored warning
`agy stdio did not close within 5000 ms after exit`.

A worker launch failure prints
`antigravity:<verb> — failed: Worker launch failed: <reason>`, stores a
failed job, and exits 1 without a queued response. Git commands time out
after 120000 ms and update steps after 600000 ms, reporting
`<command> timed out after <ms> ms`.

For background `review`, `rescue`, and `task`, the separate `--wait` deadline
does not cancel an unfinished job or replace the queued JSON response already
written to stdout. It returns the verb's existing nonzero exit and writes
`antigravity:<verb> — wait timed out; job <id> is still <status>. Run
/antigravity:status <id>.` to stderr. If the record disappears while waiting,
the line is `antigravity:<verb> — job record vanished while waiting.`

## Denied runs: resuming and the interactive prompt

`review`, `rescue`, and `task` accept `--conversation <id>` to resume a
specific agy conversation; `vision` has no conversation concept and is never
resumable. When one of the three is denied in the foreground, its own denial
line on stderr is followed by one more line naming the exact command that
resumes the same conversation, with the id agy itself reported:
`antigravity:<verb> — resume with: /antigravity:<verb> --conversation <id>`.
This line appears only when the run was an actual denial and agy reported a
conversation id for it; it is never printed with an invented or missing id.

On a foreground `review`/`rescue`/`task` invocation that ends denied, the
runtime also asks once, on the terminal itself, whether to retry the same
conversation or stop. The plugin never offers to grant a permission and never
writes a settings file from this prompt. It asks only when every one of these
holds: `--json` was not passed; both `stdin` and `stdout` are a real
interactive terminal; and the process was not spawned by a host wrapper.
Claude Code and the agy TUI both reach every verb through the same wrapper
snippet (`scripts/lib/host-bootstrap.cjs`), which sets
`ANTIGRAVITY_HOST_WRAPPER=1` on every child it spawns — so neither host is
ever asked, even when its own process happens to inherit a real terminal,
because the plugin's output there goes to a model, not a person at a
keyboard. A background job is never asked either; the prompt exists only on
the foreground path. Choosing "stop" leaves the exit code the run already
had. Choosing "retry" re-runs the same verb against the same conversation
exactly once; a second denial is reported the same way and the plugin stops
— it never asks a second time.

## Summary

| Verb | Positional arguments | Default execution |
|---|---|---|
| `setup` | none | foreground only |
| `review` | none | foreground |
| `rescue` | prompt words | foreground |
| `task` | prompt words | background |
| `media` | one audio/video path or one YouTube video URL | foreground only |
| `vision` | one or more image paths | foreground only |
| `status` | optional job reference | foreground state read; optionally waits |
| `result` | optional job reference | foreground state read |
| `cancel` | optional job reference | foreground control operation |
| `doctor` | none | foreground, read-only state read |

## `setup`

```text
setup [--skip-vision] [--remove-vision] [--json]
```

- `--skip-vision` runs the agy OAuth probe but leaves all vision configuration
  untouched.
- `--remove-vision` skips the agy probe and removes only plugin-owned vision
  configuration described in [COMPATIBILITY.md](./COMPATIBILITY.md#vision-configuration).
- If both flags are supplied, the current implementation takes the
  `--remove-vision` path. Relying on that combination is not recommended.

Setup is always foreground. With `--json`, it emits a JSON result and sends sign-in output to stderr. A normal setup probes
`agy --version`, then runs an interactive authenticated `agy --print` call
with inherited terminal streams. It enables vision only after that probe exits
successfully.

Right after the `using <bin> v<version>` line, when that version is
`beyond_measured` or `unmeasured` (see [`doctor`](#doctor) and
[COMPATIBILITY.md](./COMPATIBILITY.md#supported-matrix)), setup prints one
more line: `antigravity:setup — agy <v> is newer than the last measured
version <newest>; see docs/COMPATIBILITY.md.` (or `... is not in the
measured matrix; see docs/COMPATIBILITY.md.`). Setup never refuses to run
on an unmeasured or newer version; the line is advisory only.

Exit status is 0 on success, 1 when vision configuration/removal or spawning
fails, and 2 when the agy version probe cannot find or run agy. That probe
waits up to 20 seconds and setup does not retry it. A nonzero exit
from the interactive agy call is passed through unchanged. The standalone
dispatcher can return 127 earlier when an explicit `AGY_BIN` path is missing.

After successful OAuth, setup checks for Neon medium on the newest Neon version
with `agy models`. A valid listing without that variant
prints a warning. A failed or malformed listing prints "could not check
whether the default model is still available". This check does not change
exit codes. `--json` adds `details.defaultModelCheck` with `present`,
`absent`, or `unknown`. Removal skips this check.

Setup JSON mode forwards sign-in probe stdout to stderr, so sign-in URLs remain visible.
`setup --remove-vision --json` returns one envelope with `answer` describing removal,
including when no plugin-owned entries exist.

## `doctor`

```text
doctor [--receipt] [--json] [--cwd <path>]
```

Read-only environment and configuration check. Unlike `setup`, `doctor`
never runs OAuth, never calls a model, never writes a file, and never opens
the network: it reads `process.version`, `package.json` `engines.node`,
`agy --version`, `agy --help`, the two agy config files `setup`'s vision
step writes, and the job-state root. There is no `--live` flag: `setup`
already is this plugin's live probe, so a read-only verb stays read-only.

Six checks, one line each in markdown mode:

1. **Media.** Local yt-dlp and ffmpeg paths, yt-dlp version, and the size cap.
2. **Node.** `process.version` compared against `package.json`'s
   `engines.node` (`>=22.3.0`): `ok` or `incompatible`.
3. **agy binary.** The resolved path (`resolveAgyBin`), whether it is
   spawnable, and its version (`agy --version`). The version is classified
   against this plugin's measured range (`scripts/lib/compat.mjs`):
   `verified` (a
   [matrix](./COMPATIBILITY.md#supported-matrix) row), `beyond_measured`
   (newer than the newest measured row), `unmeasured` (inside the range but
   not a matrix row), `incompatible` (older than the oldest measured row),
   or `missing` (agy was not found).
4. **Flags.** One `agy --help` call, checked once, for every flag this
   plugin forwards (`--add-dir`, `--model`, `--effort`, `--mode`,
   `--continue`, `--conversation`, `--print-timeout`,
   `--disable-slash-commands`, `--input-format`, `--output-format`,
   `--print`, `--json-schema`): `listed` when the flag's text appears in
   that output, `not_listed` otherwise. A `listed` flag is not a promise
   that the flag still works; the report header says so.
5. **Vision configuration.** A read-only presence check of the
   plugin-owned entry in `~/.gemini/config/mcp_config.json`
   (`mcpServers.vision`) and the `mcp(vision/view_image)` permission in
   `~/.gemini/antigravity-cli/settings.json`
   ([vision configuration](./COMPATIBILITY.md#vision-configuration)):
   `registered`, `absent` (normal before `setup` has run without
   `--skip-vision`), or `unreadable` (a file exists but could not be
   parsed).
6. **Job-state root.** Which environment variable selected it
   (`CLAUDE_PLUGIN_DATA`, `CODEX_PLUGIN_DATA`, `AGY_PLUGIN_DATA`, or the
   standalone temp default), the resulting workspace directory, whether it
   exists yet, and whether this workspace is still on an older ("legacy")
   leaf (see [job state and configuration
   locations](./COMPATIBILITY.md#job-state-and-configuration-locations)).

Without `--receipt`, Markdown output ends with `doctor: <n> ok, <m> warnings, <k> problems`.
`--json` returns `command: "doctor"`, `jobId: null`, `answer: null`, and
`details: { node, agy: { path, version, classification }, flags: [{ flag,
state }], vision, media: { ytDlp: { path, version }, ffmpeg: { path }, sizeCapBytes }, stateRoot: { source, dir, exists, legacyLeaf },
measuredRange: { min, newest } }`. `status` is `"ok"`, `"warnings"`, or
`"problems"`. `beyond_measured` and `unmeasured` are warnings, never
problems. Exit status is 0 for `ok` or `warnings`, and 1 for `problems`
(an incompatible or missing agy, an incompatible Node version, or a
job-state root that could not be read).

The `no_agy` probe uses a 20-second version deadline. Verbs retry once only
on timeout, then report `no_agy`; missing binaries are not retried.

### Doctor media tools

Doctor adds details.media with ytDlp.path and ytDlp.version (or absent), ffmpeg.path (or absent), and sizeCapBytes. The text report prints these too. Probes are local, read-only, without a network request. Missing optional tools do not block local media.

### Doctor receipt

In text mode, `doctor --receipt` prints only a redacted compatibility
receipt. With `--json` the output is the usual doctor envelope with the
receipt added as `details.receipt`; the rest of that envelope still holds
local paths (the agy path, the state directory, the yt-dlp and ffmpeg
paths), so share only the `details.receipt` object. The flag reuses the
existing checks, adds no spawn, network call or write, and keeps the doctor
exit rule. Job model facts live in provenance and the reported model.

- `details.receipt`: the receipt object, with exactly the five keys below.
- `details.receipt.pluginVersion`: the running plugin version.
- `details.receipt.agyVersion`: the probed agy version, or `null` when agy
  is absent.
- `details.receipt.classification`: the existing agy version
  classification (`missing` when agy is absent).
- `details.receipt.listedFlags`: each forwarded flag mapped to `listed` or
  `not_listed`. A help listing, not proof that the flag works.
- `details.receipt.modelFamilies`: always `unknown`. `doctor` never calls
  `agy models`.

## `review`

`--model-alias <alias>` selects an account model. See [Model aliases](#model-aliases).

```text
review [--base <ref>] [--scope <auto|working-tree|branch>]
       [--background] [--wait] [--show-result]
       [--continue | --conversation <id>]
       [--model <id> | --model-alias <alias>] [--effort <low|medium|high|xhigh|agy-default>]
       [--models <a,b>]
       [--focus <text>]
       [--preview] [--require-complete]
       [--findings-json]
       [--check-locations]
       [--json] [--cwd <path>]
```

- `--scope` defaults to `auto`. Invalid values return 1.
- `auto` chooses the working tree when staged, unstaged, or untracked files
  are detected. Otherwise it compares HEAD with local `main`, then local
  `master`; if neither exists, it falls back to the working tree.
- `--base <ref>` must resolve to a commit; an unknown ref (including one
  starting with `-`) returns exit 1 with `antigravity:review — unknown base ref <ref>`.
  The comparison uses the base only with `--scope branch`.
  `--scope branch` without `--base` falls back to a working-tree review.
  This is current implementation behavior, despite the shorter standalone
  help text implying that `--base` alone selects a branch diff.
- `--continue` resumes the most recent agy conversation.
- `--conversation <id>` resumes the named conversation and conflicts with
  `--continue`.
- `--background` queues a worker and returns immediately. Adding `--wait`
  waits for that job to finish but does not print its final stored result; use
  `result` to retrieve it. Without `--background`, review is foreground and
  `--wait` has no additional effect.
  The agy execution budget above applies in both cases; the background wait
  itself has a separate 30-minute deadline.
- `--show-result` (additive) prints the finished job's own result instead of
  the dispatch envelope, after `--background --wait` completes. It requires
  both flags: without `--wait` it is an argument error, `--show-result
  requires --wait`; with `--wait` but without `--background` it is
  `--show-result requires --background`. Both are stderr-only, exit 1, before
  any Git collection or agy probe. With the flag, the queued dispatch prints
  nothing on stdout; the one-line notice
  `Background review started: <job-id>` moves to stderr instead, in text mode
  and under `--json` alike. See [`--show-result`](#--show-result-all-three-verbs)
  below for the shared completion contract.
- `--model-alias <alias>` resolves an account family and conflicts with `--model`.
- `--model <id>` (additive) selects the agy model for this run, forwarded to
  agy on both the foreground and the background path, exactly as `rescue`'s
  `--model` already was.
- `--effort <low|medium|high|xhigh|agy-default>` (additive) selects agy's
  reasoning effort for this run. Unlike `task`/`rescue`, review has no
  plugin-side default: with neither `--effort` nor `--model` given, no
  `--effort` flag reaches agy, unchanged from before this addition. An
  explicit `low`, `medium`, `high`, or `xhigh` is forwarded verbatim as
  `--effort <value>`. `agy-default` sends no `--effort` flag, the same as
  omitting it. Any other value is an argument error (exit 1) and agy is not
  started. The stored `request.effort` keeps whatever value the caller gave,
  including `agy-default` itself, the same way `task`/`rescue` store their
  own explicit values; only the argv sent to agy collapses `agy-default` to
  no `--effort` flag.
- `--focus <text>` (additive) narrows the review's attention. Optional; never
  required and never derived from repository content. The value is trimmed;
  empty or whitespace-only, or longer than 500 characters after trimming, is
  a validation error (exit 1) and agy is not started. When given, the prompt
  gains a "## Reviewer focus (caller instruction)" section immediately before
  "## Output", the job's stored `request.focus` carries the trimmed text, and
  the job title gets a ` focus: <first 40 characters>` suffix.
- `review --preview` with a missing `AGY_BIN` now shows the preview and exits 0 (before: exit 127).
- `--preview` (additive) shows exactly what a real run would send, without
  calling agy: the included files (with their kind, `diff` or `untracked`,
  and byte size), the skipped files with their reasons, whether the diff was
  cut by the 196 KB cap, the file/byte counts, and the SHA-256 hash of the
  prompt. No file changes, no job record, no agy probe. Exit 0 always.
  `--json` returns `status: "preview"`, `jobId: null`, `answer: null`, and
  the same fields under `details`. `--preview` cannot combine with
  `--background`, `--wait`, `--continue`, or `--conversation`; combining
  them is an argument error (exit 1, stderr only).
- `--require-complete` (additive) refuses to send a run whose input left
  something out (a skipped file or a diff cut by the cap), instead of
  sending it with a warning. On a refusal: stderr prints
  `antigravity:review — input is incomplete; --require-complete refused to
  send it.`, agy is never probed or spawned, and exit is 1. `--json` returns
  `status: "invalid_input"`, `error.code: "input_incomplete"`,
  `error.phase: "collect"`, and `details.skipped`/`details.truncated`.
  Without `--require-complete`, the same condition instead prints one
  warning line before sending:
  `antigravity:review — warning: input is incomplete (<n> files skipped,
  diff truncated by <b> bytes); run review --preview for the list.`
- `--findings-json` (additive) asks agy for structured findings as well as
  the review. The plugin passes `--json-schema <path>` to agy, where the
  path is the absolute path of the schema file the plugin ships
  (`scripts/lib/review-findings.schema.json`). The flag goes immediately
  before `--print-timeout`. The prompt's Output section gains one sentence:
  the structured result must follow that schema. The schema has three
  required keys: `verdict` (`APPROVE`, `CHANGES_REQUESTED`, or
  `NEEDS_DISCUSSION`), `summary`, and `findings`. `findings` is a list of at
  most 200 entries. Each entry has `severity` (`critical`, `high`, `medium`,
  `low`, or `nit`), `file`, `line` (an integer or `null`), `description`,
  and `recommendation`. No other keys are allowed, and no string may be
  longer than 2000 characters. The plugin checks agy's structured output
  against the schema itself:
  - valid: `details.findings` is the parsed object and
    `details.findingsStatus` is `"valid"`;
  - not valid, or not sent: `details.findings` is `null`,
    `details.findingsStatus` is `"invalid"` or `"missing"`,
    `details.findingsError` gives the reason in one line, and stderr gets
    one line: `antigravity:review — warning: structured findings <status>:
    <reason>`.

  `answer` (and the text-mode stdout) stays agy's response text, except that
  Google OAuth URLs are replaced by `[oauth-url-removed]`. Under
  this flag, that text is JSON text, not the Markdown review: agy 1.2.12 was
  measured to return JSON there, with keys the schema does not allow. Use
  `details.findings`, never a parse of `answer`. A findings problem does not
  change the exit code: a completed review exits 0. On the background path
  the job stores `request.findingsJson: true` and agy's structured output as
  `result.structuredRaw`; `result <job-id>` and `--show-result` report the
  same three fields (see [`result`](#result)). On a foreground run, the live
  stderr stream (the `onText` echo of agy's response as it generates) is
  therefore this same JSON text under `--findings-json`, not readable prose,
  the same way it is Markdown without the flag. The prompt's Output section
  also gains one sentence about the schema under this flag, so
  `request.inputHash` (and the hash `--preview` shows) differs from a run of
  the identical diff without `--findings-json`. Without the flag, nothing
  changes: no `--json-schema` in argv and no findings fields in `details`.
- `--check-locations` (additive) heuristically checks each `path:line`
  citation the answer names against the diff this run actually sent, using
  the hunks the diff carried (`request.hunks`, stored on every review job,
  not only under this flag). Local only: it never calls agy again and never
  changes `argv`, `answer`, or the exit code. Each citation is classified
  `in_diff` (the path matches a hunk and the cited line, or the whole cited
  range, lies inside it), `outside_diff` (the path matches but the line does
  not), or `unknown_path` (no hunk names that path at all). This is a
  heuristic, not a truth check: a citation outside the diff is not by itself
  a model error. Reviewers legitimately cite context lines and related
  files the diff never touched. `--json` adds `details.locationCheck: {
  heuristic: true, citations: [{ text, path, line, state }], counts: {
  in_diff, outside_diff, unknown_path } }`, and one stderr line,
  `antigravity:review — location check (heuristic): <in> in diff, <out>
  outside diff, <unknown> unknown paths.`, also appended to the markdown
  output after the answer. `result <job-id> --check-locations` runs the same
  check later, from the stored answer and hunks, and works even on a job
  reviewed without this flag. See [Heuristic location
  check](./COMPATIBILITY.md#heuristic-location-check).
- `--models <a,b>` (additive, opt-in) runs the SAME review twice, once
  against each of two different agy models, and compares their structured
  findings. The value is exactly two comma-separated, non-empty, distinct
  tokens: each token is either an exact agy model id (never looked up, same
  rule as a bare `--model`) or `alias:<name>` (resolved through the account's
  model listing the same way `--model-alias` is, one listing call for the
  whole pair, never one per alias token). `--models` requires
  `--findings-json` on the same call; without it the call is refused with
  `antigravity:review — --models needs --findings-json to compare structured
  findings` (stderr only, exit 1, no agy probe, and checked before the diff
  is read, so a malformed call is refused whatever the diff holds). A valid
  `--models` call on an empty diff returns `no_changes` like any review: no
  agy call, no cost notice, no job. `--models` conflicts with
  `--model`, `--model-alias`, `--background`, `--wait`, `--continue`,
  `--conversation`, `--show-result`, and `--preview`: each leg is its own
  fresh conversation, dispatched in the foreground only.

  One stderr line is printed before either leg dispatches:
  `antigravity:review — two model calls will run (two agy calls, two
  quotas).` No prompt, no confirmation.

  Both legs send the exact same diff (one `buildReviewInput` call, so both
  jobs share `inputHash`, `scope`, `base`, and `hunks`), differing only in
  `model`. Both legs' job records additionally store the same
  `request.pairId`, so the two can be found together later; a plain
  single-model review stores no `pairId` field at all.

  The two legs run in the given order. The second leg still runs after the
  first leg fails, as long as that failure is a per-model run or findings
  failure (an agy run that failed, was cancelled, or returned findings that
  did not validate). The second leg does NOT run when the first leg's result
  is `auth_required`: a sign-in failure is not model-specific, so the second
  leg would only hit it again. `agy` being entirely absent, and
  `--require-complete`'s own refusal, are both checked once before either
  leg exists, so neither ever lets a leg spawn either.

  The command's own output (not one stored job, since two exist) is a third
  envelope shape, `status: "paired"`, `jobId: null`:
  ```json
  {
    "status": "paired",
    "jobId": null,
    "answer": null,
    "details": {
      "pairId": "<hex>",
      "jobs": [
        { "id": "<job-id-a>", "model": "<model-a>", "status": "completed", "findingsStatus": "valid" },
        { "id": "<job-id-b>", "model": "<model-b>", "status": "completed", "findingsStatus": "valid" }
      ],
      "comparison": { "bothFlagged": [ { "a": "<finding>", "b": "<finding>" } ], "onlyA": [], "onlyB": [] }
    }
  }
  ```
  Each key of the paired envelope:

  - `details.pairId`: the hex id both legs' job records store as
    `request.pairId`.
  - `details.jobs`: one entry per leg, in the given order, always both legs.
  - `details.jobs[].id`: the leg's job id, or `null` for a leg that never
    ran (`status: "not_run"`).
  - `details.jobs[].model`: the model id the leg used, after any alias
    resolution.
  - `details.jobs[].status`: the leg's own run status (`completed`,
    `failed`, `cancelled`, `timeout`, `auth_required`, or `not_run`).
  - `details.jobs[].findingsStatus`: `"valid"`, `"invalid"` or `"missing"`
    once the leg completed (`"missing"`: agy returned no structured
    output); `null` for a leg that did not complete (including `not_run`).
  - `details.jobs[].findingsError`: one line, present only when
    `findingsStatus` is `"invalid"` or `"missing"`.
  - `details.jobs[].locationCheck`: present only with `--check-locations`
    and only on a completed leg; one check per leg, exactly like a
    single-model run's.
  - `details.jobs[].deniedActions`: present only on a leg whose run reported
    a denied action, whatever the leg's status. The same list a single-model
    review reports: `{ action, displayName, target, remedy }` per denied
    action, `target` `null` when agy gave none.
  - `details.comparison`: `null` unless both legs completed with
    `findingsStatus: "valid"`; otherwise `{ bothFlagged, onlyA, onlyB }`.
  - `details.comparison.bothFlagged`: findings both models reported; an
    array of `{ a, b }` pairs.
  - `details.comparison.bothFlagged[].a`: the finding as model A reported
    it, whole.
  - `details.comparison.bothFlagged[].b`: the same finding as model B
    reported it, whole (so `severity` can differ from `a`).
  - `details.comparison.onlyA`: findings only model A reported.
  - `details.comparison.onlyB`: findings only model B reported.
  - `request.pairId` (on each leg's stored job record, not in the
    envelope): the same `pairId`; a single-model review stores none.

  A leg's full findings stay on its own stored job record, retrievable with
  `result <job-id>`; the paired envelope itself carries the matched findings
  only inside `comparison`. The text output shows counts only (how many both
  flagged, how many only A, how many only B) and never the finding text;
  `--json` carries the matched findings.

  `comparison` is `null` unless BOTH legs completed with `findingsStatus:
  "valid"`. When both did, two findings count as the same finding when they
  name the same `file` and their `line` falls inside the same hunk of the
  diff both legs were sent (`request.hunks`); a finding with `line: null`
  matches only another `line: null` finding of the same file, because there
  is no hunk to share. Paths are compared as written, after turning `\`
  into `/` and removing a leading `./`, `a/` or `b/`, and they are
  case-sensitive, also on Windows. `severity` is reported on both sides of a
  match and is never part of the match; `description`/`recommendation` text
  is never compared (the shipped findings schema has no `rule` field to
  match on). A finding matches at most one finding of the other model,
  chosen in order, so a duplicate on one side becomes an extra
  `onlyA`/`onlyB` entry rather than matching the same finding twice. The
  feature does not promise that two models find more than one: it shows
  where they agree and where they differ.

  A denied action is reported per leg as a single-model review reports it.
  The leg's status and its exit code contribution follow the same rule as a
  single-model run: a leg denied with an empty answer is a failed leg
  (`status: "failed"`, `findingsStatus: null`, so `comparison` is `null`); a
  leg that was denied but still returned valid findings stays `completed`
  and stays in the comparison, with its `deniedActions` shown. Each denied
  action also prints one stderr line (`antigravity:review — "<model>" denied
  "<action>" ... : <remedy>`) and one line under the leg in the text output.
  The action, display name, target and model label are JSON-escaped and cut
  to 80 characters there, so one denied action is always one line. There is
  no retry prompt for a paired leg.

  The command's exit code is the first non-zero leg exit code (`cancelled`
  is 2, any other non-completed status is 1), or 0 if both legs completed.

  Refusals, all before any leg spawns, with no cost notice:

  - A malformed value (not exactly two comma-separated, non-empty, distinct
    tokens) is refused on stderr only, exit 1, like the requirement above.
  - A token that starts with a dash (including after leading whitespace) is refused on stderr, exit 1, before any agy call or state write.
  - A token with a control character (C0, DEL or C1, so a newline, tab or
    escape too) or more than 200 characters is refused the same way. Spaces,
    slashes, dots and colons are allowed in an exact id.
  - Two tokens that resolve to the same model id (`alias:flash` together
    with the exact id it resolves to, or two aliases that pick one id) are
    refused with a message naming both tokens and the id: exit 1, no agy
    call, no cost notice.
  - An unknown `alias:<name>`, an alias whose listing is unavailable, and
    the same-model refusal use the existing model-resolution refusal:
    one stderr line, exit 1, and under `--json` the existing
    `model_alias_unavailable` error envelope (`status: "invalid_input"`).

  Every refusal that shows a token shows it JSON-escaped and cut to 80
  characters, so one refusal is always one stderr line.

An empty working tree (no tracked diff and no untracked files) prints
`antigravity:review — no changes to review.` and returns 0 without calling
agy. A working tree of only untracked files is reviewed.

On a completed run, if agy reported measured usage the stable usage trailer
(see [Usage trailer](./COMPATIBILITY.md#usage-trailer)) is written to stderr.

Untracked file bodies are capped at 24 KB total (not per file); once the cap
is reached, remaining files are skipped whole rather than truncated. A file
whose basename looks like a secret (`.env` and its variants,
`.pem`/`.key`/`.p12`/`.pfx`, or a default SSH private-key name) is always
skipped, regardless of the cap. Every skipped file is still listed in the
prompt sent to agy, by path and skip reason (`secret-shaped name`, `exceeds
byte limit`, `binary file`, `symlink`, `not a regular file`, `outside
workspace`, or `read error`); it is never sent as content.

Exit status is 0 for a completed foreground review, a successfully queued
background review, or no changes; 1 for validation, Git, authentication, agy,
or state failure; and 2 when an awaited/foreground agy outcome is cancelled.

Once `--json` is accepted, an invalid `--scope`, an unresolved `--base`, an
invalid `--focus`, a `--require-complete` refusal, a missing `agy` binary, or
a foreground run that did not complete emits one error envelope
(`details.error`, see [COMPATIBILITY.md](./COMPATIBILITY.md#--json)) instead
of an empty stdout body; the stderr line is unchanged either way.

## `rescue`

- `--preview`: see [Run preview](#run-preview). Refused with `--background`, `--wait`, `--continue`, `--conversation`, `--request-id`, `--show-result`, or `--resume`.

- `--prompt-file <path>`: see [Rescue prompt files](#rescue-prompt-files).

`--model-alias <alias>` selects an account model. See [Model aliases](#model-aliases).

```text
rescue <prompt...>
       [--background] [--wait] [--show-result] [--request-id <id>]
       [--resume] [--continue] [--fresh] [--conversation <id>]
       [--add-dir <path>]... [--mode <plan|accept-edits>]
       [--model <id> | --model-alias <alias>] [--effort <low|medium|high|xhigh|agy-default>] [--json] [--cwd <path>]
```

All positional tokens are joined with spaces to form the prompt. A prompt is
required unless `--resume`, `--continue`, or `--conversation` is supplied.

The Claude Code `rescue` wrapper passes the arguments to the runtime through
a fixed bang line, as the other wrappers do. The arguments pass through a
shell, so quote task text that holds quote characters, `$`, or other shell
characters.

- Fresh conversation is the default. `--fresh` makes it explicit.
- `--resume` and `--continue` are equivalent and resume the most recent
  conversation. They may be supplied together.
- `--conversation <id>` selects a specific conversation and conflicts with
  `--resume`, `--continue`, and `--fresh`.
- `--fresh` conflicts with `--resume` and `--continue`.
- `--add-dir <path>` is repeatable and forwards extra workspace directories
  to agy, verbatim and in the order given. This is the way to give a
  headless run read access to files outside the workspace: on agy 1.1.24 a
  `read_file(<path>)` allow rule in `settings.json` does not grant it, while
  `--add-dir <dir>` grants reads bounded to that directory, read-only, for
  that run only (evidence in [COMPATIBILITY.md](./COMPATIBILITY.md#headless-read-access)).
  A run that needed a file it was not granted fails with the denied tool
  named and this flag as the remedy.
  `--add-dir` does not give agy a shell: a prompt that needs a shell command
  (for example "summarize this repository in one sentence") can still fail,
  because headless agy denies the `command` tool. Measured on agy 1.3.1 (see
  [COMPATIBILITY.md](./COMPATIBILITY.md#supported-matrix)). The plugin names
  the tool and reports that the host must run the step itself. Run the
  command yourself, or let the host run it, and give the output to the model
  in the prompt. The same holds for `task`.
- `--mode <plan|accept-edits>` is forwarded to agy as its execution mode
  for this run (`plan`: propose without editing; `accept-edits`: apply file
  edits without a prompt). Any other value is an argument error (exit 1)
  and agy is not started.
- `--model-alias <alias>` resolves an account family and conflicts with `--model`.
- `--model <id>` (additive) selects the agy model for this run, forwarded to
  agy exactly as `vision`'s `--model` already was.
- `--effort <low|medium|high|xhigh|agy-default>` (additive) selects agy's reasoning
  effort for this run. An explicit `low`, `medium`, `high`, or `xhigh` is forwarded
  verbatim as `--effort <value>`. With neither `--effort` nor `--model`, the
  plugin sends `medium`, unchanged since 2.0.0. With `--model` and no
  `--effort`, the plugin sends no `--effort` flag. agy applies the level
  carried by a variant id such as `gemini-3.1-pro-high`, and rejects a base id
  that needs one (`raw-base-gemini-3.1-pro-no-effort.txt`). This applies since
  2.0.2 because agy 1.2.11 validates the model and effort pair
  (`raw-model-gemini-3.1-pro-high-effort-medium.txt`,
  `raw-model-claude-sonnet-4-6-effort-medium.txt`). `agy-default` still makes
  the plugin send no `--effort` flag, so the user's own agy configuration
  decides instead. The run is therefore not reproducible across machines,
  the same as a run through 1.3.0 with no `--effort` flag at all. Any other
  value is an argument error (exit 1) and agy is not started. `medium` runs
  longer than `low`, so a job with neither `--model` nor `--effort` is more
  likely to reach the execution budget above; a run that reaches it stores a
  failed job with no answer. Pass `--effort low` explicitly, or raise
  `ANTIGRAVITY_AGY_TIMEOUT_MS`, to avoid this.
- `--background` queues a worker; `--background --wait` waits for terminal
  state after printing the queued response. Without `--background`, rescue is
  foreground and `--wait` has no additional effect.
  The agy execution budget above applies in both cases; the background wait
  itself has a separate 30-minute deadline.
- `--show-result` (additive) prints the finished job's own result instead of
  the dispatch envelope, after `--background --wait` completes. It needs both
  flags, with the same two argument errors and the same stderr-only queued
  notice as `review`'s `--show-result` above. See
  [`--show-result`](#--show-result-all-three-verbs) below.
- `--request-id <id>` (additive) makes a background dispatch idempotent: a
  repeat of the same request with the same id reports the existing job and
  starts nothing. It needs `--background`; without it, the flag is refused
  with `--request-id applies to background jobs only`. See
  [`--request-id`](#--request-id-task-and-rescue) below.

On a completed run (foreground, or an awaited `--background --wait` run), if
agy reported measured usage the stable usage trailer (see [Usage
trailer](./COMPATIBILITY.md#usage-trailer)) is written to stderr.

Exit status is 0 for completed foreground work or a successful queue, 1 for
validation/authentication/execution/state failure, and 2 for a cancelled
awaited/foreground outcome.

Once `--json` is accepted, a missing prompt, a missing `agy` binary, or a
foreground run that did not complete emits one error envelope
(`details.error`, see [COMPATIBILITY.md](./COMPATIBILITY.md#--json)) instead
of an empty stdout body; the stderr line is unchanged either way. A
background job whose worker never started reports the same way.

## `task`

- `--preview`: see [Run preview](#run-preview). Refused with `--background`, `--wait`, `--continue`, `--conversation`, `--request-id`, `--show-result`.

`--model-alias <alias>` selects an account model. See [Model aliases](#model-aliases).

```text
task <prompt...>
     [--background | --foreground] [--wait] [--show-result] [--request-id <id>]
     [--continue | --conversation <id>] [--prompt-file <path>]
     [--add-dir <path>]... [--mode <plan|accept-edits>]
     [--model <id> | --model-alias <alias>] [--effort <low|medium|high|xhigh|agy-default>] [--json] [--cwd <path>]
```

All positional tokens are joined with spaces to form the prompt. A prompt is
required unless `--continue` or `--conversation` is supplied.

- Background is the default. `--background` explicitly retains that default.
- `--foreground` runs inline and conflicts with `--background`.
- On the background path, `--wait` waits for terminal state. When successful,
  the implementation may append the stored raw result to stdout after the
  initial queued response. On the foreground path, `--wait` has no additional
  effect.
  The agy execution budget above applies in both cases; the background wait
  itself has a separate 30-minute deadline.
- `--show-result` (additive) prints the finished job's own result instead of
  the dispatch envelope, after a background `--wait` completes. `task` has no
  separate flag for "opt into background"; its default already is
  background, so the argument error names `--foreground` instead:
  `--show-result --foreground` is refused with the same
  `--show-result requires --wait` message an absent `--wait` gets, because
  foreground has no `--wait` semantics at all. See
  [`--show-result`](#--show-result-all-three-verbs) below.
- `--request-id <id>` (additive) makes the background dispatch idempotent:
  a repeat of the same request with the same id reports the existing job
  and starts nothing. With `--foreground`, the flag is refused with
  `--request-id applies to background jobs only`. See
  [`--request-id`](#--request-id-task-and-rescue) below.
- `--continue` resumes the most recent conversation and conflicts with
  `--conversation <id>`.
- `--prompt-file <path>` (additive) reads the prompt from a file instead of
  a positional prompt: UTF-8, resolved against the invocation working
  directory, capped at 512 KiB. Combining it with a positional prompt is an
  argument error (`cannot combine --prompt-file with a positional prompt`).
  It may be combined with `--continue`/`--conversation`: the file's content
  becomes the new turn on the resumed conversation. `--prompt-file -` reads
  the prompt from stdin to EOF instead of a file, and only from the
  standalone CLI run directly by a person or script; through Claude Code,
  Codex CLI, or the agy TUI it is refused with `--prompt-file - (stdin) is
  available in the standalone CLI only`, because those hosts own stdio for
  their own protocol. An oversized, missing/unreadable, or empty/
  whitespace-only source is refused with one `invalid_input` error envelope
  under `--json` (`prompt_file_too_large`, `prompt_file_unreadable`, or
  `prompt_file_empty`); the file's path and the prompt's content never
  appear in a diagnostic. The job's title becomes the first non-empty
  line of the source, truncated the same way a positional prompt's title
  is. `rescue` does not gain this flag; it is unchanged.
- `--add-dir <path>` is repeatable and forwards extra workspace directories
  to agy, verbatim and in the order given, on both the foreground and the
  background path. It is the headless read grant described under `rescue`
  and in [COMPATIBILITY.md](./COMPATIBILITY.md#headless-read-access).
- `--mode <plan|accept-edits>` is forwarded to agy on both paths, as under
  `rescue`. Any other value is an argument error.
- `--model-alias <alias>` resolves an account family and conflicts with `--model`.
- `--model <id>` (additive) is forwarded to agy on both paths, as under
  `rescue` and `vision`.
- `--effort <low|medium|high|xhigh|agy-default>` (additive) follows the same rule
  on both paths as under `rescue`: an explicit `low`, `medium`, `high`, or `xhigh` is
  forwarded verbatim; with neither `--effort` nor `--model` the plugin sends
  `medium`; with `--model` and no `--effort` the plugin sends no `--effort`
  flag. agy applies the level carried by a variant id such as
  `gemini-3.1-pro-high`, and rejects a base id that needs one
  (`raw-base-gemini-3.1-pro-no-effort.txt`). `agy-default` still sends no flag.
  Any other value is an argument error.

`vision` has no `--effort` flag; it never sends one. `review` gained
`--effort` in a later additive change; see the `review` section above for its
own rule (no plugin-side default).

On a completed run (foreground, or an awaited `--wait` background run), if
agy reported measured usage the stable usage trailer (see [Usage
trailer](./COMPATIBILITY.md#usage-trailer)) is written to stderr.

Exit status is 0 for completed foreground work or a successful queue, 1 for
validation/authentication/execution/state failure, and 2 for a cancelled
awaited/foreground outcome.

Once `--json` is accepted, a missing prompt, a missing `agy` binary, or a
foreground run that did not complete emits one error envelope
(`details.error`, see [COMPATIBILITY.md](./COMPATIBILITY.md#--json)) instead
of an empty stdout body; the stderr line is unchanged either way. A
background job whose worker never started reports the same way.

### `--show-result` (all three verbs)

`--show-result` is an opt-in outcome report for a background `--wait` on
`review`, `rescue`, and `task`. Without it, the three verbs keep the frozen
1.x contract: the dispatch's own queued envelope stays on stdout, and the
caller fetches the finished job separately with `result <job-id>`
(`task --wait` also appends the raw text on completion, unchanged; see the
`task` section above). With it, the dispatch prints nothing on stdout at
all; the queued notice moves to stderr as
`Background <verb> started: <job-id>`, in text mode and under `--json`
alike; and after the wait, one of four outcomes is reported:

- **completed**: text mode prints the stored `rawOutput` on stdout,
  preceded by the usage trailer on stderr when agy reported measured usage.
  `--json` prints one envelope: `status: "completed"`, the job id, `answer`
  set to the raw output, and `details` built the same way `result <job-id>
  --json` builds its own (`conversationId`, `agyConversationId`,
  `provenance`, `inputHash`, `reportedModel`, the full stored `result`
  object with `usage` and `durationSeconds`, plus `deniedActions` with
  remedies and `agyPrintTimeout` when present). Exit 0.
- **failed**: text mode prints the job's own stored reason on stderr and
  nothing on stdout. `--json` prints the matching error envelope with
  `error.code: "job_failed"`, phase `run`. Exit 1.
- **cancelled**: nothing on stdout, and nothing extra on stderr beyond the
  dispatch notice. `--json` prints the error envelope with
  `error.code: "job_cancelled"`, phase `run`. Exit 2.
- **wait timeout** (the job is still `queued` or `running` when the wait's
  own 30-minute deadline passes): text mode prints the existing
  `wait timed out; job <id> is still <status>.` line, unchanged, and nothing
  on stdout. `--json` prints `status` as the job's own live status
  (`"queued"` or `"running"`), `answer: null`, and
  `error.code: "wait_timeout"`, phase `wait`. This never reports completion:
  a job that finishes after the deadline is not retroactively shown. Exit 1.

`--show-result` takes no `--head`/`--tail`; the printed or returned answer is
always the complete stored text.

The Claude Code `rescue` host wrapper (`commands/rescue.md`) forwards
`--background` and `--wait` to the runtime unchanged, after 3.0.0. Before,
it stripped both flags and Claude Code ran the wrapper as a background fork,
so `--show-result` and `--request-id` were refused through it. Now
`--background` queues a plugin job (poll it with `status`), and
`--show-result` and `--request-id` work through the wrapper as in the
standalone CLI.

### `--request-id` (task and rescue)

`--request-id <id>` is an opt-in idempotency key for a background dispatch:
`task` on its default background path, and `rescue --background`. A caller
that does not know if its first call went through (for example after a lost
connection or a host restart) can send the same call again, and no second
agy run starts.

The id is 1 to 128 characters from `A-Z`, `a-z`, `0-9`, `.`, `_`, and `-`.
Any other value is an argument error that names the flag. On
`task --foreground`, or on `rescue` without `--background`, the flag is
refused with `--request-id applies to background jobs only`. Both refusals
are stderr only, exit 1, before agy is probed and before a job exists.

An id is scoped to the workspace's job state directory. The plugin stores a
fingerprint of the request with the job: a sha256 hash over the verb, the
prompt, the conversation mode and id, the `--add-dir` values, the agy mode
arguments, `--model`, the effective effort, and the workspace root. The
claim of the id and the creation of its job happen under one state lock, so
two concurrent calls with the same id create one job. There are three
outcomes:

- **New id**: the job is created and dispatched as without the flag, with
  the same queued envelope. The stored request of the job adds `requestId`
  and `requestFingerprint`.
- **Same id, same request**: no job is created and no worker starts. The
  plugin prints a queued-style envelope for the existing job: `status` is
  the current status of that job (for example `"queued"`, `"running"`, or
  `"completed"`), `jobId` is its id, and `details` holds
  `deduplicated: true` and `message`. Text mode prints
  `Background <verb> already started for request id <id>: <job-id>` and the
  status hint. Exit 0, whatever that status is. `--wait` then waits on the
  existing job, and `--show-result` reports it, the same as for a new job;
  with `--show-result` the notice goes to stderr.
- **Same id, different request**: no job is created and no worker starts.
  One stderr line names the id and the existing job. `--json` prints the
  error envelope with `status: "invalid_input"`,
  `error.code: "request_id_conflict"`, phase `validate`, and
  `details.existingJobId`. Exit 1.

The plugin never retries a call by itself. A job that failed to start keeps
its id: a repeat reports it as deduplicated with `status: "failed"`. An id
stays claimed while its job stays in the job history; when the history
limit drops the job, the id is free again. Without `--request-id`, dispatch
is unchanged and the job record has no request id fields.

## media

- `--preview`: see [Run preview](#run-preview). Foreground only; background and continuation flags remain unsupported.

`--model-alias <alias>` selects an account model when a prompt reaches agy.

`media <file-path | youtube-url> [--prompt <text>] [--model <id> | --model-alias <alias>] [--expect <text>]... [--quality 360p|480p|720p] [--audio] [--transcript [--timestamps]] [--keep] [--output <path>] [--json] [--cwd <path>]`

Foreground only. One local file or one YouTube video. Audio: wav (audio/wav), mp3 (audio/mpeg), m4a (audio/mp4), aac (audio/aac), flac (audio/flac), ogg (audio/ogg), opus (audio/opus). Video: mp4 and m4v (video/mp4), mov (video/quicktime), webm (video/webm), mkv (video/x-matroska). Images use `vision`. Files must be regular files at most 100,000,000 bytes. Paths resolve from `--cwd` or the caller directory and then through realpath. agy opens exactly that path with `read_file`; only its directory is granted through `--add-dir`.

- `--prompt`: default describes content and transcribes speech.
- `--model` overrides the [Neon medium lookup](#model-aliases) for analysis.
- `--expect`: same trimmed, repeatable transcription substring check as vision, at most 32 values, no exit-code change.
- `--quality`: YouTube only; 360p default, 480p or 720p. A ceiling, not a promise that the source has that resolution. Needs ffmpeg when formats must merge.
- `--audio`: YouTube m4a audio only. Conflicts with quality.
- `--transcript`: captions only, manual before automatic, original language before English. Caption metadata uses `--skip-download --dump-single-json` and downloads nothing. Prints plain text without timestamps and no agy call (no model call and no `agy --help` probe; the job record stores `provenance.listedFlags: null`). With prompt, sends the transcript as text to agy, with no add-dir. Conflicts with quality and audio. No captions: `transcript_unavailable`, try audio.
- `--timestamps` (additive, 3.2.0): needs `--transcript`; without it the call is refused with `--timestamps requires --transcript` (exit 1, stderr only, like every parser error). Puts `[HH:MM:SS] ` before each kept caption line. The time is the start of the cue that holds the line, cut down to whole seconds; hours use at least two digits. A line that repeats the line before it is dropped, and the first time stays. Lines are selected and cleaned by the same code as the plain transcript, so removing the prefixes gives the plain text. A line with no known cue time is marked `[--:--:--]`: speech before the first cue, or a cue time that is malformed, has minutes or seconds above 59, or has hours above 99. Such a cue line is not printed and never produces `NaN`. With `--prompt`, the model receives the timestamped transcript. `--json` adds `details.timestamped: true`; the key is absent without the flag. No agy call is added. Without the flag the output is byte for byte what it was in 3.1.0. This flag has no measured demand yet.
- `--output <path>` (additive, 3.2.0): save the answer text of a finished run to a NEW file. The file holds exactly the text stdout prints for the answer (the transcript in transcript-only mode, with the `[HH:MM:SS]` prefixes when `--timestamps` is given; the model answer otherwise), with Google OAuth URLs removed, as plain UTF-8 without a byte order mark and with one final newline. It does not hold the expectations block, the `Kept:` line, the usage trailer or any status line. The plugin saves plain text and converts nothing: the extension you choose (`.txt`, `.md`) changes nothing in the content. It works for local files and for YouTube. The path resolves against `--cwd` or the caller directory. The plugin never overwrites: the target must not exist (a file, a directory or a link, none of them followed), its parent directory must exist, and the file is created exclusively. A partial file is removed if the write fails. The target is checked before the version probe, before any download and before any agy call, so a refused target costs no quota and no download, and creates no job. A failed, cancelled or timed-out run writes no file. Refusals are `invalid_input` with code `output_target_unwritable` and a message that names the case: empty path, control character in the path (shown escaped), path longer than the platform limit (259 characters on Windows, 4095 elsewhere), target exists as a file, directory or link, target directory missing or not a directory, target cannot be checked, target cannot be written. `--output` without a value is a parser error. If the target appears after the early check, or the write fails, the run is not undone: stdout and the job record (status `completed`) stay as they are, one stderr line `antigravity:media: output not saved (output_target_unwritable): <message>` reports it, and the exit code is 1. On success, text mode prints one last line `Saved: <path>` (after any `Kept:` line) and `--json` adds `details.output: { path, bytes }`; both are absent without the flag, and without the flag every output is byte for byte what it was in 3.1.0. `--preview --output <path>` checks only the shape of the value, shows the resolved target as `output` in the preview details, and writes nothing. This flag has no measured demand yet.
- `--keep`: YouTube only; retain downloaded files and print the kept path (JSON: mediaPath). Otherwise remove the job download directory after success or failure. The kept transcript directory includes `media.info.json` with the selected language. On a failed kept download, `details.mediaPath` names the directory.
- `--json`: common envelope with command media.
- `--cwd`: resolve local input and workspace from this directory.

YouTube hosts: youtube.com, www.youtube.com, m.youtube.com, music.youtube.com and youtu.be. Watch, shorts, embed, live and youtu.be URLs with one 11-character video id; no playlists, credentials or other hosts. yt-dlp uses argv arrays, no cookies, no login, no user configuration, no playlist, a max-filesize limit, and a 10-minute download budget. Downloads use `<stateRoot>/media/<jobId>/`. Jobs record a separate download phase; the agy phase uses the existing execution budget.

Exit 0: completed; 1: validation, download or run failure; 2: cancelled agy run. Parser errors are stderr only. Expected input errors have an invalid_input envelope; failures after job creation use failed. Details: source (local/youtube), mode (video/audio/transcript), quality (or null), mediaPath, mimeType, bytes, videoId and ytDlpVersion (null for local), usage, durationSeconds, and expectations/expectationSummary when requested on a completed run. Provenance adds source, mode (the media mode), quality, videoId, bytes and ytDlpVersion; no secrets.

Errors: media_not_found, media_unsupported_type, media_too_large, youtube_url_invalid, yt_dlp_missing, download_failed, transcript_unavailable, invalid_arguments, output_target_unwritable, plus the existing agy denial, spawn and run errors. yt_dlp_missing names the winget and pip installation commands. A merge failure names ffmpeg and suggests quality 360p or audio. A denied read uses the existing remedy path and explains the directory grant.

## `vision`

- `--preview`: see [Run preview](#run-preview). Foreground only; background and continuation flags remain unsupported.

`--model-alias <alias>` selects an account model. See [Model aliases](#model-aliases).

`agy --print` has no native image input. Its `read_file` tool sends file bytes
as text, and `@file` does not create image parts. The CLI has no attachment
flag, and the internal send-message request uses `media=0`.

The local MCP server at `scripts/mcp/vision-server.mjs` returns an MCP image
content block. `vision` tells agy to call its `view_image` tool for every
named image.

```text
vision <image-path> [<image-path>...]
       [--prompt <text>]
       [--model <id> | --model-alias <alias>]
       [--expect <text>]...
       [--json] [--cwd <path>]
```

At least one image path is required. Paths are resolved from `--cwd` or the
current directory and must name existing regular files.

- `--prompt` defaults to: “Describe this image in concrete, specific detail:
  layout, elements, colors, text, and anything unusual.”
- `--model-alias <alias>` resolves an account family and conflicts with `--model`.
- `--model` overrides the [Neon medium lookup](#model-aliases).
- Vision is foreground-only. `--background` and `--wait` are not public flags.
- The MCP server accepts `.png`, `.jpg`, `.jpeg`, `.webp`, and `.gif`, with a
  10 MiB maximum per source file. A directory symlink among the ancestors is
  accepted only when the resolved file is itself named by this invocation; a
  requested file that is itself a symlink or junction is always refused;
  every path not named by this invocation is refused.
- `vision` applies the same extension list and the same 10 MiB cap before it
  starts agy, and exits 1 on the first file that breaks either limit, so a
  file the server would refuse costs no tokens.

Measured on 2026-09-02 with agy 1.1.24, `gemini-3.6-flash-high` transcribed
`ZETA-4471`, `Bežné účty`, and `1 435,50 €` exactly in three of four runs;
one run wrote `Běžné`. The `gemini-3.7-flash-high` model transcribed all
three strings exactly in one run and used about twice the input tokens,
65k compared with 33k. On 2026-10-08 with agy 1.3.1, the default
`gemini-3.6-flash-high` failed with a 503 capacity error
(`No capacity available for model gemini-3.6-flash-high`) in 2 of 5 runs, and
`gemini-3.8-flash-high` completed 5 of 5 runs. The new model used more
tokens per run (57,637 to 72,416 against 39,418 to 52,066) and finished
faster (27 to 51 seconds against 45 to 64 seconds). This is why the default
changed in 3.0.0. The numbers and the files are in
[COMPATIBILITY.md](./COMPATIBILITY.md#deprecation-and-compatibility-changes).
These are historical results. Run `agy models` for the current model IDs,
then pass a listed ID with `--model` when needed. Check the returned text
against the image when exact diacritics matter.

Run `setup` first to register the MCP server and permission. Failure to obtain
actual image content is reported through the stable
`VISION-UNAVAILABLE: <reason>` response described in the compatibility
contract, not through a special exit code.

The prompt asks for a fixed answer shape: `## Transcription` (every visible
text string of every image, verbatim, one per line, `(no text)` when there is
none), then `## Observations` (visual facts only), then `## Answer`. It tells
the model that `view_image` is the only way to see an image and that
`read_file` on an image returns bytes, not pixels. An answer from this
channel is not evidence. Cross-check the transcript against the source image
before you use the answer. The cross-checked transcript is the evidence. The
shape is requested by the prompt. agy does not enforce it, so a model can
still deviate from it. A model has returned a confident PASS while it
described UI elements that were not present.

On agy 1.1.24 a large image does not arrive inline. agy writes the MCP result
to a file in its own conversation directory and gives the model the note
`[Resource offloaded to file://<X>]` in place of the pixels. The prompt tells
the model to open exactly the `<X>` from that note with agy's `view_file`
tool, and no other path, then to answer in the same shape. Measured on
2026-09-02, a 6761-byte image was offloaded in every run and a 790-byte image
was offloaded in some runs, so do not depend on a size limit. Read the
transcript to see which path a run used.

`vision` does not accept `--add-dir`. That flag is the headless read grant
for agy's own file tools (see `rescue` and `task`); `vision` hands the
images to agy through the MCP tool with a per-run allowlist instead, so the
run never needs a directory grant. Passing `--add-dir` to `vision` is an
argument error: the command exits 1 before it validates any image path or
spawns agy.

On a completed run, if agy reported measured usage the stable usage trailer
(see [Usage trailer](./COMPATIBILITY.md#usage-trailer)) is written to stderr.

Exit status is 0 when agy reports a completed response (including the sentinel),
1 for validation/authentication/execution/state failure, and 2 for a cancelled
agy outcome.

Once `--json` is accepted, a missing image path, a rejected image, a missing
`agy` binary, or a run that did not complete emits one error envelope
(`details.error`, see [COMPATIBILITY.md](./COMPATIBILITY.md#--json)) instead
of an empty stdout body; the stderr line is unchanged either way.

### `--expect`

Repeatable. Each value is trimmed; an empty value or more than 32 values is
an argument error, stderr only, exit 1. After a completed run, each value is
checked against the `## Transcription` section of the answer: found when it
equals one transcription line exactly (both trimmed) or is a substring of
the section. This is a substring check on what agy already transcribed, not
a truth check of the image itself. Cross-check the transcript against the
source image the same way the rest of this section already asks.

If the `## Transcription` heading is missing, or the whole answer is the
single `VISION-UNAVAILABLE: <reason>` line, every value comes back
unverifiable instead of found or missing: there is nothing to check against.

Under `--json`, `details.expectations` lists `{ value, found, reason? }` per
value (`found` is `true`, `false`, or `null` when unverifiable) and
`details.expectationSummary` is `all_found`, `missing`, or `unverifiable`.
In markdown, a block prints after the answer:

```text
Expectations: missing
  missing: <value that was not found>
```

or, when unverifiable:

```text
Expectations: unverifiable
  unverifiable: no transcription section
```

The exit code is unaffected by `--expect` in this first version, whether
values are found, missing, or unverifiable.

## `status`

```text
status [<job-reference>] [--wait] [--timeout-ms <ms>] [--exit-status]
       [--json] [--cwd <path>]
```

Without a reference, status lists active and up to eight recent jobs for the
current session when `ANTIGRAVITY_PLUGIN_SESSION_ID` is set, or all sessions
when it is absent. With a reference, it displays one job without session
filtering.

If the worker disappears, `status <job> --wait` confirms the loss and records a failed job with `worker_missing`. With `--exit-status`, it exits 1.

A job reference can be an exact id, a unique id substring, or a 1-based index
into the newest-first candidate list. Extra positional arguments are not
public.

Without a reference, if `review`, `rescue`, `task`, or `vision` cached an
agy version outside this plugin's measured range (see
[`doctor`](#doctor)), status prints one stderr line: `antigravity:status —
agy <v> (seen <date>) is newer than the last measured version <newest>.`
This reads only the cached value; status itself never calls agy. `status
<id>` never prints this line.

For queued and running jobs, health is observed from the worker PID, a
persisted heartbeat written every 15 seconds, and persisted model-output
progress. Output and heartbeat updates share a five-second write throttle.
The optional `agyAliveAt` record field is written only by the background
worker while its agy child has not received exit. It is visible in existing
job objects in single-job and list `status --json` output, not added to
`result` or `cancel` envelopes.
On Windows, a missing worker or an already-gone agy in `cancel` can trigger
confirmed-tool cleanup. Unconfirmed tools stay running and are named in the
job log. See the [identity rule, limits and budget](./COMPATIBILITY.md#additive-surface-added-after-100).
Until an older job has either observation, its `startedAt` value is used, so a
live worker is `active` for recent activity, `quiet` after two minutes, and
only `possibly_stalled` after ten minutes without activity. A missing worker
is `worker_missing`; persisted diagnostic states such as `auth_required`,
`failed`, and `cancel_failed` remain authoritative.

- `--wait` waits for the selected job to reach `completed`, `failed`, or
  `cancelled`. Without a reference it waits until the session-filtered active
  list is empty.
- `--timeout-ms` applies only with `--wait` and defaults to 900000 (15 minutes).
  Polling is once per second. This observation deadline is independent of the
  agy execution budget; reaching it does not terminate the job and still
  returns exit 0, unless `--exit-status` is given (see below).
- `--exit-status` (added 2026-09) is opt-in and requires both a job
  reference and `--wait`; without either, it is refused before any job
  lookup: `antigravity:status — --exit-status requires a job id and --wait`
  (stderr only, exit 1). The recent list is truncated to eight jobs, so a
  list-wide judgement would be wrong; this is why the flag needs one named
  job, not the plain list. With the flag, `status <id> --wait` exits by
  that job's own outcome instead of the usual 0:

  | Outcome | Exit |
  |---|---|
  | `completed` | `0` |
  | `failed` | `1` |
  | `cancelled` | `2` |
  | wait deadline passed, job still `queued`/`running` | `3` |

  The `3` case also prints one stderr line: `antigravity:status — wait
  timed out; job <id> is still <status>.` Markdown and `--json` output are
  identical with and without `--exit-status`; only the exit code (and, on
  the timeout outcome, that one stderr line) differs.

Status returns 0 whenever it successfully produces a snapshot, including
after the wait timeout and when the observed terminal status is failed or
cancelled, unless `--exit-status` changes this per the table above. It
returns 1 when state cannot be read or a reference cannot be resolved. It
does not return 2 for a cancelled job outside of `--exit-status`.

Once `--json` is accepted, a reference that resolves to no job, or lock
contention on the job state, emits one `state_error` error envelope
(`details.error`, see [COMPATIBILITY.md](./COMPATIBILITY.md#--json)) instead
of an empty stdout body; the stderr line is unchanged either way.

A finished job's index entry (and therefore the "Recent Jobs" table and
`--json`) additionally carries `answerBytes` (UTF-8 byte length of the stored
answer) and `answerLines` (line count; a trailing newline does not add a
line), set once the job reaches a terminal state. These fields are additive
and `null`/absent on legacy records.

A job with one or more headless denials (agy >= 1.1.20; see [headless read
access](./COMPATIBILITY.md#headless-read-access)) carries a `Denied` column
in both status tables (a count, or `-`), and `--json` carries a per-job
`deniedActionsCount` on every job in a list. `status <id>` (single job) adds
a "## Denied Actions" markdown section, one line per action with its remedy,
and `--json`'s `details.job.deniedActions` carries the same list as
`{ action, displayName, target, remedy }`. `target` (added in 2.0.0)
is the denied tool-parameter value agy named, or `null` when it is unknown;
the markdown line and `target` both name it when present. Absent on a clean
run or a legacy record.

A job whose answer was cut short by agy's own print timeout (agy >= 1.1.28;
see [print timeout and fatal-error reporting](./COMPATIBILITY.md#print-timeout-and-fatal-error-reporting))
carries a `Partial` column in both status tables (`partial`, or `-`), and
`--json` carries the same `agyPrintTimeout` field on every job in a list.
`status <id>` (single job) adds a "Note:" markdown line naming the expired
timeout, and `--json`'s `details.job.agyPrintTimeout` carries
`{ limit: string | null }`. Absent on a clean run or a legacy record.

A job's own agy conversation id, whenever agy reported one, is carried at
`--json`'s `details.job.agyConversationId` for `status <id>` and as a
per-job `agyConversationId` field in the all-jobs list — present on a
completed job and also on a failed or denied one, so a host can resume the
conversation even when it never passed `--conversation` itself (see [denied
runs](#denied-runs-resuming-and-the-interactive-prompt) above). This is
distinct from `conversationId` (the same envelope's existing field), which
is only the id the *caller* passed in via `--conversation`; `null` when agy
never reported a conversation id, including on a legacy record.

A job's `provenance` record (`pluginVersion`, `agyVersion`, `listedFlags`,
`model`, `effort`, `mode`, `addDirCount`, `requestedAt`) is set once when the job is
created and carried at `--json`'s `details.job.provenance` for `status <id>`
and as a per-job `provenance` field in the all-jobs list (it lives on the
index entry, so a list needs no per-job disk read for it). `status <id>`
(single job) adds a "## Provenance" markdown section, one line per non-null
field; a field is omitted, not shown as `null`. `listedFlags` (the forwarded
flag help listing captured at job creation, or `null`) is carried in `--json`
only; the markdown section does not print it. The Recent Jobs table adds
`Model` and `Effort` columns only when at least one listed job's provenance
names either one; otherwise the table is unchanged. `null`/absent on a
legacy record written before this field existed.

`status <id> --json` also carries `details.job.result.reportedModel`: the
model agy's own `result` event named, when that event carries one; `null`
otherwise, including on every record measured so far.

For a `review` job that computed an input hash (see [`review`'s
`--preview`/`--require-complete`](#review) above), `details.job.request.inputHash`
carries `sha256:<hex>` of the exact prompt string sent to agy, and the
"## Provenance" markdown section adds a line `Input hash: sha256:...`. This
does not add a field to the `provenance` record itself; it reads the job's
own `request.inputHash`. Absent for any job that never reached input
selection (a non-`review` job, or a `no_changes` run).

## `result`

```text
result [<job-reference>] [--head <n>] [--tail <n>] [--check-locations] [--check-current]
       [--export <path>] [--json] [--cwd <path>]
```

The reference accepts the same exact-id, unique-substring, and 1-based-index
forms as `status`. Without a reference, result selects the newest finished job
in the current session when `ANTIGRAVITY_PLUGIN_SESSION_ID` is set, or the
newest finished job across sessions otherwise. An explicit reference is not
session-filtered. Active jobs are rejected with guidance to use `status`.

`--head <n>` and `--tail <n>` (additive) each take a positive integer number
of lines and may be combined; `--head 0` (or any non-positive value) is an
argument error. Without either flag, output is unchanged. When a flag cuts
the stored answer, the markdown output ends with a line `(showing <k> of
<total> lines; full answer stored)`, and `--json` sets `details.truncated:
true` while `answer` holds the cut text; `details.result.rawOutput` carries
the same cut text too, not the full stored answer, so the `--json` path
saves the same bytes the markdown path does. The cut is applied to the
stored answer text itself (lines only; a multi-byte UTF-8 character is never
split), not to the metadata-fallback shape a job without a stored answer
renders.

If measured usage was stored, the stable usage trailer is written to stderr.
Exit status is 0 for a completed job, 1 for a failed, active, missing, or
unreadable job, and 2 for a cancelled job. A failed or cancelled job can still
produce a result payload before its nonzero exit.

A stored `failed` job keeps its normal envelope (`status: "failed"`, `answer`
as stored) and adds `details.error.code: "job_failed"` under `--json`, naming
why without repeating the raw upstream stderr. When agy gave a reason (for
example `API error (attempt 1): UNAVAILABLE (code 503): No capacity available
for model ...`), `details.error.message` is that reason as one redacted line
(see [Failure reason](./COMPATIBILITY.md#failure-reason)). Without a safe
reason it stays `job <id> failed.` A reference that resolves to
no job, one that is still active, or lock contention on the job state emits
one `state_error` error envelope instead (see
[COMPATIBILITY.md](./COMPATIBILITY.md#--json)); the stderr line is unchanged
either way.

When the stored result carries one or more headless denials, the markdown
output ends with a "## Denied Actions" section, one line per action with its
remedy, and `--json` sets `details.deniedActions` to the same list as
`{ action, displayName, target, remedy }`. `target` (added in 2.0.0)
is the denied tool-parameter value agy named, or `null` when it is unknown;
the markdown line and `target` both name it when present. This is appended
after the answer text and is never folded into the opaque `answer` field.
Absent when the run had no denial.

When the stored result carries agy's own print-timeout marker (agy >= 1.1.28;
see [print timeout and fatal-error reporting](./COMPATIBILITY.md#print-timeout-and-fatal-error-reporting)),
the markdown output ends with a "Note:" line naming the expired timeout
(appended after the denied-actions section when both are present), and
`--json` sets `details.agyPrintTimeout` to `{ limit: string | null }`. This
is a distinct key from `details.truncated` above, which already means the
`--head`/`--tail` display cut — the two never collide. Absent when the run
had no print-timeout marker.

`--json` also carries the same agy-reported conversation id at the top level,
`details.agyConversationId` — the same value already nested under
`details.result.agyConversationId`, surfaced in the same place `status <id>
--json` puts it (`details.job.agyConversationId`). Distinct from
`details.conversationId` (the id the caller passed in). `null` when agy
never reported one.

`--json` carries `details.provenance` (the same job provenance record
`status <id> --json` puts at `details.job.provenance`), `details.inputHash`
(the same `review`-only field `status <id> --json` puts at
`details.job.request.inputHash`), and `details.reportedModel` (the same
field `status <id> --json` puts at `details.job.result.reportedModel`). All
three are `null`/absent on a legacy record or a non-`review` job.
The markdown output appends the same "## Provenance" section `status <id>`
uses, one line per non-null field including `Input hash: sha256:...` when
present, after the answer text and after any denied-actions/print-timeout
sections. It is never folded into the opaque `answer` field.

For a completed `review --findings-json` job, `--json` also carries
`details.findings`, `details.findingsStatus`, and (when not valid)
`details.findingsError`, the same three fields the review itself reports
(see [`review`](#review)). They are checked when `result` runs, from the
stored `details.result.structuredRaw` (agy's structured output as JSON text,
`null` when agy sent none). The markdown output gets one line,
`Findings: <valid|invalid|missing>`, before the "## Provenance" section.
Without the flag, or for a job that did not complete, none of this appears.

`result <job-id> --check-locations` (additive, 2026-09)
runs the same heuristic citation-location check `review --check-locations`
runs, against the job's already-stored answer and hunks. It never calls agy
again. It works even on a job reviewed without `--check-locations` at review
time, because `request.hunks` is stored on every review job. `--json` adds
`details.locationCheck`, the same shape [`review`](#review) documents, or
`null` on a job stored before `request.hunks` existed. Either way, one
stderr line and one appended markdown line report the outcome: the summary
line when the check ran, or `antigravity:result — location check
unavailable: this job predates hunk storage.` when it could not. Without the
flag, `details` carries no `locationCheck` key. See [Heuristic location
check](./COMPATIBILITY.md#heuristic-location-check).

`result <job-id> --check-current` (additive, 3.2.0) tells whether the review
input built from the repository now is the same as the input a finished
`review` job sent. It runs the same two functions `review` ran
(`collectReviewContext`, then `buildReviewInput`) with the scope, base, focus
and findings flag stored on the job, so every hash rule of the review (line
endings, the diff size cap, skipped files, untracked content) applies
unchanged. It reads git only: no agy call, no probe, no network, no write to
the job record or any state file, and it works with agy absent. `--json` adds
`details.checkCurrent: { status, reason?, checkedAt }`. `status` is `match`
(the new `inputHash` equals the stored one), `changed` (both hashes exist and
differ) or `unknown` (the check could not run; `reason` is `legacy_record`,
`base_not_found`, `default_base_not_found` or `collection_failed`). One line,
`antigravity:result — currentness check (snapshot): <status>.` (with
` (<reason>)` before the full stop when there is a reason), goes to stderr and
is appended to the markdown output after the location-check line. The check is
a snapshot of the moment of the call and not a lock: the repository can change
the next second. The stored `scope` is the resolved one. A stored `base` of
`null` on a `branch` review means the review compared against the default
base, so the check resolves it again today by the same rule (local `main`,
then `master`); if neither resolves the status is `unknown`. A CRLF-only
change of a file is a change of the input and gives `changed`. A job of any
other kind is refused: `invalid_input`, code `check_current_unsupported_kind`,
exit 1, nothing computed. A job that is still running is refused like
`result` refuses it. A record that only carries more request fields than
this version knows (for example `request.pairId`) is checked like any other.
Without the flag, `details` carries no `checkCurrent` key. This flag has no
measured demand yet.

`result <job-id> --export <path>` (additive, 3.2.0) writes the job's stored
record to a NEW local file: exactly the JSON that `result <job-id> --json`
prints with no other flag (the safe, redacted shape, Google OAuth URLs
removed, two-space indent, one final newline). `--head`, `--tail`,
`--check-locations` and `--check-current` change only what the call prints:
the file is never cut and never carries `truncated`, `locationCheck`,
`checkCurrent` or `exported`. It works for every job kind, only for a finished
job (the rule `result` uses to show a job), and never includes the original
prompt, which the job record does not store. The path resolves against
`--cwd` or the caller directory. The plugin never overwrites: the target must
not exist (a file, a directory or a link, none of them followed), its parent
directory must exist, and the file is created exclusively; a partial file is
removed if the write fails. Every refusal is `invalid_input` with code
`export_target_unwritable`, exit 1, nothing written and nothing else printed;
the message names the case (empty path, control character in the path shown
escaped, path longer than the platform limit, target exists as a file,
directory or link, target directory missing or not a directory, target cannot
be checked, target cannot be written). `--export` without a value is a parser
error. On success `--json` adds `details.exported: { path, bytes }` (the path
through the display sanitizer) and text mode ends with one line
`Exported: <path>`; both are absent without the flag. There is no overwrite
flag and no launch command in the file. This flag has no measured demand yet.

When the index selects a job whose detail file is missing, malformed, or not a
valid job record, `result` writes `antigravity:result — stored job <id> is
unreadable.` to stderr and exits 1. Under `--json` this is the
`state_error`/`invalid_job_record` error envelope described above, not a
success envelope. A valid completed record whose answer is empty keeps the
normal completed metadata response.

## `cancel`

```text
cancel [<job-reference>] [--json] [--cwd <path>]
```

Only active (`queued` or `running`) jobs are candidates. The reference accepts
an exact id, a unique id substring, or a 1-based index into the newest-first
active list. Without a reference, cancel selects the newest active job. It is
not session-filtered.

The command attempts to terminate the persisted worker process tree and the
recorded agy process, then records `cancelled` only when all known targets are
confirmed killed or already absent. A job with no recorded process id, a
termination failure, or a state persistence failure remains an error and can
be retried.

On Windows, when agy was already absent, cancel also attempts the confirmed-tool
cleanup described in [Compatibility](./COMPATIBILITY.md#additive-surface-added-after-100).
Its cancellation outcome still describes the recorded worker and agy roots.
Tool cleanup changes only the job log. An unconfirmed tool or a failed query
can leave tools running even when cancel reports `cancelled`.

Before it signals a recorded process, cancel checks its start time. At launch
the plugin stores the OS start time of each worker and agy process in the
job record (`workerProcessStartedAt`,
`agyProcessStartedAt`). Cancel reads the start time again, and the two must
agree to within 1 second. A replacement process with a start time within
1 second of the recorded time passes this check and is not caught. A start
time outside that window fails the check, also on a second cancel.
When the start time differs by more than 1 second, cannot be read, or is not
in the job record (a job that an older version started), cancel does not
signal that process. It reports the target with the outcome `unconfirmed`,
records `cancel_failed`,
and exits 1. Stop the process yourself if you know it is the job's process. A
recorded process that is no longer running is `not_found` and is not
signalled. The time between the check and the signal is a separate limit:
the process can end and the OS can give its id to another process then.

Cancel reads job state only from directories that pass the shared temp
directory check (see [SECURITY.md](../SECURITY.md#shared-temporary-directories-posix)).

Exit status is 0 only when cancellation is established and persisted, and 1
for resolution, termination, state-lock, or persistence failure.

Once `--json` is accepted, a reference that resolves to no active job emits
one `state_error` error envelope (`details.error`, see
[COMPATIBILITY.md](./COMPATIBILITY.md#--json)) instead of an empty stdout
body; the stderr line is unchanged either way. A termination or persistence
failure keeps its own existing `cancel_failed`/`state_busy` envelope
(unchanged by this).

## `update`

```text
update [--apply] [--json]
```

`update` is a standalone dispatcher convenience, not one of the ten verbs.
No host wrapper reaches it, and its `--json` output is unstable in 3.x. It
reads the running version, asks the npm registry for the latest version
(cached 24 hours), and prints the update command of every host it finds on
`PATH`. Without `--apply` it changes nothing.

The registry check retries at most twice on a network error, HTTP 429, or
5xx, waiting `500ms * 2^attempt` plus up to 250ms of jitter between
attempts, honouring a numeric `Retry-After` header when the registry sends
one. All of this, delays and body reading included, fits inside one 25
second total budget: no new attempt starts once starting it would exceed
that budget, and each attempt's own 10 second per-request timeout is capped
at whatever of the 25 seconds remains when that attempt starts, so no single
request can carry the whole call past its budget. The effective
`Retry-After` cap under this budget is therefore whatever of the 25 seconds
remains when a retry is scheduled, not the full 30 seconds the header format
allows. A 4xx other than 429, malformed JSON, and the semver check above
never retry; an `update --apply` step never retries either.

`--apply` runs those commands for the hosts that are present, and prints each
command before it runs it. It stops a host at the first failing step and
exits 1. On Windows, `update --apply` refuses a `.cmd`/`.bat` step before
spawning when its command path or any argument contains `&`, `|`, `<`, `>`,
`^`, `%`, `!`, `"`, or a carriage return/newline.

Per host, `--apply` does this:

- Claude Code: `plugin marketplace update antigravity` first, then
  `plugin update antigravity@antigravity`. Without the marketplace refresh,
  `plugin update` reports the version you already have as the latest.
- Codex CLI: `plugin marketplace list` first, then `plugin remove` and
  `plugin add`, both with the qualified `antigravity@antigravity` name. If
  the `antigravity` marketplace is a local clone, the command prints the path
  and tells you to pull that clone first, because `plugin add` installs the
  version the clone holds. After the install it reads the version from the
  plugin root that `plugin add` prints, prints `installed <version>`, and adds
  one line when that version is not the latest. It never pulls or changes your
  clone.
- agy: first it reads the npm registry record of the latest version
  (`https://registry.npmjs.org/@southcarpet%2Fantigravity-plugin/<version>`)
  for its `dist.integrity`. Then `npm pack` of that version, run from the
  update's own temporary directory with
  `--registry=https://registry.npmjs.org/` and
  `--@southcarpet:registry=https://registry.npmjs.org/`, so an `.npmrc` in
  your current directory cannot choose where the tarball comes from. The
  integrity that `npm pack` reports and the sha512 of the tarball file must
  both equal the registry's value. Then `tar -x`, and the extracted
  `package/package.json` must name `@southcarpet/antigravity-plugin` and that
  version. The shared preparation helper then makes a separate `antigravity/`
  copy with the ten native wrappers under standard `skills/` paths. Only
  after preparation succeeds does `plugin uninstall` run, followed by
  `plugin install` of that prepared copy. The source extraction and tarball
  bytes stay unchanged. If the record cannot be read or a check fails, the
  command prints the reason, runs no later step, so the installed copy stays
  as it was, and exits 1. With the registry check disabled or unreachable
  there is no known latest version, so this host is skipped.
- npx: nothing. An unversioned `npx` resolves the latest version on every run.

Before it runs a step, `--apply` compares the real path of the current
directory with the agy install root (`~/.gemini/config/plugins/antigravity`),
junctions and symlinks included. When the current directory is that root or
lies inside it, `--apply` prints one line, changes this process to its own
temporary directory, and runs every step from there, because agy cannot
remove a directory that a running process uses as its working directory. If
it cannot change the directory, it runs no step and exits 1. Any other
current directory is passed to the steps unchanged, except `npm pack`, which
always runs from the update's temporary directory. A sibling directory whose
name only starts like the root's name does not count as inside it.

`ANTIGRAVITY_NO_UPDATE_CHECK=1` skips the registry check.

## Model aliases

The listing deadline is 20 seconds. Output is capped at 65 536 characters;
larger output is refused with reason "listing too large".
`details.modelAlias` appears in foreground and awaited `--show-result` output.
Queued background envelopes and `result <id> --json` carry the alias in
`details.provenance` (`requestedAlias`, `resolvedModel`).

`task`, `rescue`, `review`, `vision`, and `media` accept `--model-alias <alias>`.
This flag conflicts with `--model`. Exact `--model <id>` is passed unchanged,
without a listing. IDs that start with a dash are refused.

With neither flag, vision and media analysis look up the newest Neon version
and require its `-medium` variant. If the lookup fails, they omit `--model`
and print one warning on stderr. Explicit aliases still fail if unavailable.
Transcript-only media uses no model. Preview makes no lookup and shows
`modelAlias: "neon"`, `model: null`, `modelResolution: "unresolved"` and
`--model <unresolved alias>`. The note explains the fallback.
See the [selection rules and warnings](COMPATIBILITY.md#model-selection-in-330).

| Alias | Case-insensitive token in the listed id |
|---|---|
| `neon` | `neon` |
| `carbon` | `carbon` |
| `helium` | `helium` |
| `hydrogen` | `hydrogen` |
| `flash` | `flash` |
| `argon` | `argon` |
| `pro` | `pro` |
| `sonnet` | `sonnet` |
| `opus` | `opus` |
| `gpt-oss` | `gpt-oss` |

Alias names are case-sensitive. Model-id token matching is case-insensitive.
Aliases skip Orchestrator IDs. Use an exact ID to request one.
One `agy models` call fetches the account listing. Each nonblank row must be
`id<TAB>name`, with exactly two nonempty fields. Duplicate ids keep the first
name. Row order has no effect. The first numeric version in the id is compared
component by component (dots and hyphens separate components). The newest
version wins before effort selection. Explicit `--effort` selects its suffix;
otherwise `-medium` wins, or the only available row. No arbitrary variant is picked.
`agy-default` also uses this default selection but sends no effort flag.
Vision and media do not accept `--effort`.

Refusals return exit 1 before a model call. Family absent prints the alias,
its token list, and the full listing. An effort mismatch prints the alias and
the requested effort. An unknown alias is refused. Failed, empty, malformed,
auth-required, or timed-out listings use "model-alias listing unavailable"
and the remedy "run setup or pass --model <id>". JSON refusals use
`details.error.code: model_alias_unavailable`. Conflicting flags use the
existing argument error. There is no separate agy version floor or ceiling.
Review preview and empty reviews do not resolve aliases. Transcript-only media
without a prompt does not resolve an alias because it sends nothing to agy.

Foreground and awaited alias runs add `details.modelAlias` with `requestedAlias`, `resolvedModel`, and
`listingSource: "agy models"`. Jobs keep `provenance.requestedAlias` and
`provenance.resolvedModel` separately from `result.reportedModel`.
The new provenance fields are null on exact-id or default runs.
Task `--continue`/`--conversation` and rescue `--resume`/`--continue`/`--conversation`
replay only the matched job's non-empty `provenance.resolvedModel`
without a listing, and record `provenance.replayedFromJobId`. A missing job or
stored id keeps the old resume behavior. Plain continuation uses the newest
same-kind job in the current session. Explicit conversations match the stored
caller id or agy conversation id. Explicit new model choices override replay.
Resume copies only the model id. Effort follows the current call's normal rules;
it is not copied from the older job. Review continuation does not replay a stored model.

For all five verbs, when both a requested model and agy's reported model are
available, `details.modelMismatch` is true or false after trim and case folding.
Completed or failed runs with a mismatch print one stderr line:
`antigravity:<verb> — warning: agy reported model "<reported>", requested "<requested>".`
The exit code does not change. If either value is missing, the field and
warning are absent. The reported model comes only from agy's result event
`model` field. Versions measured before this release did not supply it.

## Run preview

On task, rescue, vision and media, `--preview` validates local input and shows a fresh foreground request without an agy probe, model listing, download or state write. It works without agy. It returns 0 on valid input; validation failures keep their normal exit codes. Alias values stay unresolved until a real run calls `agy models`. `--add-dir` values are redacted; only their count is shown.
For diff previews, see [review](#review). Vision and media show their default as an unresolved alias. Task and rescue retain their normal effort selection.

The JSON envelope has status `preview`, jobId `null`, answer `null`, and these details keys:

- `prompt`: the text sent over stdin. A local vision or media preview includes the file path here because the real prompt names the file. No other field holds a path. For YouTube, downloaded bytes and paths are unavailable, so placeholders mark them.
- `argv`: the shared runtime builder's ordered argv, including print timeout and the stream-json tail. Each add-dir value is the directory count as a string; an alias model value is `<unresolved alias>`.
- `model`: an exact id or the normal default, or null for an unresolved alias or no model.
- `modelAlias`: the requested alias, or null.
- `modelResolution`: `default` when no model id is sent (task or rescue without a model flag), `exact` when an id is sent (including the built-in default id for vision and media), or `unresolved` for an alias.
- `modelResolutionNote`: states that the real run resolves an alias through agy models, or null.
- `addDirCount`: number of additional readable directories. Paths are never listed as argv values.
- Media `source`: local or youtube.
- Media `mode`: video, audio or transcript.
- Media `quality`: selected quality, or null.
- Media `videoId`: parsed YouTube id, or null.
- Media `agyCall`: false for transcript-only output, true otherwise. Transcript-only preview has empty argv and null prompt because it has no model call.
- Media `timestamps` (3.2.0): `true` only when `--timestamps` was given; absent otherwise.
- Media `output` (3.2.0): the resolved target of `--output`, through the display sanitizer; absent without the flag. The preview checks only the shape of the value (not empty, no control character, not beyond the platform limit) and never touches the file system for it.

Each preview conflict uses the parser's existing `cannot combine --preview and --<flag>` refusal (exit 1). Unsupported flags on vision/media keep their existing refusal (exit 1).

### Rescue prompt files

- `rescue --prompt-file <path>` reads UTF-8 text with the same 512 KiB cap as task. It also accepts --resume, --continue and --conversation to supply a new turn.
- `rescue --prompt-file -` reads stdin in the standalone CLI only. Host wrappers refuse it with `--prompt-file - (stdin) is available in the standalone CLI only`.
- A positional prompt is refused with `cannot combine --prompt-file with a positional prompt`.
- Content failures keep `prompt_file_too_large`, `prompt_file_unreadable` and `prompt_file_empty` (exit 1). The first non-empty line becomes the title, capped at 80 characters.

### Release 3.2.0 implementation references

The model-family selector is `scripts/lib/model-alias.mjs`. The read-only
review snapshot check is `scripts/lib/review-currentness.mjs`. Two-model
comparison is `scripts/lib/review-compare.mjs`; new-file output validation
is `scripts/lib/output-file.mjs`. These are internal modules, not commands.
The Windows process adapter and worker diagnostics preload change process
handling only. See Compatibility, sections "Windows console windows" and
"Additive surface", for the hide rule, signal bridge, retry bounds and
job-log diagnostics. No runtime dependency was added.

The worker starts with a Node `--import` diagnostics preload. It appends
bounded runtime diagnostics to the job log before normal worker handling.
The process adapter uses `spawnInteractive` only for setup sign-in; it keeps
that run interactive. The Windows bridge handles SIGINT, SIGTERM, SIGHUP
and SIGBREAK. A cleanup query has a 15000 ms timeout. Remaining candidates
are logged with `not signalled: cleanup time budget used`; each cleanup
keeps the 60-second budget described in Compatibility.
