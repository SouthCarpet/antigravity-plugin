# Antigravity plugin 3.x compatibility contract

This document defines the public contract for `antigravity-plugin` 3.0.0 and
later 3.x releases. The implementation at 0.2.4 is the baseline from which
the original contract was frozen. 2.0.0 was the baseline for 2.x. 3.0.0 is
the baseline for 3.x. It keeps the 2.x surface and changes one default: the
model that `vision` uses (see [Deprecation and compatibility
changes](#deprecation-and-compatibility-changes)). A behavior is public only
when this document or the [commands reference](./COMMANDS.md) says it is
promised.

Plugin 3.3.0 is this package's version number. Measured versions of Google's
Antigravity CLI span 1.1.15 to 1.6.1; newest measured 1.6.1. Coverage differs
by version. The 1.4.0 checks cover native discovery, `doctor`, `task`,
`status`, `result`, running-job `cancel`, `rescue`, `review`, and one simple
`vision` image. `setup` was not run on 1.4.0. See the
[per-version table](#supported-matrix) and [runtime probes](#agy-140-runtime-probes).
The two version lines advance independently. A new agy release does not
change the plugin version.

## Supported matrix

| Surface | Supported in 3.x |
|---|---|
| Hosts | Claude Code (`/antigravity:<verb>`), Codex CLI (`$antigravity <verb>`), agy-native (install/list/validate; interactive TUI `/antigravity:<verb>` via native skills in the prepared agy copy; standalone CLI as the fallback that always works), and the standalone CLI (`npx @southcarpet/antigravity-plugin <verb>`, `antigravity-plugin <verb>` after install, or `node bin/antigravity.mjs <verb>`) |
| Operating systems | Linux, Windows, and macOS. All three run the full CI suite on every pull request to `main` and on every push to `main` or a release branch. A dated example from an earlier release is CI run 34289858536 (created 2026-09-08 23:16:08): six cells green, CodeQL run 34289858532 green. `macos-latest` used runner image `macos-26-arm64` (Node 22.3.x and Node 24: 886 tests, 873 passed, 13 skipped, 0 failed). `windows-latest` used `windows-2025-vs2026` (886 tests, 881 passed, 5 skipped, 0 failed). `ubuntu-latest` used `ubuntu-24.04` (886 tests, 873 passed, 13 skipped, 0 failed). Other Node platforms remain best-effort. Live `agy` runs (see the verbs-exercised-live tables below) have not happened on macOS; that coverage stays best-effort until they do. The Windows cells build a compiled `csc.exe` stand-in for `agy` (test-only, see `tests/helpers/fake-agy.mjs`); `node --test` runs each test file as its own process, so before 2026-09-26 those processes could race to compile the same cached output file and fail with `CS0016` (seen on `windows-latest` in CI runs on 2026-09-12 and 2026-09-25). Each compile now targets a unique temp path and is promoted into the shared cache, so no two processes write the same file. |
| Public verbs | Ten: setup, review, rescue, task, media, vision, status, result, cancel, doctor. |
| Optional YouTube tools | yt-dlp 2026.10.26; ffmpeg for video merges. Local media needs neither. |
| Node.js | `>=22.3.0` |
| Google Antigravity CLI | Measured versions span `agy` 1.1.15 to 1.6.1; newest measured 1.6.1. Coverage differs by version. See the [per-version table](#supported-matrix) for live results and limits. |

The standalone package-binary spelling (`antigravity-plugin`) is the CLI
interface name after install. The published npm package is
`@southcarpet/antigravity-plugin`. The supported distributed path is
`npx @southcarpet/antigravity-plugin <verb>`; a clone may still run
`node bin/antigravity.mjs <verb>`.

The Node floor is 22.3.0 because Node 18 and 20 are EOL as of this contract,
and 22.3.0 is the first Node 22 release on which this repository's full test
suite can run (`mock.module()` and `--experimental-test-module-mocks`). The
runtime has no npm dependencies.

The tested agy matrix is intentionally narrow. Every delegated verb uses
agy's stream-JSON input and output. agy 1.1.15 rejected the input envelope
accepted by 1.1.14. This broke every delegated verb until this plugin changed
its transport. The same envelope was confirmed on 1.1.17. `setup` probes and
displays the installed version but does not enforce this matrix. A successful
probe does not promise that an unlisted agy version is compatible.

| agy version | Verbs exercised live | Date |
|---|---|---|
| 1.1.15 | All eight: `setup`, `review`, `rescue`, `task`, `vision`, `status`, `result`, and `cancel` | 2026-08-21 |
| 1.1.17 | All eight: `setup`, `review`, `rescue`, `task`, `vision`, `status`, `result`, and `cancel` | 2026-08-21 |
| 1.1.24 | `rescue`, `task`, `vision`, and `result` | 2026-09-02 |
| 1.1.27 | `task`, `rescue`, `review`, `vision`, `status`, `result`, and `cancel`. `setup` was not run live. | 2026-09-09 |
| 1.2.1 | `task`, `rescue`, `review`, `vision`, `status`, `result`, and `cancel`. `setup` was not run live. | 2026-09-11 |
| 1.2.7 | `task`, `rescue`, `review`, `vision`, `status`, `result`, and `cancel` (`probe-task-foreground-json.txt`, `probe-rescue-json.txt`, `probe-review-json.txt`, `probe-vision-json.txt`, `probe-background-lifecycle.txt`). `setup` was not run live. | 2026-09-19 |
| 1.2.11 | `task`, `rescue`, `review`, `vision`, `status`, `result`, and `cancel` (`probe-task-foreground-json.txt`, `probe-rescue-json.txt`, `probe-review-json.txt`, `probe-vision-json.txt`, `probe-background-lifecycle.txt`). `setup` was not run live. | 2026-09-25 |
| 1.2.12 | `setup` with `--skip-vision`, `task` foreground and background, `status` list, `result`, and smoke-only measurement. `review`, `rescue`, `vision`, and `cancel` were not run live on 1.2.12. See the [structured output flag](#structured-output-flag) probe. | 2026-09-27 |
| 1.3.1 | Measured pass: `doctor`; `task` foreground, and background with `--wait`; `status` list and by job id; `result`; `cancel` of a running job; `review`, plain and with `--findings-json`; `setup --skip-vision`; `rescue` with a trivial prompt; `--add-dir`; `vision` with `gemini-3.8-flash-high` (5 of 5 runs, one with a path that holds a space, `#`, and `%`); `vision` with `gemini-3.6-flash-high` (3 of 5 runs); `agy plugin install`, `list`, `validate`, and `uninstall` in an isolated profile. Measured failure: `vision` with `gemini-3.6-flash-high` failed 2 of 5 runs with a 503 capacity error; `rescue` with a prompt that needs a shell command failed because agy headless mode denied the `command` tool (the plugin named the tool and gave the remedy); `cancel` of a job that had already finished returned `job_not_found`, exit 1; `setup --json` is not supported. Not measured: `setup` without `--skip-vision`, `setup --remove-vision`, `review --background`, `--show-result`, `--request-id`, `--prompt-file`, `--preview`, `--check-locations`, `--mode`, and resuming a conversation with `--continue` or `--conversation`. 1.2.13 to 1.3.0 were not run live. See the [agy 1.3.1 probes](#agy-131-probes) for the raw files. | 2026-10-08 |
| 1.4.0 | Measured pass: native discovery of all nine exact aliases and one TUI `doctor --json`; `task` foreground and background; `status` and `result` for that background job; `cancel` of an observed running job; trivial foreground `rescue`; plain `review` detecting a subtraction regression; one synthetic `vision` image with `--expect`. Not measured: `setup`, the remaining flags/modes, and all nine verbs through native wrappers. See the [1.4.0 runtime probes](#agy-140-runtime-probes). | 2026-10-16 |
| 1.5.0 | On 2026-11-04: setup --skip-vision, task foreground/background, status/result/cancel lifecycle, rescue, plain review and findings review, vision. The native doctor attempt was denied; its alternate skip-permission run is not a normal-wrapper pass. Probe ids dated 2026-11-04: (setup-skip-vision.txt, task-bg-wait.txt, cancel.txt, rescue.txt, review-plain.txt, review-findings.txt, vision.txt, native-doctor.txt, native-doctor-skip.txt). Media and doctor tool probes on 2026-11-06 are recorded below. | 2026-11-06 |
| 1.5.1 | Media local and YouTube probes, near-cap file and doctor. Partial coverage and exact outcomes below. The installed binary reported 1.5.1 during these runs; 1.5.0 remains the separate measurement above. | 2026-11-06 |
| 1.5.3 | Standalone measured pass: plugin version and review help; doctor receipt (warnings, exit 0); foreground task (OK, total=7880 in=7875 out=5); rescue (RESCUE, total=7906 in=7874 out=32); working-tree review (APPROVE, total=16895 in=15348 out=1547); vision using the existing registration (red, total=29403 in=27288 out=2115); local one-second red MP4 media (Red, total=16914 in=16353 out=561); YouTube jNQXAC9IVRw transcript-only (captions, no model or usage trailer); status list and result. The first review command used unsupported --path and was refused before agy; the supported retry passed. Not run: setup, setup --remove-vision, hosts 2 to 4, agy 1.5.2, background/cancel and other optional flags. Coverage is partial. | 2026-11-09 |
| 1.6.1 | Standalone measured pass on Windows with plugin 3.3.0, in an isolated profile: `setup` (sign-in check and vision registration); `doctor` (status `ok`, agy `verified`); `task` foreground, and background with `status --wait` and `result`; `status` list; `cancel` of a running job; `rescue`; `review`, plain and with `--findings-json` (`findingsStatus: "valid"`), both found a planted subtraction bug; `vision` and local audio `media` without a model flag, both on `gemini-4-neon-medium`; the aliases `neon`, `carbon`, `helium` and `hydrogen`; `--effort xhigh` with the `neon` alias (`gemini-4-neon-xhigh`). Measured refusal: `--model gemini-4-neon-low --effort xhigh` failed with `run_failed`, because agy rejects the pair. agy reported no serving model, so these model ids are the requested ids. The account listed 23 models. Neon, Helium and Hydrogen had xhigh variants; Carbon did not. Not measured: `setup --skip-vision` and `--remove-vision`, video and YouTube `media`, background `rescue` and `review`, `--continue`, `--conversation`, `--add-dir`, `--preview`, `--models`, other optional flags, plugin installation and host wrappers. Coverage is partial. | 2026-12-21 |

The 1.1.15 and 1.1.17 runs included the usage trailer on `vision` and
`result`. The 1.1.24 runs covered foreground and background `rescue` and
`task`, `--add-dir`, and `--mode`. They also covered five `vision` runs, the
offloaded-copy fallback, a negative `vision` run, and `result` on a background
job. The runs also covered headless auto-denial detection and the
`--print-timeout` error shape. `review`, `status`, `cancel`, and `setup` use
the same runtime paths and pass the fake-agy suite. They were not run live on
1.1.24.

The newest measured version is agy 1.6.1, on 2026-12-21. Versions 1.5.4 through 1.6.0 were not measured. Each row states
what passed and what was not run. The historical 1.3.1 row retains its
per-verb results from 2026-10-08. The agy
changelogs for 1.2.13 to 1.3.0 were read, not measured. The previous smoke-only measurement is agy 1.2.12, on
2026-09-27, from the measured release tree (`probe-setup.txt`, `probe-task-foreground-json.txt`,
`probe-background-lifecycle.txt`, `probe-status-list.txt`). The 1.2.12 row covers smoke-only measurement: `setup` with `--skip-vision`, `task` foreground and background, `status` list, `result`, and the structured output flag probe. The table also retains the saved
transcripts for earlier versions. The 1.2.11 rows cover `task`,
`rescue`, `review`, `vision`, `status`, `result`, and `cancel`
(`probe-task-foreground-json.txt`, `probe-rescue-json.txt`,
`probe-review-json.txt`, `probe-vision-json.txt`,
`probe-background-lifecycle.txt`). The table also retains the saved
transcripts for 1.1.27 and 1.2.1. `setup` has no transcript for these versions except 1.2.12.

| Verb | Flags | agy | Date | Result | Transcript |
|---|---|---|---|---|---|
| `task` | `--foreground --json` | 1.1.27 | 2026-09-09 | exit 0, `status: "completed"`, answer `PROBE.` | `t5-live-task-foreground.txt` |
| `task` | `--foreground --json`, prompt `/model` then `Reply with exactly OK.` | 1.1.27 | 2026-09-09 | exit 0, `status: "completed"`, answer `OK.` Slash text was inert. | `t5-live-task-slash-inert.txt` |
| `task` | `--foreground --effort low --json` | 1.1.27 | 2026-09-09 | exit 0, `status: "completed"`, answer `LOW` | `t5-live-task-effort-low.txt` |
| `task` | `--foreground --effort high --json` | 1.1.27 | 2026-09-09 | exit 0, `status: "completed"`, answer `HIGH` | `t5-live-task-effort-high.txt` |
| `task` | `--json` (background default) | 1.1.27 | 2026-09-09 | exit 0, `status: "queued"`, job `1cd3190f559c` | `t5-live-task-background-start.txt` |
| `task` | `--foreground --json`, URL-read prompt | 1.1.27 | 2026-09-09 | exit 1, no stdout envelope. stderr: `Headless runs cannot grant "read_url"; the host must run this step itself.` | `t5-live-task-denied-foreground.txt` |
| `rescue` | `--json` | 1.1.27 | 2026-09-09 | exit 0, `status: "completed"`, answer `RESCUE` | `t5-live-rescue-foreground.txt` |
| `status` | `--json` | 1.1.27 | 2026-09-09 | exit 0, `status: "ok"` | `t5-live-status-list.txt` |
| `status` | (none) | 1.1.27 | 2026-09-09 | exit 0. Table includes a `Denied` column (`1` on the failed job, `-` on the others). | `t5-live-status-list-md.txt` |
| `status` | `1cd3190f559c --json` | 1.1.27 | 2026-09-09 | exit 0, `status: "completed"` | `t5-live-status-single-json.txt` |
| `status` | `1cd3190f559c` | 1.1.27 | 2026-09-09 | exit 0, markdown job view | `t5-live-status-single-md.txt` |
| `result` | `1cd3190f559c --json` | 1.1.27 | 2026-09-09 | exit 0, `status: "completed"`, answer `BG`. stderr `usage: total=14186 in=14117 out=69` | `t5-live-result-json.txt` |
| `status` | `--json` | 1.1.27 | 2026-09-09 | exit 0, `status: "ok"` (second list snapshot) | `t5-live-status-list-json-2.txt` |
| `status` | `fbbab048795d --json` | 1.1.27 | 2026-09-09 | exit 0, `status: "failed"`. `details.job.deniedActions`: `action` `read_url`, `displayName` `ReadUrlContent`, `remedy` `Headless runs cannot grant "read_url"; the host must run this step itself.` `deniedActionsCount` `1` | `t5-live-status-denied-json.txt` |
| `status` | `fbbab048795d` | 1.1.27 | 2026-09-09 | exit 0. `## Denied Actions` line: `- **read_url (ReadUrlContent)**: Headless runs cannot grant "read_url"; the host must run this step itself.` | `t5-live-status-denied-md.txt` |
| `result` | `fbbab048795d --json` | 1.1.27 | 2026-09-09 | exit 1, `status: "failed"`. `details.deniedActions`: `action` `read_url`, `displayName` `ReadUrlContent`, `remedy` `Headless runs cannot grant "read_url"; the host must run this step itself.` stderr `usage: total=14342 in=14131 out=211` | `t5-live-result-denied-json.txt` |
| `vision` | `<png> --prompt "Reply with the single word PROBE and the color you see."` | 1.1.27 | 2026-09-09 | exit 0. stderr `usage: total=33567 in=30598 out=2969` | `t5-live-vision.txt` |
| `review` | `--json` | 1.1.27 | 2026-09-09 | exit 0, `status: "no_changes"`, `jobId` `null` | `t5-live-review.txt` |
| `task` | `--json` (long prompt, for cancel) | 1.1.27 | 2026-09-09 | exit 0, `status: "queued"`, job `0ad4b1632d38` | `t5-live-task-cancel-start.txt` |
| `cancel` | `0ad4b1632d38 --json` | 1.1.27 | 2026-09-09 | exit 0, `status: "cancelled"` | `t5-live-cancel.txt` |
| `status` | `0ad4b1632d38 --json` | 1.1.27 | 2026-09-09 | exit 0, `status: "cancelled"` | `t5-live-status-cancelled-json.txt` |
| `task` | `--foreground --json` | 1.2.1 | 2026-09-11 | exit 1 during a real `503 UNAVAILABLE` outage. The plugin used agy's `error:` line as the job's `errorMessage`. | `t5a-task-foreground-json.txt`, `t5a-fatal-error-job-record.txt` |
| `task` | `--foreground --json`, prompt `/model` then `Reply with exactly OK.` | 1.2.1 | 2026-09-11 | exit 0, `status: "completed"`, answer `OK`. Slash text was inert. | `t5a-task-slash-inert.txt` |
| `task` | `--foreground --json`, no `--effort` | 1.2.1 | 2026-09-11 | exit 0, `status: "completed"`, answer `DEFAULT`. The job stored `request.effort: "medium"`. | `t5a-task-default-effort.txt`, `t5a-effort-job-records.txt` |
| `task` | `--foreground --effort low --json` | 1.2.1 | 2026-09-11 | exit 0, `status: "completed"`, answer `LOW`. The job stored `request.effort: "low"`. | `t5a-task-effort-low.txt`, `t5a-effort-job-records.txt` |
| `rescue` | `--json` | 1.2.1 | 2026-09-11 | exit 0, `status: "completed"`, answer `RESCUE` | `t5a-rescue-json.txt` |
| `review` | `--json`, one staged line in a scratch repository | 1.2.1 | 2026-09-11 | exit 0, `status: "completed"`, verdict `APPROVE` | `t5a-review-json.txt` |
| `task` | `--foreground --json`, URL-read prompt | 1.2.1 | 2026-09-11 | exit 1. The printed denial dropped agy's bypass advice and named `read_url` (`ReadUrlContent`) for target `example.com`. The stored result kept the complete upstream line. | `t5a-task-denied-url.txt`, `t5a-denied-job-record.txt` |
| `task`, `status`, `result`, `cancel` | background lifecycle, JSON and Markdown status, JSON result, then cancellation | 1.2.1 | 2026-09-11 | exit 0 throughout. The first job moved from `queued` to `completed`; the second job became `cancelled`. | `t5a-background-lifecycle.txt` |
| `vision` | `<png> --json` | 1.2.1 | 2026-09-11 | exit 0, `status: "completed"`, model `gemini-3.6-flash-high`. stderr carried a usage trailer. | `t5a-vision-json.txt` |
| `task` | `--foreground --json` | 1.2.7 | 2026-09-19 | exit 0, `status: "completed"`, answer `PROBE` | `probe-task-foreground-json.txt` |
| `task` | `--foreground --json`, no `--effort` | 1.2.7 | 2026-09-19 | exit 0, `status: "completed"`, answer `DEFAULT` | `probe-task-effort-default.txt` |
| `task` | `--foreground --json --effort agy-default` | 1.2.7 | 2026-09-19 | exit 0, `status: "completed"`, answer `AGYDEFAULT` | `probe-task-effort-agy-default.txt` |
| `task` | `--foreground`, URL-read prompt | 1.2.7 | 2026-09-19 | exit 1. The denial named `read_url` (`ReadUrlContent`) for target `example.com` and the resume line carried agy's conversation id. | `probe-task-denied-url.txt` |
| `rescue` | `--json` | 1.2.7 | 2026-09-19 | exit 0, `status: "completed"`, answer `RESCUE` | `probe-rescue-json.txt` |
| `review` | `--json`, one staged line in a scratch repository | 1.2.7 | 2026-09-19 | exit 0, `status: "completed"`, verdict `APPROVE` | `probe-review-json.txt` |
| `task`, `status`, `result`, `cancel` | background lifecycle, JSON status and result, then cancellation of a second job | 1.2.7 | 2026-09-19 | exit 0 throughout. The first job moved from `queued` to `completed` and `result --json` returned answer `BG`; the second job was cancelled and `status --json` reported `cancelled`. | `probe-background-lifecycle.txt` |
| `vision` | `<png> --json` | 1.2.7 | 2026-09-19 | exit 0, `status: "completed"`, model `gemini-3.6-flash-high`. stderr carried a usage trailer. | `probe-vision-json.txt` |
| `task` | `--foreground --json` | 1.2.11 | 2026-09-25 | exit 0, `status: "completed"`, answer `PROBE` | `probe-task-foreground-json.txt` |
| `task` | `--foreground --json`, no `--effort` or `--model` | 1.2.11 | 2026-09-25 | exit 0, `status: "completed"`, answer `DEFAULT` | `probe-task-effort-default.txt` |
| `task` | `--foreground --json --effort agy-default` | 1.2.11 | 2026-09-25 | exit 0, `status: "completed"`, answer `AGYDEFAULT` | `probe-task-effort-agy-default.txt` |
| `task` 2.0.1 | `--foreground --json --model gemini-3.1-pro-high`, no `--effort` | 1.2.11 | 2026-09-25 | exit 1. agy reported `--model gemini-3.1-pro-high conflicts with --effort=medium`. | `probe-task-pro-default-effort.txt` |
| `task` 2.0.2 | `--foreground --json --model gemini-3.1-pro-high`, no `--effort` | 1.2.11 | 2026-09-25 | exit 0, `status: "completed"`, answer `PRO.` | `probe-fixed-task-pro.txt` |
| `task` 2.0.1 | `--foreground --json --model claude-sonnet-4-6`, no `--effort` | 1.2.11 | 2026-09-25 | exit 1. agy reported `--effort is not supported for model "claude-sonnet-4-6"`. | `probe-task-claude-default-effort.txt` |
| `task` 2.0.2 | `--foreground --json --model claude-sonnet-4-6`, no `--effort` | 1.2.11 | 2026-09-25 | exit 0, `status: "completed"`, answer `CLAUDE.` | `probe-fixed-task-claude.txt` |
| `rescue` 2.0.2 | `--json --model gemini-3.1-pro-high`, no `--effort` | 1.2.11 | 2026-09-25 | exit 0, `status: "completed"`, answer `RESCUEPRO.` | `probe-fixed-rescue-pro.txt` |
| `task`, `status`, `result` 2.0.2 | background `--model gemini-3.1-pro-high`, no `--effort` | 1.2.11 | 2026-09-25 | Queue exit 0; the job completed and `result --json` returned answer `BGPRO`. | `probe-fixed-task-background-pro.txt` |
| `task` | `--foreground`, URL-read prompt | 1.2.11 | 2026-09-25 | exit 1. The denial named `read_url` (`ReadUrlContent`) for target `example.com` and the resume line carried agy's conversation id. | `probe-task-denied-url.txt` |
| `rescue` | `--json` | 1.2.11 | 2026-09-25 | exit 0, `status: "completed"`, answer `RESCUE` | `probe-rescue-json.txt` |
| `review` | `--json`, one staged line in a scratch repository | 1.2.11 | 2026-09-25 | exit 0, `status: "completed"`, verdict `APPROVE` | `probe-review-json.txt` |
| `task`, `status`, `result`, `cancel` | background lifecycle, JSON status and result, then cancellation of a second job | 1.2.11 | 2026-09-25 | exit 0 throughout. The first job moved from `queued` to `completed` and `result --json` returned answer `BG`; the second job was cancelled and `status --json` reported `cancelled`. | `probe-background-lifecycle.txt` |
| `vision` | `<png> --json` | 1.2.11 | 2026-09-25 | exit 0, `status: "completed"`, model `gemini-3.6-flash-high`. stderr carried a usage trailer. | `probe-vision-json.txt` |
| `doctor` | (none) | 1.3.1 | 2026-10-08 | exit 0, `doctor: 14 ok, 2 warnings, 0 problems`. agy 1.3.1 was classed `beyond_measured` because the plugin then knew 1.2.12 as the newest. | `probe-doctor.txt` |
| `task` | `--foreground --json` | 1.3.1 | 2026-10-08 | exit 0, `status: "completed"`, answer `OK`. stderr `usage: total=12514 in=12492 out=22` | `probe-task-foreground-json.txt` |
| `task`, `status` | `--background --wait`, then `status` list | 1.3.1 | 2026-10-08 | exit 0. The job completed with answer `BG`. The list also printed the advisory line that agy 1.3.1 was newer than the last measured version. | `probe-background-wait.txt`, `probe-status-list.txt` |
| `task`, `result` | `--background --wait --json`, then `result <id> --json` | 1.3.1 | 2026-10-08 | exit 0 and 0. The dispatch envelope said `queued`. `result` gave `status: "completed"`, answer `BG3`, and a usage block. stderr `usage: total=12474 in=12472 out=2` | `probe-A2-task-bg-wait.txt`, `probe-A2-result.txt` |
| `task`, `cancel`, `status` | background job, `cancel` after the job had finished (11 s), then `status` | 1.3.1 | 2026-10-08 | `cancel` exit 1, `job_not_found`, `No active antigravity jobs to cancel.` `status` gave `completed` with summary `BG2`. A cancel of a finished job is a failure by design. | `probe-A1-task-bg.txt`, `probe-A1-cancel.txt`, `probe-A1-status.txt` |
| `task`, `cancel`, `status` | background job with a long prompt, `cancel` at once, then `status` | 1.3.1 | 2026-10-08 | `cancel` exit 0, `status: "cancelled"`, `killed: true`. The soft `taskkill` failed (status 128) and the forced kill worked. `status` gave `cancelled`, `exitCode` null, no `errorMessage`. The agy process was gone 15 seconds later. | `probe-A1b-task-bg-long.txt`, `probe-A1b-cancel.txt`, `probe-A1b-status.txt`, `probe-A1b-status-after15s.txt` |
| `review` | `--json`, one staged line in a scratch repository | 1.3.1 | 2026-10-08 | exit 0, `status: "completed"`, verdict `CHANGES REQUESTED` with a critical finding at `calc.py:2`. No `details.findings` without the flag. stderr `usage: total=14054` | `probe-A3-review-json.txt` |
| `review` | `--json --findings-json`, one staged line | 1.3.1 | 2026-10-08 | exit 0, `status: "completed"`, `details.findingsStatus: "valid"` | `probe-review-findings-json.txt` |
| `setup` | `--skip-vision` | 1.3.1 | 2026-10-08 | exit 0. The output said it left the vision configuration untouched. A hash of the real `~/.gemini` tree showed no change in `config/`, `settings.json`, `mcp_config*`, or `plugins/`. | `probe-A4b-setup-skip-vision.txt`, `gemini-hash-diff.txt` |
| `setup` | `--skip-vision --json` | 1.3.1 | 2026-10-08 | exit 1, `unknown flag --json`. `setup` has no `--json` mode. | `probe-A4-setup-skip-vision-json.txt` |
| `task` | `--foreground --json --add-dir <dir under the OS temp tree>`, prompt to read a file in it | 1.3.1 | 2026-10-08 | exit 0, correct answer, `usage: total=25556`. The control without `--add-dir` also read the file, so a file under the OS temp tree needs no grant. | `probe-A5-task-add-dir.txt`, `probe-A5b-task-no-add-dir-control.txt` |
| `task` | `--foreground --json`, prompt to read a file on another drive, no `--add-dir` | 1.3.1 | 2026-10-08 | exit 1, `agy_denied`, `read_file` denied. The remedy named `--add-dir <dir>`. | `probe-A5c-read-outside-drive-no-add-dir.txt` |
| `task` | the same prompt with `--add-dir <dir on that drive>` | 1.3.1 | 2026-10-08 | exit 0, correct answer, `usage: total=22817` | `probe-A5d-read-outside-drive-with-add-dir.txt` |
| `rescue` | `--json`, prompt `Reply with exactly RESCUE` | 1.3.1 | 2026-10-08 | exit 0, `status: "completed"`, answer `RESCUE`, `usage: total=12516` | `probe-B1-rescue-trivial.txt` |
| `rescue` | `--json --add-dir .`, prompt `summarize this repository in one sentence` | 1.3.1 | 2026-10-08 | exit 1, `agy_denied`. agy tried the `command` tool (`Get-ChildItem -Path .`) and headless mode denied it. The remedy line was `Headless runs cannot grant "command"; the host must run this step itself.` The resume line was printed. Two earlier smoke runs, whose prompts needed `Get-ChildItem -Force` and `dir`, ended the same way. | `probe-B2-rescue-adddir-summary.txt`, `probe-rescue.txt`, `probe-rescue-2.txt` |
| `task` | `--foreground --json`, prompt to start a 2-second background shell command and report its output | 1.3.1 | 2026-10-08 | exit 1, `agy_denied` for the `command` tool. Raw agy gave exit 0, `status: "SUCCESS"`, an empty `response`, and `denied_actions` with `command`. An agy-internal background command cannot be measured in headless mode. | `probe-H1-internal-background-command.txt`, `raw-H2-internal-background-command.txt` |
| `status`, `result` | a failed `vision` job from the first 1.3.1 smoke run (plugin 2.1.0) | 1.3.1 | 2026-10-08 | `status <id> --json`: `failed`, `errorMessage` held the 503 text, no `details.error`. `result <id> --json`: exit 1, `job_failed` with the generic message `job 8e37ea061fe8 failed.`, the transcript in `answer`, the 503 text only in `result.stderr`. See [Failure reason](#failure-reason) for 3.0.0. | `probe-C1-status-8e37.txt`, `probe-C2-result-8e37.txt` |
| `vision` | `<png> --expect "AGY 131 OK" --json`, default model `gemini-3.6-flash-high` | 1.3.1 | 2026-10-08 | exit 1. The transcript appeared on stderr, then `failed (failed).` and a 503 `No capacity available for model gemini-3.6-flash-high`. `answer: null`, `error.code: "run_failed"`, no usage trailer. | `probe-vision-expect.txt` |
| `vision` | the same with `--model gemini-3.8-flash-high` | 1.3.1 | 2026-10-08 | exit 0, `status: "completed"`, `all_found`, `usage: total=61493 in=58871 out=2622` | `probe-vision-38-stdout.txt`, `probe-vision-38-stderr.txt` |
| `vision` | `<png> --expect "<text in the image>" --json`, default model, three runs | 1.3.1 | 2026-10-08 | Two runs exit 0, `all_found`, 39,418 and 52,066 total tokens, 63 and 64 seconds. One run exit 1, the same 503 shape (84 seconds). | `probe-E-1-default.txt`, `probe-E-3-default.txt`, `probe-E-5-default.txt` |
| `vision` | the same with `--model gemini-3.8-flash-high`, three runs | 1.3.1 | 2026-10-08 | Three runs exit 0, `all_found`, 60,765, 60,640 and 72,416 total tokens, 51, 37 and 34 seconds. | `probe-E-2-38.txt`, `probe-E-4-38.txt`, `probe-E-6-38.txt` |
| `vision` | an image in a directory named `agy118 sp#ace%20 dir`, both models | 1.3.1 | 2026-10-08 | Both exit 0, `all_found`. Default model: 40,110 total tokens, 45 seconds. `gemini-3.8-flash-high`: 57,637 total tokens, 27 seconds. | `probe-G2-vision-special-path-default.txt`, `probe-G2-vision-special-path-38.txt` |
| `task` | `--effort xhigh` | 1.3.1 | 2026-10-08 | exit 1. The plugin refused the value: `invalid value for --effort: "xhigh" (expected low\|medium\|high\|agy-default)`. | `probe-effort-xhigh.txt` |

Raw agy 1.2.11 probes retained the denied-step shape, `denied_actions`, and
stderr sentinel (`raw-denied-read-url-step.txt`). A headless `ask_question`
still appears as `step_type: "unknown"` (`raw-ask-question.txt`). A 4-second
print timeout emits the print-timeout marker, while `--print-timeout 0` waits
without a limit (`raw-print-timeout-short.txt`, `raw-print-timeout-zero.txt`).
A bad model or effort still emits an `error:` marker, and on agy 1.2.11 the
bad-effort message listed `valid: low, medium, high, max`
(`raw-fatal-bad-model.txt`, `raw-fatal-bad-effort.txt`). On agy 1.3.1 it reads
`invalid --effort "bogus" (valid: low, medium, high, xhigh, max)`
(`probe-D5-effort-bogus.txt`). The list named `xhigh`, but no tested model
accepted it then
(see [Effort levels on agy 1.3.1](#effort-levels-on-agy-131)).

The denied member from agy 1.1.27 was `read_url` (`displayName`
`ReadUrlContent`). The printed remedy line was `Headless runs cannot grant
"read_url"; the host must run this step itself.` The agy 1.2.1 run reported
the same member and also carried `target: "example.com"`. The target came from
the denied tool's `step_update` error message and was joined to the member by
its `read_url` action name.

agy 1.1.24 changes how an MCP image result reaches the model. agy writes a
large result to a file in the conversation directory and gives the model the
note `[Resource offloaded to file://<X>]` in place of the pixels. The vision
prompt answers this: it tells the model to open exactly that path with agy's
`view_file` tool. Measured on 2026-09-02, a 6761-byte image was offloaded in
every run and a 790-byte image was offloaded in some runs, so there is no
size limit you can depend on.

### agy 1.4.0 native discovery

No-inference local probes on 2026-10-16 found zero loaded skills for the
raw source/npm layout, even after an installer summary said it converted
nine command files. An explicit custom skill directory then introduced
path fragments into TUI command names. Skill count alone is not acceptance.

The agy install artifact is now a separate prepared copy. The source/npm
package stores the ten native wrappers in `agy-skills/` and has no root
`skills/` directory. `scripts/pack-for-agy.mjs` extracts the npm package,
checks its version, then prepares a sibling `antigravity/` copy with
standard `skills/<verb>/SKILL.md` paths. Each skill declares the exact
`name: antigravity:<verb>`. The protected Node invocation reaches the
existing runtime verb; the skill must show its output and stop on failure.
There is no Claude bang substitution in the native skill.

Both the pack script and `update --apply` call
`scripts/lib/agy-install-copy.mjs`. The updater does so only after its
registry integrity and extracted package identity checks, before uninstall.
The manual tarball path uses the shipped `scripts/prepare-for-agy.mjs`.
Preparation rejects a foreign manifest, missing or extra wrapper, wrong
name, symlink, or conflicting prepared copy. An unchanged existing prepared
copy is reused. The source, tarball bytes, other-host manifests and runtime
files stay unchanged. Only the separate agy install copy gains the ten
standard skill files.

Reinstall from a fresh prepared copy using [INSTALL.md](./INSTALL.md#agy-itself),
then check `plugin list --json` and TUI `/skills` for the exact ten
`antigravity:<verb>` names. Raw source validation can still report zero
skills on 1.4.0; validate the prepared copy instead. Discovery checks do not
establish live success of the nine native wrappers shipped in 1.4.0. The separate runtime
checks are listed below.

The prepared copy also passed an actual TUI check on 2026-10-16: `/skills`
listed all nine exact names, and `/antigravity:doctor --json` executed the
protected Node bootstrap after one-time approval and returned the doctor
JSON envelope for agy 1.4.0. This TUI probe covers native loading and `doctor`
only; the runtime probes below used the standalone candidate CLI.
The retained terminal transcript is partial; it is diagnostic evidence.

The standard layout follows the upstream [plugin documentation](https://www.antigravity.google/docs/plugins?tab=cli)
and [skill documentation](https://www.antigravity.google/docs/skills/).
Upstream `PLUGIN_DATA` does not change the state-variable precedence or
compatibility fallback in this release; its native invocation value was
not measured in these probes.

agy is a real host for discovery and lifecycle: `agy plugin install <path>`,
`list`, `validate`, `enable`, and `disable`. agy 1.1.15 and 1.1.17 have no
`plugin run` subcommand. After install, the ten verbs are reachable from an
interactive agy TUI as `/antigravity:<verb>` and from the standalone CLI.
Earlier hosts used converted command markdown; 1.4.0 uses the native skills
described above. The TUI wrappers locate the copied runtime
in Node: `CLAUDE_PLUGIN_ROOT` when that is set and non-empty, otherwise
`<homedir>/.gemini/config/plugins/antigravity`. They do not shell-expand
`CLAUDE_PLUGIN_ROOT`. They then refuse a plugin root whose `plugin.json` is
missing, unreadable, or does not name this plugin: the wrapper prints one line
and exits 1 without running anything from that tree. If that invocation cannot
run or does not succeed, they
instruct the reading model to print the error and stop rather than perform the
task itself; `npx @southcarpet/antigravity-plugin <verb>` is the fallback that
always works. agy stores its own copy of the tree, so an upgrade takes effect
in the TUI only after `agy plugin install <path>` is re-run. Host
installers and host-owned invocation wrappers can evolve independently. The
promise is that the four surfaces above reach the same ten runtime verbs and
accept the documented arguments when the host can load this plugin.

The Claude Code wrappers (`commands/*.md`) keep the 3.0.0 invocation contract:
each wrapper's `allowed-tools` grants one Bash prefix rule for its own exact
bootstrap invocation instead of `Bash(node:*)`; every wrapper, `rescue`
included, is `disable-model-invocation: true` and runs a fixed bang line;
the runtime output appears in a labelled fenced block; and `rescue` forwards
`--background` and `--wait` to the runtime instead of running as a
background fork. The verbs, flags, exit codes and `--json` envelopes do not
change.

`agy plugin install <path>` copies the directory it is pointed at; it does not
read `package.json` `files`. `scripts/pack-for-agy.mjs` packs this checkout
the same way `npm publish` would, extracts it into a temporary directory,
then creates the prepared agy copy described above. The printed install
command points to that copy. It holds the npm files plus ten standard skill
copies, without development files from the working tree. A hash-guarded isolated run (fresh `HOME`/`USERPROFILE`/
`APPDATA`/`LOCALAPPDATA`, real `~/.gemini` hashed before and after every step)
confirmed on 2026-09-27 that `agy plugin install`, `plugin list`,
`plugin validate`, and `plugin uninstall` against that packed copy never
touched the real `~/.gemini` store on agy 1.2.12: verified, transcript
`probe-plugin-install-pack.txt`.

### agy 1.4.0 runtime probes

The plugin at version 3.0.1 was run on Windows with agy 1.4.0 and Node 25.8.1 on
2026-10-16. Scratch repositories and a separate plugin state root kept the
jobs isolated. Existing OAuth and the existing trusted vision server were
used without changing host configuration.

| Probe | Observed result | Evidence file |
|---|---|---|
| `task --foreground --json` | Completed with the exact requested marker. | `live140/foreground.stdout.txt` |
| `task --background --json`, then `status` and `result` | Queued, then completed; result held the exact requested marker. | `live140/background.stdout.txt`, `background-status.stdout.txt`, `background-result.stdout.txt` |
| `cancel` | A retry observed the same job running, then returned `cancelled`, `killed: true`, `stopped: true`; final status was cancelled. Worker, agy and their children were absent in both process checks. The first trial finished before cancellation and is retained. | `live140/cancel-retry-report.json` |
| `rescue --json` | Completed with the exact requested marker. | `live140/rescue.stdout.txt` |
| plain `review --json` | Reported the fixture's wrong subtraction at `math.mjs:1`. | `live140/review.stdout.txt` |
| `vision --expect AGY140 --json` | Read `AGY140` and the red background correctly; expectation was `all_found`, exit 0. | `live140/vision-final-report.json` |

Task and rescue requested `gemini-3.8-flash-low` with effort `low`.
Review requested `gemini-3.8-flash-high` with effort `high`.
Vision requested `gemini-3.8-flash-high`; its stored effort was null, as the
existing vision contract specifies. agy returned no serving-model identity,
so these are requested selectors, not independently verified model IDs.
The existing vision server had the same SHA256 as the candidate server.
`doctor` reported it absent because its registered path pointed to installed
3.0.0 rather than the candidate path; the existing exact tool permission
allowed the real vision call. No setup or configuration write was needed.

`setup` was not run. These probes do not cover every flag, mode, native
wrapper or vision workload. One synthetic image is not a model benchmark.
The retained reports are `live140/report.json`, `cancel-retry-report.json`
and `vision-final-report.json` in the 2026-10-16 upstream audit artifacts.

### agy 1.3.1 probes

The 1.3.1 probes ran from plugin 2.1.0 code, in scratch repositories and
scratch directories. The transcript table above lists the raw files. A hash of
the real `~/.gemini` tree before and after the whole set showed no change in
`config/`, `settings.json`, `mcp_config*`, or `plugins/`. Only agy's own
runtime data changed (`gemini-hash-diff.txt`).

**Plugin install in an isolated profile.** The profile had fresh `HOME`,
`USERPROFILE`, `APPDATA`, and `LOCALAPPDATA` values. In it, `agy plugin
install` of the packed copy, `plugin list`, `plugin validate`, and `plugin
uninstall` all exited 0 (`probe-F1-plugin-list-before.txt` to
`probe-F12-plugin-list-after-uninstall.txt`). A digest of the real `config/`
tree was the same before and after. The install skipped `mcpServers`, because
the packed copy has no server entry and `setup` registers the vision server.
An isolated `agy --print` ran without a new sign-in
(`probe-F8-isolated-agy-print-oauth.txt`), so the sign-in is not tied to the
profile directories.

**Reinstall and uninstall while the vision server runs.** The agy 1.3.1
changelog says that a plugin install on Windows stops and restarts a running
MCP server. In the probe, an isolated agy session started `vision-server.mjs`.
`agy plugin install` over the installed copy exited 0 in 0.7 seconds. `agy
plugin uninstall` then exited 0 and removed the plugin directory while the
server still ran. The server process id was the same before the reinstall,
after it, and after the uninstall (`probe-F9-reinstall-while-server-runs.txt`,
`probe-F10-reinstall-while-server-runs-pid-sampling.txt`,
`probe-F11-uninstall-while-server-runs.txt`). The restart that the changelog
describes was not observed. The probe did not run the install from inside the
same session, so it does not rule the restart out.

**Project rules and context files.** Rules in a parent directory can change an
answer. A rule file in `.agents/rules/` loads only when it carries the line
`trigger: always_on` in its frontmatter (this is from agy's built-in rules
documentation, not from a probe). The first probes used rule files without
that line, and no rule showed in the answers (`probe-G1-nested-agents-rules.txt`
to `probe-G1c-nested-rules-sayword.txt`). With the line, a rule in a parent
`.agents/rules/` directory and a parent `AGENTS.md` reached a run whose
working directory was a child directory. The prompt `Reply with exactly CTX`
then returned `CTX` plus the rule words, and a prompt to list the rules in
context listed both parent rules (`probe-G1d-nested-rules-frontmatter-hello.txt`,
`probe-G1e-nested-rules-frontmatter-ctx.txt`,
`probe-G1f-nested-rules-introspect.txt`). A run from the parent directory
loaded the same two (`probe-G1g-outer-cwd-hello.txt`). A rule in the child's
own `.agents/rules/` directory did not load, and the cause is not known. The
plugin does not read, write, or filter these files. A run of `rescue`, `task`,
or `review` can answer differently in a tree that has them.

**Conversation pruning.** After 27 new conversations, agy 1.3.1 had removed
the files of the 27 oldest ones, and the count of conversation databases was
501 before and after (`gemini-hash-diff.txt`). This looks like a cap near 500
conversations. The cap is not proven. Observed effect: an old `--conversation
<id>` can fail to resume, and the plugin is not at fault.

**Failed `vision` job.** The first 1.3.1 smoke run produced a failed job whose
503 reason did not reach `status --json` or `result --json` in plugin 2.1.0
(`probe-C1-status-8e37.txt`, `probe-C2-result-8e37.txt`). Version 3.0.0 reports
it; see [Failure reason](#failure-reason).

### Effort levels on agy 1.3.1

`agy --help` on 1.3.1 lists `xhigh` as an `--effort` value, and the error for a
bad value reads `invalid --effort "bogus" (valid: low, medium, high, xhigh,
max)` (`probe-D5-effort-bogus.txt`). Every model refused `xhigh` and `max`.
The error names the levels the model has:

- No `--model` (agy then used `gemini-3.8-flash`): `gemini-3.8-flash has no
  "xhigh" effort (available: low, medium, high)` (`probe-D1-xhigh-default-model.txt`).
- `--model gemini-3.8-flash` (`probe-D2-xhigh-gemini-base.txt`) and `--model
  claude-opus-5-5` (`probe-D3-xhigh-claude-base.txt`) gave the same kind of
  error.
- `--model gemini-3.8-flash-high --effort xhigh` gave a different error: `--model
  gemini-3.8-flash-high conflicts with --effort=xhigh`
  (`probe-D4-xhigh-conflict-high-variant.txt`). A variant id carries its own
  level, so this is a conflict and not proof about support.
- A run over seven base model ids with `xhigh` and `max` gave an error for
  each (`probe-D6-effort-matrix-extra.txt`). `gemini-3.1-pro` has only `low`
  and `high`. `gpt-oss-120b` has only `medium`.

At that time the plugin refused `--effort xhigh` before starting agy
(`probe-effort-xhigh.txt`). Version 3.3.0 accepts it because agy 1.6.1
lists models with this level.

## Public command surface

The public verbs are exactly:

`setup`, `review`, `rescue`, `task`, `media`, `vision`, `status`, `result`, `cancel`,
and `doctor`.

Their positional arguments, flags, defaults, conflicts, and foreground versus
background behavior are defined in [COMMANDS.md](./COMMANDS.md). Verb names,
documented flag names, documented positional meanings, and documented defaults
are stable through 3.x subject to the deprecation and emergency rules below.

The standalone dispatcher's `help`, `-h`/`--help`, and `-v`/`--version` entry
points are also public. They are dispatcher conveniences, not eleventh and
twelfth runtime verbs. Per-command help interception is guaranteed only through the
standalone dispatcher. `update` (from 1.1.0) is a third convenience in the
same carve-out: it is reachable only through the standalone dispatcher
(`antigravity-plugin update`, `npx @southcarpet/antigravity-plugin update`,
`node bin/antigravity.mjs update`), no host wrapper exposes it, it changes an
installed copy only with `--apply`, and its `--json` output uses the envelope
shape but is a convenience whose fields and `command` value are unstable in
3.x. `status` may print one advisory line on stderr when a cached `update`
check knows a newer version; `status` itself never calls the network.

The following are not promised command surface:

- unknown flags (they return exit 1 with one stderr line; the exact prose is not promised);
- extra positional arguments on commands that do not document them;
- direct imports from `scripts/`, including function signatures and exports;
- internal worker entry points such as `scripts/commands/_worker.mjs`;
- exact help, Markdown, diagnostic, progress, or error prose.

## Exit status

There is no single semantic meaning for every nonzero value. The implementation
has command-specific meanings, and this contract preserves that reality.

| Exit status | Current contract |
|---|---|
| `0` | The command itself succeeded. For a background launch, this means the job was queued, not that agy completed it; with `--request-id`, it can also mean that an existing job was found for the same request. `status --wait` also returns 0 after its timeout and when the observed job ended failed or cancelled, because status retrieval itself succeeded (unless `--exit-status` is given; see the `3` row). |
| `1` | General validation, authentication, execution, state, configuration, import, or persistence failure. `result` uses 1 for a failed, active, missing, or unreadable job. `cancel` uses 1 when it cannot establish and persist cancellation. `status --exit-status` uses 1 for a `failed` waited job. |
| `2` | A cancelled agy outcome from `review`, `rescue`, `task`, `vision`, or `media`, and a cancelled stored job from `result`. The standalone dispatcher also uses 2 for an unknown command/help target or invalid command module, and `setup` uses 2 when its agy probe cannot find or run agy. `status --exit-status` uses 2 for a `cancelled` waited job. It is therefore not a global “cancelled” code. |
| `3` | `status <id> --wait --exit-status` only (added 2026-09): the wait's own deadline passed while the job was still `queued`/`running`. No other command uses this value. |
| `127` | Standalone-dispatcher preflight only: `AGY_BIN` was explicitly set to a path that does not exist for a verb that needs agy, except `setup --remove-vision` and `--preview` on review, task, rescue and vision. Media has no dispatcher agy preflight. Tokens after `--` are positional arguments and do not count as flags. |
| other nonzero | `setup` passes through the exit status of its interactive agy OAuth probe. No meaning beyond “setup failed” is promised for that upstream value. |

For a failed foreground run, agy's own nonzero exit status is stored on the
job as `exitCode`, never propagated; the verb exits 1. agy uses 1, or 3 for
agent or model API failures since 1.2.6 per its changelog
(`agy-changelog-1.2.7.txt`); the latter is not yet measured live
(`raw-api-failure-bogus-key.txt`).

Argument parsing failures, such as a missing value for a documented value
flag or a documented conflicting pair, return 1. Exceptions caught by the
standalone dispatcher return 1.

No stronger exit-code taxonomy is implied. In particular, callers must not
interpret every 2 as cancellation. See [COMMANDS.md](./COMMANDS.md) for the
per-verb details.

The opt-in exception (added 2026-09): passing `--exit-status` alongside a
job reference and `--wait` on `status` (`status <id> --wait --exit-status`)
makes the exit code report that job's own outcome instead of the plain
retrieval-succeeded `0` above: `0` completed, `1` failed, `2` cancelled, or
`3` when the wait's own deadline passes first with the job still
`queued`/`running` (with one added stderr line naming the id and its live
status). `--exit-status` requires both the job reference and `--wait`;
missing either is refused before any job lookup, stderr only, exit 1.
Markdown and `--json` output are unchanged by this flag in every case; only
the exit code, and, on the timeout outcome, that one stderr line, differ
from a call without it. See
[`docs/COMMANDS.md`](./COMMANDS.md#status) for the full table.

CLI exit waits for pending stdout and stderr writes, then terminates with the command's exit code so live child handles or timers cannot keep it open. The wait has no time limit. On every platform, when the output is larger than the pipe buffer, a reader that keeps the pipe open and never reads keeps the call open. When the reader closes the pipe, the call ends with the command's exit code.

## Output contract

### Standard output and standard error

Final user-facing results go to stdout. Without `--json`, the output is text
or Markdown. Setup progress and the interactive agy probe also use stdout;
the probe inherits the terminal streams.

Diagnostics, validation errors, authentication guidance, upstream stderr,
and readable live model progress from foreground `review`, `rescue`, `task`,
and `vision` runs go to stderr. `--json` does not silence stderr. Consumers
that parse stdout should capture the streams separately.

The exact wording and Markdown layout are not stable. The stdout/stderr split
described above, the machine-readable usage line, and the vision sentinel are
stable.

### `--json`

`--json` is public on every verb. Setup stays foreground; sign-in output goes to stderr in JSON mode. It is a contract for a stable
outer envelope, not a promise that model answers are structured. When a command
reaches a normal output path with `--json`, its entire stdout stream is exactly
one pretty-printed JSON object followed by a newline. The object has these
fields in envelope version 1:

| Field | 3.x contract |
|---|---|
| `schemaVersion` | The integer `1`. An incompatible envelope change requires a new value. |
| `command` | One of `review`, `rescue`, `task`, `media`, `vision`, `status`, `result`, `cancel`, `doctor`, or `setup`, matching the invoked verb. |
| `status` | A string describing the represented outcome or state. Foreground delegated success is `completed`; a successful background dispatch is `queued`; a deduplicated `--request-id` dispatch reports the current status of the existing job; an empty review is `no_changes`; `review --preview` is `preview`, `jobId: null`, `answer: null`; `review --models` is `paired`, `jobId: null`, `answer: null`, representing TWO jobs under `details.jobs` instead of one (see [Review with two models](#review-with-two-models-320)). `status` and `result` expose the represented job's stored status when they address one job. A status list uses `ok`. Cancellation paths that emit output use `cancelled`, `cancel_failed`, or `state_busy`. `doctor` uses `"ok"`, `"warnings"`, or `"problems"`, always with `jobId: null` and `answer: null` (see [`doctor`](#additive-surface-added-after-100)). |
| `jobId` | The tracked job id as a string when the output represents one job, otherwise `null`. Successful background dispatch always supplies it. Foreground `review`, `rescue`, `task`, and `vision` also supply their tracked job id. |
| `answer` | Opaque human-facing/model-generated text as a string when the command returns an answer, otherwise `null`. Its prose, Markdown, field-like conventions, and all other internal structure are explicitly unstable. Consumers may display or store it but must not parse it as a review/result schema. For structured review findings, use `review --findings-json` and read `details.findings` (see [Structured output flag](#structured-output-flag)). |
| `details` | An object containing command-specific metadata. Its field set and nested shapes are explicitly unstable in 3.x; consumers must tolerate additions, removals, and changes within it. |

Consumers must tolerate additive top-level fields. `vision` additionally
promises top-level `model` (string) and `imagePaths` (an array of absolute path
strings), because these are resolved invocation inputs rather than model
output. No other command-specific top-level field is promised.

When `--wait` is combined with a background dispatch, `review`, `rescue`, and
`task` deliberately retain the dispatch envelope with `status: "queued"` and
its `jobId`, then report the final outcome by exit status. In particular,
background-default `task --wait --json` never appends completed model text to
stdout; callers fetch that text with `result <jobId> --json`. Likewise,
`review --json` with no reviewable content (empty tracked diff and no
untracked snippets) emits an envelope with `status: "no_changes"`,
`jobId: null`, and `answer: null`. These make both previously exceptional
stdout streams valid single JSON documents.

The opt-in exception (added 2026-09): passing `--show-result`
alongside `--wait` on a background dispatch (`review --background`, `rescue
--background`, or background-default `task`) drops the dispatch envelope
entirely: dispatch-time stdout stays empty, and the queued notice moves to
stderr as `Background <verb> started: <jobId>`, in text mode and under
`--json` alike. It then reports the awaited job's own outcome instead: a
`completed` job's stored answer and `result <jobId> --json`'s own `details`
shape; a `failed` or `cancelled` job as the matching error envelope
(`job_failed`/`job_cancelled`); or, if the wait's own deadline passes first,
`wait_timeout` with the job's still-live `status` (`"queued"` or
`"running"`) and no completion ever reported for that call. `--show-result`
requires `--wait` (and, on `review`/`rescue`, `--background` too; `task`'s
`--foreground` has no `--wait` semantics and fails the same check). See
[`docs/COMMANDS.md`](./COMMANDS.md#--show-result-all-three-verbs) for the
full per-outcome contract.

A parser error (an unknown flag, a missing value, a conflicting pair) happens
before `--json` is even known, so it is unchanged: stderr only, no stdout
body, whatever flags follow it.

Once `--json` is accepted, an expected failure on a known path (a validation
error, a missing `agy` binary, a run that did not complete, a job reference
or a stored job record that cannot be resolved) also emits exactly one
version-1 envelope: `answer` is `null`, and `details.error` carries `{ code,
phase, message }`. `message` is a plugin-authored one-line reason or an
upstream reason processed by the filter in the "Failure reason" section.
The human-readable line stays on stderr, unchanged, on these paths.
Therefore the precise stream promise is: if `--json` writes any stdout, that
stdout is exactly one version-1 envelope and contains no text before or after
it, on success or on failure. A script that used to treat any stdout as
success must now read `status` (and, on a failure, `details.error.code`).

`status` values a `details.error` envelope can carry:

- `failed`: the run did not complete, including a headless auto-denial that
  starved the answer
- `cancelled`: the run was cancelled
- `auth_required`: Antigravity needs the OAuth flow repeated. After 3.0.0
  the plugin sets it only from the raw sign-in lines agy prints before its
  first stream-json event, never from model text, and prints every Google
  OAuth URL as `[oauth-url-removed]`; `oauthUrl` in `status --json` is
  always `null`
- `timeout`: the run did not finish before its execution budget
- `no_agy`: the `agy` binary could not be found or spawned
- `invalid_input`: the caller's own input failed validation
- `state_error`: a job reference or a stored job record could not be
  resolved
- `queued`/`running`: `--show-result`'s own wait timed out while the job was
  still live; the job's own current status, not a new status word

`details.error.code` values:

- `agy_not_found` (`no_agy`, phase `probe`)
- `worker_start_failed` (`failed`, phase `run`; a background worker never started)
- `spawn_failed`, `agy_denied`, `run_failed` (`failed`, phase `run`; a
  foreground run that spawned but did not complete: a process that never
  started, a headless auto-denial that starved the answer, or anything else)
- `cancelled`, `auth_required`, `timeout` (matching `status`, phase `run`)
- `invalid_scope`, `unknown_base_ref`, `review_collection_failed`
  (`invalid_input`, phase `collect`; `review` only)
- `input_incomplete` (`invalid_input`, phase `collect`; `review` only,
  `--require-complete` refusing an input with a skipped file or a truncated
  diff; `details.skipped` and `details.truncated` carry the same lists
  `--preview` would have shown)
- `missing_task_text` (`invalid_input`, phase `validate`; `task`/`rescue`)
- `request_id_conflict` (`invalid_input`, phase `validate`; `task`/`rescue`
  background dispatch whose `--request-id` another request already uses;
  `details.existingJobId` names that job, `jobId` is `null`; added 2026-09)
- `prompt_file_too_large`, `prompt_file_unreadable`, `prompt_file_empty`
  (`invalid_input`, phase `validate`; `task`'s `--prompt-file`/stdin source
  is over the byte cap, could not be found or read, or is empty/
  whitespace-only; added 2026-09). Combining `--prompt-file` with a
  positional prompt, and `--prompt-file -` outside the standalone CLI, are
  argument errors instead: stderr only, exit 1, no envelope.
- `invalid_focus` (`invalid_input`, phase `validate`; `review` only, for an
  empty/whitespace-only or over-500-character `--focus`)
- `missing_image_path`, `image_not_found`, `unsupported_image_extension`,
  `image_too_large` (`invalid_input`, phase `validate`; `vision` only)
- `job_not_found`, `job_not_ready`, `invalid_job_record`, `state_locked`
  (`state_error`, phase `state`; `status`/`result`/`cancel`)
- `job_failed` (`result <id>` on a stored failed job: `status` stays
  `"failed"` and the answer stays whatever was stored; this code names why;
  `--show-result` reuses the same code for its own awaited job ending
  `failed`, phase `run`)
- `job_cancelled` (`--show-result`'s own awaited job ending `cancelled`,
  phase `run`; added 2026-09)
- `wait_timeout` (`--show-result`'s own wait timing out while the job is
  still `queued`/`running`, phase `wait`; added 2026-09)

Quota exhaustion is not yet classified into its own `status`/`error.code`
pair. A run that fails on a provider quota limit still reports as the
generic `failed` path above.

### Failure reason

When agy ends a run with `result.status: ERROR` and a one-line
`result.error` (agy 1.3.1 sent `API error (attempt 1): UNAVAILABLE (code
503): No capacity available for model gemini-3.6-flash-high on the server`
with no `error:` line on stderr), the plugin keeps that line as the run's
failure reason. It reaches three places:

- `errorMessage` on the runtime result and on the stored job record.
- `details.error.message` of a foreground `run_failed` envelope. The stderr
  line stays `failed (failed).` after its usual prefix, and the full
  upstream text still follows it on stderr.
- `healthMessage` on the stored job record, which `result <id> --json` reads
  as `details.error.message` of a `job_failed` envelope.

The filter first removes ANSI CSI and OSC sequences. It replaces each
other ESC and next-character pair with `=`, which the token rules reject.
It then applies Unicode NFKC normalization. It replaces format characters
(Cf) and default-ignorable code points, such as zero-width characters,
soft hyphens, BOM and bidi controls, with a private U+E000 marker.
For each token with this marker, the filter removes all such markers.
If the joined token is a keyword, or the text before its first `:` is a
keyword, the keyword rule applies. This check ignores letter case and
removes the surrounding punctuation listed below. Otherwise, the filter
replaces the whole token. Thus, `Bearer` joined to `shortSecret` by a
zero-width character becomes `[redacted]`, while `Be` joined to `arer`
becomes the keyword `Bearer`. A U+E000 character in the source gets the
same treatment. No private marker reaches the output.
Control characters (Cc) and separators
(Zs, Zl and Zp) become spaces. It combines repeated spaces and removes
spaces at the start and end. It then checks each space-separated token.

The filter keeps a token only if it has at most 32 characters, contains
only ASCII letters, digits or `. , : ; ! ( ) [ ] ' " _ - /`, and does not
contain `//`. Each complete run of ASCII letters and digits has these
limits: a run with both a letter and a digit has fewer than 12 characters;
a digits-only run has at most 12; a letters-only run has at most 20.
The filter also replaces a token with an ASCII letter directly before `:`
and an ASCII letter or digit directly after it. Thus, `src/index.mjs:12`
is replaced, but `503):` and `1):` pass this rule. It replaces every other
token that fails the shape rules. A replaced token that contains `://` becomes
`[redacted-url]`. Other replaced tokens become `[redacted]`.

The keyword rule takes precedence over the shape check. The filter ignores
letter case and removes surrounding `" ' ( ) [ ] , ; :` to identify these
keywords: `bearer`, `basic`, `digest`, `negotiate`, `token`, `authorization`,
`proxy-authorization`, `cookie`, `set-cookie`, `password`, `passwd`, `pwd`,
`secret`, `apikey`, `api-key`, `api_key`, `x-api-key`, `key`, `credential`,
`credentials`, `session`, `sid`, `jwt`, `auth`, `access_token`,
`refresh_token`, `id_token`, `client_secret` and `code`. It keeps the
keyword token and replaces the next two tokens, or all remaining tokens
if fewer than two remain. A keyword in those replaced tokens does not
start another pair of replacements.
If a keyword has a value attached with `:`, such as `Authorization:Basic`
or `password:hunter2`, the filter replaces that token and the next token.
It identifies this keyword from the text before the first `:`, without
regard to letter case. A final `:` with no attached value uses the usual
keyword rule.
The filter keeps numeric status diagnostics such as `(code 503):`.
This exception applies only to `(code` followed by 1 to 20 digits and `):`.
The digit run must also pass the shape rules. The word after
`(code <digits>):` is an ordinary token.

Adjacent replacement markers of the same type become one marker. The
reason is one line of at most 300 characters, cut at the last complete
token that fits. The source is agy's own error text. These rules filter
token shapes. A secret split by a line break or a space-class character
into pieces that each fit the grammar can remain. A short secret after a
word that is not in the keyword list can remain. A secret that fits the
allowed shape can remain. After the cut, if the result is empty or has no
run of at least three ASCII letters outside the markers, the filter
returns `null`. The plugin then keeps its generic text
(`failed (failed).` for a foreground run, `job <id> failed.` for `result`).
A reason from the `error:` or `AGY_ERROR:` stderr marker follows the same
rules. Precedence is unchanged: a plugin-authored timeout, output-limit or
cancellation reason wins over any agy reason, then the stderr marker, then
`result.error`. Status words, error codes, `answer`, and exit codes do not
change. A `timeout` or `cancelled` envelope keeps its own message. When agy
gives no reason of its own, a failed job's stored `errorMessage` is its
stderr put through the same rules, or empty when nothing readable is left.
These outputs use the filtered stored reason:
the `--show-result` envelope and its text-mode line (`review`, `rescue`,
`task`), the `## Error` section of `status <id>`, and the `result <id>`
fallback text. The stored `result.stderr` contains the unredacted upstream
text and is outside the filter's scope.

### Usage trailer

On a successful `review`, `rescue`, `task`, `vision`, or `media` (foreground, or an
awaited `--wait` background run), and when `result` reads a stored result
with measured usage, the command writes this exact newline-terminated
trailer to stderr. Before 2026-09 only `vision` and `result` did this;
`review`, `rescue`, and `task` now do the same whenever agy reported
measured usage for that run.

```text
usage: total=<N> in=<N> out=<N>
```

`N` is the value reported by agy. `total` must be numeric for the line to be
emitted; a missing input or output count is rendered as `?`. The plugin does
not estimate missing usage and does not emit the line when measured total usage
is absent. The trailer remains on stderr in JSON mode.

### Vision-unavailable sentinel

The vision prompt requires agy to emit exactly this single line when the MCP
tool cannot deliver actual image content:

```text
VISION-UNAVAILABLE: <reason>
```

The plugin passes the line through verbatim on stdout (or inside the current
JSON vision field) and returns 0 when agy otherwise reported success. The
prefix and one-line form are stable machine-readable signals. The reason text
is not stable, and the sentinel is not a distinct exit status.

### Headless read access

`agy --print` cannot prompt for a tool permission. Since agy 1.1.20 a tool
it cannot prompt for is auto-denied and the run still reports success. The
plugin treats a SUCCESS result with an empty or whitespace-only answer as
`failed` (exit 1 on the foreground path) when any of these hold: the stderr
denial sentinel, agy's JSON `denied_actions` list, agy's print-timeout
marker, or none of those (an unexplained empty answer). A SUCCESS result
with a non-empty answer stays `completed` (exit 0 on the foreground path).
A denial in that case is a warning on stderr and in `details.warnings`. The
structured fields below name the denied action and target. They do not
replace this rule.

Since agy 1.1.27, a denied run's JSON result also carries a structured
`denied_actions` list (`[{ "action": "read_url", "display_name":
"ReadUrlContent" }]`, measured on 1.1.27), in addition to the stderr
sentinel agy has always printed. The plugin parses that list (skipping a
malformed member, deduplicating exact repeats, capping at 32 members and 200
characters per string, stripping control characters), merges it with the
stderr sentinel (the JSON list wins when present; the sentinel supplies one
entry only when an older agy has no `denied_actions` field at all), and
surfaces the merged `deniedActions` list, each with a computed remedy, on
every output path:

- `--json`: `details.deniedActions` (an array of `{ action, displayName,
  target, remedy }`) on a completed foreground envelope and on `result <id>
  --json`; `details.job.deniedActions` on `status <id> --json`; a per-job
  `deniedActionsCount` on every job entry in `status --json`'s job lists.
- Markdown: one line per denied action with its remedy, in the single-job
  `status <id>` view, in the foreground failure/warning text, and appended
  to `result` when the stored result carries denials; the `status` job
  tables gain a trailing `Denied` column (a count, or `-`).

**Target (added in 2.0.0).** agy's `result.denied_actions` names only
the action; what was actually refused arrives separately, in a `step_update`
event whose `tool_info.error.message` begins `permission check failed for
<action> "<target>":` (measured on agy 1.2.1). The plugin extracts that
target and joins it onto the matching `denied_actions` member **by the
action name parsed out of that message, never by the step's `tool_name`**
(agy's own tool name and action differ: `read_url_content` vs `read_url`,
`run_command` vs `command`). `target` is `null` on a member no `step_update`
matched, and on every member sourced from the stderr sentinel alone (older
agy). The target is model-chosen tool-parameter text, so every output path
above (`--json`'s `target` field, the markdown line, and the stderr hint)
shows it sanitized and capped the same way `action`/`displayName` are, and
never assembles it into a `permissions.allow` line or a wildcard — a rule a
user would add is described in prose, never handed over ready to paste.

The remedy is table-driven by action, not derived from the action's name:
a read-type action (`read_file` and similar) names `--add-dir <dir>`; an
edit-type action (`write_to_file` and similar) names `--mode accept-edits`;
everything else (`read_url`, command execution, MCP tools) states plainly
that headless mode cannot grant that action and the host must run the step
itself. `vision` always gets its own fixed hint (`view_image`, never
`--add-dir`) regardless of which action was denied. No remedy ever suggests
`--dangerously-skip-permissions` or implies a retry. A job record from
before this field existed has no `deniedActions` at all — absent, not an
empty array — and stays a valid, readable record.

**The plugin no longer relays agy's own bypass advice.**
agy's headless-denial sentinel ends with "Alternatively, re-run with
`--dangerously-skip-permissions` to auto-approve all tools." Printing that
sentence on the plugin's own stderr would repeat advice `SECURITY.md`
disclaims, so the console echo of a failed run's stderr drops just that
sentence. The stored result and `result --json` still keep the complete
upstream line unmodified.

The way to give a headless `rescue` or `task` run read access to files is
`--add-dir <dir>` on the invocation. It is not an allow rule in
`~/.gemini/antigravity-cli/settings.json`: on agy 1.1.24 twelve
`read_file(<path>)` rule forms (absolute with and without drive, relative,
trailing slash, `*`, `**`, `/C:/...`, `/c/...`) were all denied headless even
though the rule was confirmed loaded; only `read_file(*)` matched, and a
wildcard is not something this plugin writes. With no rule at all
(probed 2026-09-02):

| Probe | Invocation | Result |
|---|---|---|
| P3 | `--add-dir <project root>`, read inside | granted |
| P2 | `--add-dir <evidence dir>`, read inside | granted |
| B2 | `--add-dir <evidence dir>`, read `STATE.md` outside it | denied |
| B3 | `--add-dir <evidence dir>`, write inside it | denied, no file created |

So the grant is bounded to the named directory, read-only, and lasts for
that run only; nothing is persisted in the user's settings. `setup` has no
flag for this on purpose: a persistent rule is either too narrow to work or a
wildcard. `--add-dir` is forwarded verbatim and in order on `rescue` and
`task`, foreground and background. `vision` does not take it; its images
travel through the MCP tool with a per-run allowlist. Measured on agy 1.3.1
(`probe-A5-task-add-dir.txt`, `probe-A5b-task-no-add-dir-control.txt`,
`probe-A5c-read-outside-drive-no-add-dir.txt`,
`probe-A5d-read-outside-drive-with-add-dir.txt`): a file under the OS temp
tree could be read without `--add-dir`, and a file on another drive was denied
without it and read with it. A test of `--add-dir` must use a path outside the
OS temp tree to prove anything.

## Print timeout and fatal-error reporting

agy >= 1.1.28 changed two headless behaviours. The fatal-error path was
measured on the installed agy 1.2.1 through the plugin's own stream-json
transport. The print-timeout behaviour was measured directly
against agy 1.2.1 in `t0d-stream-json-print-timeout.txt`, not end to end
through the plugin. The end-to-end path needs a run longer than the plugin
budget, so it was measured raw with a short `--print-timeout` instead.
Before 1.2.6, agy's default was `5m0s` and a literal `0` meant an immediate
timeout. Since 1.2.6 the default is unlimited; agy 1.2.7 help lists `0s`,
where `0` waits until the turn completes (`agy-help-1.2.7.txt`). The plugin
still forwards the job budget plus 60 seconds (`1860s` for the 30-minute
default), or `24h` for a `0` budget.
The plugin still enforces its own budget (`ANTIGRAVITY_AGY_TIMEOUT_MS`, the
`timeoutMs` deadline with 60 seconds of headroom); the forwarded
`--print-timeout` is the agy-side backstop. On 1.2.7, `--print-timeout 0` answered `ZERO` and exited 0
(`raw-print-timeout-zero.txt`); `--print-timeout 4s` printed
`[agy] print timeout after 4s with turn in progress; returning partial output`,
exited 0, and returned an empty response (`raw-print-timeout-short.txt`).
The two behaviours are:

- **Print-timeout truncation.** When agy's own `--print-timeout` deadline
  expires while a turn is still in progress, the run exits 0 and writes
  exactly one stderr line: `[agy] print timeout after <duration> with turn
  in progress; returning partial output`. Before 1.1.28 this path failed
  outright; now a truncated answer is indistinguishable from a complete one
  for a caller that reads only the exit code and the response. The plugin
  detects this marker (matching only the stable parts — `[agy] print
  timeout` and `returning partial output` on the same line, not the full
  sentence, since agy may reword the middle) and reports it as
  `agyPrintTimeout: { limit: '<duration>' | null }`:
  - `--json`: `details.agyPrintTimeout` on a completed foreground envelope
    of `review`, `rescue`, `task`, `vision` and on `result <id> --json`;
    `details.job.agyPrintTimeout` on `status <id> --json`; the same field on
    every job entry in `status --json`'s job lists. This is a distinct key
    from `details.truncated` (the pre-existing `--head`/`--tail` display
    cut, a boolean, section "`result`" in `docs/COMMANDS.md`) — the two
    never collide.
  - Markdown: one "Note:" line in the single-job `status <id>` view and in
    `result` naming the expired print timeout; the `status` job tables gain
    a trailing `Partial` column (`partial`, or `-`).
  - stderr: one warning line on the foreground path, next to the existing
    warning and denied-action lines.
  - The plugin's own execution budget still fires before agy's own ceiling
    in the normal case (`--print-timeout` is forwarded as the budget plus 60
    seconds of headroom), so this path is rare but reachable when the
    plugin's own termination unwind overruns that headroom, or on a
    `timeoutMs: 0` ("no deadline") job.
  - The fail-vs-complete decision is unchanged when the run answered: a
    non-empty response with the marker present stays `completed` — a
    partial answer is still an answer. An **empty** response with the
    marker present is reclassified `failed`, the same treatment a headless
    denial that starved the answer already gets (see above); stderr gains
    an `agent-runtime:` line naming the expired timeout.
- **Fatal-error marker.** A fatal headless failure (for example an invalid
  `--model` value) now writes a stable `error: <reason>` line on stderr,
  measured verbatim: `error: invalid model selection (--model
  "no-such-model-xyz" --effort ""): model no-such-model-xyz is not
  recognized as a known model or custom model in settings`. When the run
  failed and stderr carries such a line, that line (trimmed, sanitized, and
  bounded) becomes the job's `errorMessage` instead of the raw stderr dump.
  A run that succeeded never gets an `errorMessage` from this path, and a
  plugin-authored termination reason (timeout, output-limit, cancellation)
  always wins over agy's own marker when both are present.
  Since agy 1.2.6, per its changelog, a turn that ends on an agent or model
  API failure prints one `AGY_ERROR: {...}` line on stderr and agy exits 3
  instead of 1 (`agy-changelog-1.2.7.txt`). This shape and exit 3 are not yet
  measured live: `raw-api-failure-bogus-key.txt` did not provoke the failure.
  Since agy 1.2.10, a headless run that streamed part of a response and then
  ended on a model or agent error also exits 3 with the `AGY_ERROR` line,
  while multi-turn `stream-json` sessions warn and continue; this was not
  measured live (`agy-changelog-1.2.11.txt`).
  The plugin takes that line, sanitized and capped at 300 characters, as
  `errorMessage` when no `error:` line is present. When both are present,
  `error:` wins. A plugin-authored termination reason still takes priority.
  agy's exit status is stored on the job as `exitCode`; the verb still exits
  1 on a failed foreground run.

A job record from before this field existed has no `agyPrintTimeout` at all
— absent, not `null` — and stays a valid, readable record.

## Slash and skill command expansion in print mode

Every print-mode invocation (`review`, `rescue`, `task`, `vision`;
foreground, background, plain, `--continue`, and `--conversation`) forwards
agy's `--disable-slash-commands` flag. Without it, prompt text starting with
`/` — including untrusted diff, review, rescue, or task content this plugin
sends as a plain prompt — is parsed and executed as an agy slash command
instead of reaching the model as text (measured: `/model\n<rest>` sent as a
prompt was executed as the `/model` command and failed with `/model takes no
arguments, got "<rest>"`, exit 2, before this flag was added). This is a
print-mode parsing switch, not an OS sandbox: it stops slash/skill expansion
of the prompt this plugin sends, not what a tool agy itself later chooses to
run mid-conversation. The argv shape (quoted): `... --print-timeout <duration>
--disable-slash-commands --input-format stream-json --output-format
stream-json --print ""`.

## Environment variables

These variables have direct semantics in the shipped code:

| Variable | Contract |
|---|---|
| `AGY_BIN` | Optional exact path to the agy executable. It wins over binary discovery when the file exists. The standalone dispatcher returns 127 when an explicitly configured path is missing, for setup, review, rescue, task and vision, except for `setup --remove-vision` and `--preview` on review, task, rescue and vision. Media has no dispatcher preflight; direct command-module invocation can fall back to normal discovery. |
| `ANTIGRAVITY_AGY_TIMEOUT_MS` | Execution budget for foreground and background jobs, in milliseconds; defaults to 1800000 (30 minutes). A positive decimal safe integer up to 2147483647 overrides it; exactly `0` disables it. Invalid values are ignored with one stderr warning. Background jobs store the budget when queued and receive the full budget when the worker starts agy. |
| `PATH` / `Path` | Searched for `agy`; Windows accepts its conventional `Path` casing when `PATH` is absent. |
| `HOME` / `USERPROFILE` | Used, in that order, for the fallback `<home>/.local/bin/agy` search. Node's platform home directory also determines the `~/.gemini` paths used by vision setup. |
| `CLAUDE_PLUGIN_ROOT` | Supplied by Claude Code and used by the shipped slash-command wrappers to locate `scripts/commands/*.mjs`. When unset or empty, the wrappers resolve the plugin root in Node as `path.join(os.homedir(), '.gemini', 'config', 'plugins', 'antigravity')` — the tree `agy plugin install` copies to. That fallback is not a shell `${VAR:-fallback}` expansion. Since 1.1.1 the wrappers read `<root>/plugin.json` first and exit 1 with one line unless it names this plugin. |
| `CLAUDE_PLUGIN_DATA` | First-priority host state root; state lives below `<value>/state`. |
| `CODEX_PLUGIN_DATA` | Second-priority host state root; state lives below `<value>/state`, subject to the legacy fallback described below. |
| `AGY_PLUGIN_DATA` | Third-priority host state root; state lives below `<value>/state`, subject to the legacy fallback described below. |
| `ANTIGRAVITY_PLUGIN_SESSION_ID` | Associates new jobs with a host session and filters no-argument status/result selection to that session. If absent, jobs are not session-filtered. |
| `ANTIGRAVITY_VISION_ALLOWED_PATHS` | Internal per-process JSON array of absolute image paths. `vision` sets it for the MCP server. After 3.0.0 it holds each image twice: the absolute path as given and its realpath (one entry when they are equal). The server refuses a request whose lexical form is not on the list before any filesystem call. Missing or invalid data grants no image access. Users should not set it globally. |

`CLAUDE_ENV_FILE`, `CODEX_HOME`, `CODEX_SESSION_ID`, `AGY_HOME`, and
`AGY_SESSION_ID` are not used for state-root selection and do not override
the priority above.

`ANTIGRAVITY_SCRIPT_ROOT` redirects the standalone dispatcher to a different
command-module directory. That directory must contain this plugin's manifest
(`plugin.json` with `"name": "antigravity"`); otherwise the dispatcher exits 1
with one line before it imports anything. It exists for tests and is
explicitly not a public 3.x integration point.

All other inherited environment variables are passed to child processes in
the normal Node fashion but have no plugin-specific compatibility promise.

## Job state and configuration locations

Background records can hold the optional worker-only `agyAliveAt` field.
See the additive surface below for its identity meaning and clock limit.

The workspace is the Git repository root when one can be resolved, otherwise
the command's working directory. Each workspace gets a leaf named from a
sanitized directory basename plus a 12-character hash of the resolved
(realpath) path, since this version. A leaf written under the workspace's
logical, pre-resolution spelling by an older version keeps being used until
the resolved-path leaf exists, so an existing install's jobs do not become
invisible when the workspace is reached through a symlink or junction. A
background job's worker process receives the caller's exact workspace
spelling and reuses it, so a job started against a logical (symlinked)
spelling stays under the leaf it was created in rather than splitting across
two leaves. A caller that addresses the same workspace by a different
spelling while only the older leaf exists starts a new leaf there instead of
finding the existing one: use one spelling consistently, or move the leaf.

```text
<state-root>/<workspace-slug>-<path-hash>/
  state.json
  state.json.corrupt-<ISO-timestamp-with-colons-replaced-by-dashes>
  jobs/
    <job-id>.json
    <job-id>.log
```

The `state.json.corrupt-*` sibling is additive and appears only when
`state.json` cannot be read or parsed. The damaged index is renamed there and
kept while the plugin rebuilds `state.json` from valid `jobs/*.json` records;
the persistent state and job locations themselves do not move.

`state.json` can hold a `requestIds` object (additive, 2026-09):
`{ "<request-id>": { "jobId", "fingerprint", "createdAt" } }`. It is
written only after a background job was started with `--request-id` (see
[`--request-id`](./COMMANDS.md#--request-id-task-and-rescue)). A
`state.json` without it reads as an empty map. An entry is removed when the
history limit drops its job. When `state.json` is rebuilt from
`jobs/*.json`, the map is rebuilt from the job files whose stored request
has both `requestId` and `requestFingerprint`.

The state root is selected from the first non-empty variable in this exact
order:

1. `${CLAUDE_PLUGIN_DATA}/state`
2. `${CODEX_PLUGIN_DATA}/state`
3. `${AGY_PLUGIN_DATA}/state`
4. `${os.tmpdir()}/antigravity`

For Codex and agy, if the preferred workspace leaf does not exist but the
legacy `${os.tmpdir()}/antigravity/<workspace-leaf>` does, the implementation
continues using that legacy leaf, when it passes the shared temp directory
check (a leaf that fails it is skipped). This prevents an upgrade from making
existing jobs disappear. New workspaces use the host-owned root. Transient
workspace lock directories live under
`${os.tmpdir()}/antigravity-state-locks`.

If a 3.x release moves or changes persistent state, it must preserve access to
existing jobs, including jobs written by 1.x and 2.x, through automatic
migration or a compatibility read path.
The `requestIds` map follows this rule: an index without it reads as an
empty map, and a rebuilt index recreates it from the job files.
It must not silently orphan existing state. A manual migration may be required
only when automatic migration cannot be made safe, and must be documented in
the release notes before the new location becomes the default.

### Vision configuration

Successful `setup` without `--skip-vision` updates these user-wide files:

- `~/.gemini/config/mcp_config.json`: `mcpServers.vision`, using the exact
  current Node executable and bundled `scripts/mcp/vision-server.mjs` path;
- `~/.gemini/antigravity-cli/settings.json`: the exact allow rule
  `mcp(vision/view_image)`;
- `~/.gemini/antigravity-plugin-vision.json`: an ownership receipt recording
  only entries the plugin added;
- `~/.gemini/antigravity-plugin-vision.lock`: a transient configuration lock.

Existing config files are read-modify-written, unrelated keys are preserved,
a foreign `mcpServers.vision` is not overwritten, and an existing file gets at
most one backup per day at `<file>.bak-YYYYMMDD` before modification.

`setup --remove-vision` does not require agy. It removes the vision MCP entry
when ownership can be established from the receipt or the supported legacy
plugin shape. It removes `mcp(vision/view_image)` only when the receipt says
the plugin added that rule; a recognized receipt-less legacy install instead
removes only its old wildcard rules. It then removes the ownership receipt.
Unrelated MCP servers, settings, permissions, same-day backups, OAuth
credentials, images, and job state are preserved. If the named MCP entry has
changed ownership or the JSON/config shape is unsafe, removal fails without
applying a partial configuration change.

## Additive surface added after 1.0.0

These shipped after 1.0.0 as additive changes (docs/COMMANDS.md has the full
flag/field detail); none changes an existing verb, flag, exit code, or field
meaning:

- `--model <id>` on `task` and `rescue`, forwarded to agy exactly as
  `vision`'s `--model` already was.
- `--effort <low|medium|high|xhigh|agy-default>` on `task` and `rescue`. An explicit value is
  forwarded verbatim. With neither `--effort` nor `--model`, the plugin sends
  `medium`, unchanged since 2.0.0. With `--model` and no `--effort`, it sends
  no `--effort` flag and stores `request.effort: "agy-default"`
  (`scripts/lib/job-helpers.mjs`, `resolveRequestEffort`;
  `tests/passthrough-argv.test.mjs`, `task --foreground --model with no
  --effort sends --model and no --effort flag`, `rescue --model with no
  --effort sends --model and no --effort flag`, and `task (background worker):
  --model with no --effort stores agy-default and reaches argv with no
  --effort flag`).
  agy applies the level carried by a variant id such as
  `gemini-3.1-pro-high`, and rejects a base id that needs one
  (`raw-base-gemini-3.1-pro-no-effort.txt`). `vision` has no `--effort` flag
  and never sends one (`review` gained one in a later additive change; see
  below). agy 1.2.11 says it improved reasoning
  effort levels for models with different support
  (`agy-changelog-1.2.11.txt`). Raw probes establish these rules:
  - A variant id accepts no `--effort` or only its own level
    (`probe-fixed-task-pro.txt`,
    `raw-model-gemini-3.1-pro-high-effort-medium.txt`,
    `raw-variant-gemini-3.6-flash-high-effort-high.txt`).
  - A base id requires a level from its own set
    (`raw-base-gemini-3.1-pro-no-effort.txt`,
    `raw-base-gemini-3.8-flash-effort-medium.txt`).
  - A model without variants rejects `--effort`
    (`raw-model-claude-sonnet-4-6-effort-medium.txt`).
  - `max` is accepted syntax, but no model on this account supports it
    (`agy-help-1.2.11.txt`, `raw-effort-max-default-model.txt`,
    `raw-base-gemini-3.1-pro-effort-max.txt`).
  This validation was measured on agy 1.2.11. The 1.2.7 matrix did not
  exercise `--model` with the plugin's default effort, so the first agy version
  that rejects the pair is not pinned. Under 2.0.1, the default `medium` made
  model-only `task`, `rescue`, and
  background `task` runs fail on agy 1.2.11
  (`probe-task-pro-default-effort.txt`,
  `probe-rescue-pro-default-effort.txt`,
  `probe-task-background-pro-default-effort.txt`,
  `probe-task-claude-default-effort.txt`). Under 2.0.2, model-only foreground
  and background `task` and `rescue` runs pass on 2.0.2 with exit 0
  (`probe-fixed-task-pro.txt`, `probe-fixed-task-claude.txt`,
  `probe-fixed-rescue-pro.txt`, `probe-fixed-task-background-pro.txt`). The
  plugin sends no `--effort` flag and stores `request.effort` as `agy-default`
  (`scripts/lib/job-helpers.mjs`, `resolveRequestEffort`;
  `tests/passthrough-argv.test.mjs`, `task --foreground --model with no
  --effort sends --model and no --effort flag`, `rescue --model with no
  --effort sends --model and no --effort flag`, and `task (background worker):
  --model with no --effort stores agy-default and reaches argv with no
  --effort flag`).
  `medium` runs longer than `low`, so a job with neither `--model` nor
  `--effort` is more likely to reach the agy execution
  budget (docs/COMMANDS.md, "Execution budgets and failure messages"); a
  run that reaches it stores a failed job with no answer. Pass `--effort
  low` explicitly, pass `--effort agy-default`, or raise
  `ANTIGRAVITY_AGY_TIMEOUT_MS`, to avoid this.
- `agy-default` as a fourth accepted `--effort` value on
  `task` and `rescue`: the plugin still sends no `--effort` flag at all, so the
  user's own agy configuration decides, and the run is therefore not
  reproducible across machines. That is the same argv shape releases through
  1.3.0 had when `--effort` was absent. It is an opt-in value, not the
  default. `vision` still has no `--effort` flag (`review` gained one in a
  later additive change; see below). Stored `request.effort` keeps
  `"agy-default"` verbatim on `task`/`rescue`; the background worker's
  revalidation accepts it.
- **agy 1.2.1 vision MCP schema:** `scripts/mcp/vision-server.mjs`'s
  `view_image` tool now declares `additionalProperties: false` on its input
  schema. agy 1.1.27 rejected an undeclared argument outright; agy 1.2.1
  "preserves open object schemas ... instead of rejecting undeclared
  arguments on schemas that allow them", so a schema with no
  `additionalProperties` (open by JSON Schema default) would let an invented
  argument reach the server again. `loadImageResult`'s own handling of the
  `path` argument is unchanged.
- `details.deniedActions` on a completed foreground `--json` envelope of
  `review`, `rescue`, `task`, `vision` and on `result <id> --json`. The field is an
  array of `{ action, displayName, target, remedy }` for headless denials
  reported by agy 1.1.27 `denied_actions` or by the stderr sentinel. The
  field is absent when nothing was denied. Section "Headless read access"
  has the detail. `docs/COMMANDS.md` `status` and `result` sections have the
  field shapes.
- `details.job.deniedActions` on `status <id> --json`. The single-job
  envelope wraps the job snapshot under `details.job`.
- `target` on every `deniedActions` member above: the denied
  tool-parameter value agy named in a `step_update` error message, joined by
  action name, or `null` when unknown. Section "Headless read access" has
  the join rule and the sanitizing/display rules.
- `deniedActionsCount` on every job index entry (`status` job lists and
  `status --json`). The count is `0` when nothing was denied.
  `deniedActions` is stored on the job record and on the stored result.
  Records written by older versions have neither field and still render.
- Stored `request.effort` (string, one of `low|medium|high|xhigh|agy-default`) on
  `task` and `rescue` job records: `medium` when the caller passed neither
  `--effort` nor `--model`; `agy-default` when the caller passed `--model` and
  no `--effort` (since 2.0.2); the explicit value otherwise.
  `task`/`rescue` records written before 2.0.0 have no `request.effort`
  field; `vision` records never do. `review` records carry `request.effort`
  only when the caller gave one, and store the given value verbatim,
  including the `agy-default` sentinel itself (see below). This is the same
  "store what the caller gave" rule `task`/`rescue` already follow for their
  own explicit values. The background worker revalidates the stored value and
  fails the job before starting agy on an unknown one.
- `--model <id>`, `--effort <low|medium|high|xhigh|agy-default>`, and
  `--focus <text>` on `review`, forwarded on both the foreground and the
  background path. Unlike `task`/`rescue`,
  `review` has no plugin-side effort default: with neither flag given, no
  `--effort` reaches agy, unchanged from before this addition. An explicit
  value, including `agy-default`, is stored verbatim on `request.effort` and
  reported the same way in `provenance.effort`
  (`scripts/lib/job-helpers.mjs`, `resolveReviewEffort`); only the argv sent
  to agy collapses `agy-default` to no `--effort` flag at all, via the same
  `agyEffortArg` translation `task`/`rescue` already use
  (`tests/passthrough-argv.test.mjs`'s `review --model/--effort reach agy
  argv` block asserts the complete argv, and the stored `request.effort`,
  for every combination). `--focus` is
  trimmed and capped at 500 characters (`MAX_REVIEW_FOCUS_CHARS`,
  `resolveReviewFocus`); an empty, whitespace-only, or over-cap value is an
  `invalid_focus` validation error, exit 1. A given focus adds a "## Reviewer
  focus (caller instruction)" section to the prompt immediately before
  "## Output" (`buildReviewPrompt`, `prompt-templates.mjs`), is stored
  verbatim as `request.focus`, and appends ` focus: <first 40 characters>`
  to the job title. `--focus` is never derived from the collected diff or
  any other repository content.
- `--preview` and `--require-complete` on `review`, plus stored
  `request.inputHash`, `request.inputCounts`, `request.headSha` on every
  `review` job (foreground and background).
  `buildReviewInput` (`scripts/lib/review-input.mjs`) is the single
  selection function every path (`--preview`, foreground, background) calls:
  it returns the included files (`{ path, kind: "diff" | "untracked",
  bytes }`), the skipped files (`{ path, reason }`, the same reasons
  `readUntrackedFiles` already produces), whether the diff was cut by the
  196 KB cap, the file/byte counts, and `sha256:<hex>` of the exact prompt
  string. `--preview` prints all of that under `details` with
  `status: "preview"` (see the `status` field row above) and calls no agy
  probe. `--require-complete` refuses to send an input that skipped a file
  or cut the diff: `status: "invalid_input"`,
  `error.code: "input_incomplete"`, phase `collect`, with
  `details.skipped`/`details.truncated`, before any agy probe. Without
  `--require-complete`, the same condition instead prints one warning line
  on stderr before sending. `request.inputHash`/`request.inputCounts` are
  additive stored fields, never a second copy of the diff or the prompt
  (the background job already stores `request.prompt`). `provenance` itself
  is unchanged; the input hash is read from `request.inputHash`, shown as
  "Input hash: sha256:..." in the "## Provenance" markdown section and at
  `details.job.request.inputHash` (`status <id> --json`) /
  `details.inputHash` (`result <id> --json`). See `docs/COMMANDS.md`
  `review` for the exact flag/envelope shapes. `result <id> --check-current`
  (3.2.0) compares this stored hash with the hash of the input built now; see
  [Currentness check](#currentness-check).
- Job state leaf keyed by the resolved (realpath) workspace path. The
  legacy logical-path leaf is still read while the realpath leaf does not
  exist. The background worker receives the caller's exact workspace
  spelling. Section "Job state and configuration locations" has the rule.
- Every print-mode `agy` invocation now carries `--print-timeout` derived
  from the execution budget and `--disable-slash-commands`. This is
  argv-internal (no new plugin flag). It is listed here because it changes
  what agy receives. Sections "Slash and skill command expansion in print
  mode" and the budget paragraph in `docs/COMMANDS.md` have the detail.
- `--head <n>` / `--tail <n>` on `result`, cutting the stored answer to the
  named number of lines from the start and/or end.
- `answerBytes` / `answerLines` on a finished job's index entry (`status`
  and `status --json`), and the `--json` `details.truncated` field on
  `result` when `--head`/`--tail` cut the answer.
- `agyPrintTimeout`: `{ limit: string | null }` on the job
  record and the stored result when agy's own print-timeout marker (agy >=
  1.1.28) was seen on stderr, else `null`/absent. `details.agyPrintTimeout`
  on a completed foreground `--json` envelope and on `result <id> --json`;
  `details.job.agyPrintTimeout` on `status <id> --json`; the same field on
  every job entry in `status --json`'s job lists. Distinct from the
  pre-existing `details.truncated` boolean on `result` (`--head`/`--tail`).
  Section "Print timeout and fatal-error reporting" has the detail. A run
  that failed with an empty answer and the marker present is reclassified
  `failed`, matching the treatment a starved headless denial already gets;
  a non-empty answer with the marker stays `completed`.
- `errorMessage` on a failed job now prefers agy's own stable `error:`
  fatal-marker line (agy >= 1.1.28) over the raw stderr dump, when one is
  present and no plugin-authored termination reason already explains the
  failure. Section "Print timeout and fatal-error reporting" has the
  detail. This does not add a field; it changes what a pre-existing
  free-text field's value is derived from.
- `AGY_ERROR:` is a second source for a failed job's `errorMessage`,
  sanitized and capped at 300 characters when no `error:` line is present.
  `error:` wins when both are present; a plugin-authored termination reason
  still takes priority. Per the agy 1.2.6 changelog, agent or model API
  failures print this marker and exit 3 (`agy-changelog-1.2.7.txt`), not yet
  measured live (`raw-api-failure-bogus-key.txt`). The job stores agy's exit
  status as `exitCode`; a failed foreground verb still exits 1.
- `agyConversationId`: agy's own conversation id, distinct
  from the pre-existing `conversationId` field (the id the *caller* passed
  in via `--conversation`) — present whenever agy reported one, including on
  a failed or denied run, so a host can resume the conversation even when it
  passed none itself. On the job record and the stored result. `--json`:
  `details.job.agyConversationId` on `status <id> --json` and per job in
  `status --json`'s job lists; `details.agyConversationId` on `result <id>
  --json` (already carried, nested, as `details.result.agyConversationId`
  before this). A denied foreground run of `review`, `rescue`, or `task`
  also prints it on stderr beside the existing denial line, as the exact
  resume command: `antigravity:<verb> — resume with: /antigravity:<verb>
  --conversation <id>`. `vision` has no conversation concept and is
  excluded. `null`/absent on a legacy record or a run agy never reported an
  id for. `docs/COMMANDS.md`'s "Denied runs" and `status`/`result` sections
  have the detail.
- The interactive retry prompt: on a foreground
  `review`/`rescue`/`task` invocation that ends denied, the runtime asks
  once, on the terminal itself, whether to retry the same conversation or
  stop — interactive-only, never triggered by an automated or `--json`
  invocation. It never offers to grant a permission and never writes a
  settings file. `docs/COMMANDS.md`'s "Denied runs" section has the exact
  conditions and the two-choice contract.
- `provenance` (additive, 2026-09): a top-level object on
  every job record and index entry (`{ pluginVersion, agyVersion, model,
  effort, mode, addDirCount, requestedAt }`), set once at job creation. Never
  carries the prompt, workspace path, image paths, `extraArgs` content, or a
  tool list. `--json`: `details.job.provenance` on `status <id>` and per job
  in `status --json`'s job lists (it lives on the index entry); `details.provenance`
  on `result <id> --json`. `status <id>`/`result <id>` markdown each add a
  "## Provenance" section, one line per non-null field. The Recent Jobs table
  (`status`) adds `Model`/`Effort` columns only when at least one listed
  job's provenance names either one. `null`/absent on a job record written
  before this field existed.
- `reportedModel` (additive, 2026-09): the model agy's own
  `result` event named, when that event carries a model field, on the stored
  result. Measured against agy 1.2.11 and 1.2.12, the `result` event never
  carries one, so this is always `null` today; it is never derived from the
  model the caller requested. `--json`: `details.job.result.reportedModel` on
  `status <id>` and `details.reportedModel` on `result <id> --json`.
  `null`/absent on a legacy record.
- **`doctor`** (additive, 2026-09): a ninth, read-only verb
  (`scripts/commands/doctor.mjs`). It never runs OAuth, never calls a
  model, never writes a file, and never opens the network. It reports five
  checks: Node version against `package.json`'s `engines.node`; the agy
  binary, its version, and that version's classification against this
  plugin's measured range (`verified`, `beyond_measured`, `unmeasured`,
  `incompatible`, or `missing`); for each flag this plugin forwards to agy,
  whether `agy --help` lists it (`listed`, never proof the flag still
  works, or `not_listed`); the vision configuration
  (`registered`/`absent`/`unreadable`); and the job-state root (source,
  directory, whether it exists, and whether this workspace is on a legacy
  leaf). Markdown output ends with `doctor: <n> ok, <m> warnings, <k>
  problems`. `--json`: `status: "ok" | "warnings" | "problems"`, `jobId:
  null`, `answer: null`, `details: { node, agy: { path, version,
  classification }, flags: [{ flag, state }], vision, stateRoot: { source,
  dir, exists, legacyLeaf }, measuredRange: { min, newest } }`. Exit 0 for
  `ok`/`warnings`, 1 for `problems` (an incompatible or missing agy, an
  incompatible Node version, or an unreadable job-state root).
  `beyond_measured` is always a warning, never a problem. There is no
  `--live` flag: `setup` is already this plugin's live probe. See
  [`doctor`](./COMMANDS.md#doctor).
- **`agyVersionSeen`** (additive, 2026-09): after a successful
  agy-version probe, `review`, `rescue`, `task`, and `vision` cache
  `{ version, observedAt }` in the workspace's state config
  (`setConfig`/`getConfig`, `scripts/lib/state.mjs`), at most once per 60
  minutes per workspace. Never on `review --preview`, which returns
  before probing agy at all. `doctor` and `status` only read this cache;
  neither writes it or calls agy for it.
- **Version warnings** (additive, 2026-09): when the probed or
  cached agy version classifies as `beyond_measured` or `unmeasured`
  (see `doctor` above), `setup` prints one line right after `using <bin>
  v<version>`: `antigravity:setup — agy <v> is newer than the last
  measured version <newest>; see docs/COMPATIBILITY.md.` (or `... is not
  in the measured matrix; see docs/COMPATIBILITY.md.`). A no-reference
  `status` call prints one stderr line when `agyVersionSeen` is cached and
  classifies the same way: `antigravity:status — agy <v> (seen <date>) is
  newer than the last measured version <newest>.` `status <id>` never
  prints it, and `status` never calls agy to produce it.
- **`--request-id <id>`** (additive, 2026-09): an opt-in idempotency key
  on `task` (background path) and `rescue --background`. See
  [`--request-id`](./COMMANDS.md#--request-id-task-and-rescue). A
  foreground run, or an id outside 1 to 128 characters from
  `[A-Za-z0-9._-]`, is an argument error: stderr only, exit 1.
- `request.requestId` and `request.requestFingerprint` (additive,
  2026-09): on a job record started with `--request-id`, the id and the
  sha256 hex fingerprint of the request. Absent on every other job record.
- `details.deduplicated` (additive, 2026-09): `true` on the envelope that a
  repeated `--request-id` call prints for the existing job. `status` is the
  current status of that job and the exit code is 0. This holds even when
  the existing job's own status is `failed` or `cancelled`: the dedup call
  itself succeeded, so it still exits 0 with no `details.error`; only
  `status <id>` or `result <id>` on that job's id reports the failure or
  cancellation detail. Absent on every other envelope.
- `request_id_conflict` (additive, 2026-09): the error code for a
  `--request-id` that another request already uses; see the error code
  list above.
- `requestIds` in `state.json` (additive, 2026-09): see
  [Job state and configuration locations](#job-state-and-configuration-locations).
- **`--prompt-file <path>`** (additive, 2026-09): reads `task`'s prompt from
  a file (or, as `--prompt-file -`, from stdin, standalone CLI only) instead
  of a positional prompt. See
  [`--prompt-file`](./COMMANDS.md#task) and the `prompt_file_too_large` /
  `prompt_file_unreadable` / `prompt_file_empty` error codes above. `rescue`
  does not gain this flag.
- **`--expect <text>` on `vision`** (additive, 2026-09): repeatable, opt-in.
  After a completed run, each trimmed value is checked against the answer's
  `## Transcription` section. This is a substring check on what agy already
  transcribed, never a truth check of the image itself. See
  [`--expect`](./COMMANDS.md#--expect). `--json` adds `details.expectations`
  (`[{ value, found, reason? }]`, `found` is `true`/`false`/`null`) and
  `details.expectationSummary` (`all_found`/`missing`/`unverifiable`), both
  present only when `--expect` was given. Markdown appends a matching
  `Expectations: <summary>` block after the answer. An empty value or more
  than 32 values is an argument error, stderr only, exit 1. The exit code is
  unchanged in every case; this is documented as a first version.
- **`--findings-json` on `review`** (additive, 2026-09): opt-in structured
  findings. agy gets `--json-schema <absolute path of
  scripts/lib/review-findings.schema.json>` immediately before
  `--print-timeout`, on the foreground and the background path. Without the
  flag the argv is unchanged. See
  [Structured output flag](#structured-output-flag) below and
  [`review`](./COMMANDS.md#review).
- `details.findings`, `details.findingsStatus`, `details.findingsError`
  (additive, 2026-09): on a completed `review --findings-json` run, on
  `--show-result`, and on `result <id> --json` for such a job.
  `findingsStatus` is `valid`, `invalid`, or `missing`. `findings` is the
  parsed object when valid, else `null`. `findingsError` is one line and is
  present only when the status is not `valid`. A status other than `valid`
  also prints one stderr warning line. All three are absent without the
  flag. The exit code does not change.
- **Failure reason** (3.0.0): a `result.error` line from agy now fills
  `errorMessage` when no `error:` marker is present, and the reason is
  redacted and bounded. See [Failure reason](#failure-reason).
- `details.error.message` (3.0.0): a foreground `run_failed` envelope and a
  `result <id> --json` `job_failed` envelope carry the failure reason instead
  of `failed (failed).` or `job <id> failed.` when a safe reason exists.
- `healthMessage` (3.0.0): set on a stored `failed` job when the run has a
  failure reason and no denial. It was absent for a plain `failed` job before.
- **`update --apply` working directory** (3.0.0): when the current directory
  is the agy install root or lies inside it (checked by real path), the
  steps run from the update's temporary directory, and the plugin prints one
  line saying so. If the directory cannot be changed, no step runs and the
  exit code is 1. See [`update`](./COMMANDS.md#update).
- **`vision` default model** (3.0.0, breaking): `gemini-3.8-flash-high`. It
  was `gemini-3.6-flash-high`. `--model gemini-3.6-flash-high` selects it where still available.
- `request.findingsJson` (additive, 2026-09): `true` on a job record started
  with `review --findings-json`, absent otherwise. The background worker
  fails the job before starting agy when the stored value is not a boolean.
- `result.structuredRaw` (additive, 2026-09): agy's structured output as
  JSON text, `null` when agy sent none. It is on every new job record, so
  `details.result.structuredRaw` is `null` for every run without the flag.
- **`--check-locations` on `review` and `result`** (additive, 2026-09): an
  opt-in, local-only heuristic that checks each `path:line` citation a
  review answer names against the diff that run actually sent. It never
  calls agy again, and adds nothing to `argv` on either verb. See
  [Heuristic location check](#heuristic-location-check) below and
  [`review`](./COMMANDS.md#review)/[`result`](./COMMANDS.md#result).
- `request.hunks` (additive, 2026-09): `[{ path, newStart, newEnd }]`, the
  hunks the sent diff's own `@@ -a,b +c,d @@` headers carried (plus one
  `{ newStart: 1, newEnd: <line count> }` entry per included untracked
  file), computed by `buildReviewInput` and stored on **every** review job
  (not only under `--check-locations`), so `result --check-locations` works
  on a job reviewed without the flag. Absent on a job stored before this
  feature shipped; that absence is what makes the check "unavailable" on
  such a job.
- `details.locationCheck` (additive, 2026-09): `{ heuristic: true, citations:
  [{ text, path, line, state }], counts: { in_diff, outside_diff,
  unknown_path } }` on a completed `review --check-locations` run and on
  `result <job-id> --check-locations`; `null` when the flag was given but
  the job has no stored `request.hunks`; absent without the flag. This is a
  heuristic, not a truth check: a citation the diff never touched is not by
  itself a model error. Reviewers legitimately cite context lines and
  related files outside the diff.
- **`media --timestamps`** (additive, 3.2.0): `[HH:MM:SS] ` before each kept
  caption line of `media --transcript`, from the start of the line's cue. Valid
  only with `--transcript`; alone it is refused with `--timestamps requires
  --transcript`. Without it the transcript output is unchanged byte for byte.
  See [`media`](./COMMANDS.md#media).
- `details.timestamped` (additive, 3.2.0): `true` on a `media` run started with
  `--timestamps`; absent without the flag.
- **`media --output <path>`** (additive, 3.2.0): saves the answer text of a
  finished run to a new file; plain text, no conversion, never overwrites. A
  late write failure keeps stdout and the job record and exits 1. See
  [`media`](./COMMANDS.md#media).
- `details.output` (additive, 3.2.0): `{ path, bytes }` on a `media` run that
  saved its answer with `--output`; absent without the flag. Text mode prints
  one last line `Saved: <path>`. `media --preview --output <path>` shows the
  resolved target as `output` in the preview details and writes nothing.
- Error code `output_target_unwritable` (additive, 3.2.0): `invalid_input`
  (exit 1) for a bad `media --output` target, before any spawn, download or
  job. Cases: empty path, control character in the path, path longer than the
  platform limit, target exists as a file, directory or link, target directory
  missing or not a directory, target cannot be checked or written. After a
  completed run the same code appears only in the stderr line `antigravity:media:
  output not saved (output_target_unwritable): <message>` and the exit code
  is 1.
- **`result --check-current`** (additive, 3.2.0): compares the `review` input
  built now with the stored `request.inputHash`, using the job's stored scope,
  base, focus and findings flag. Read-only, offline, git only. It is a snapshot,
  not a lock. See [Currentness check](#currentness-check) and
  [`result`](./COMMANDS.md#result).
- `details.checkCurrent` (additive, 3.2.0): `{ status: "match" | "changed" | "unknown",
  reason?, checkedAt }` on `result <job-id> --check-current`; absent without the
  flag. `reason` is set only with `unknown`: `legacy_record`, `base_not_found`,
  `default_base_not_found` or `collection_failed`. One stderr line, also appended
  to the markdown: `antigravity:result — currentness check (snapshot): <status>.`
- Error code `check_current_unsupported_kind` (additive, 3.2.0): `invalid_input`
  (exit 1) when `result --check-current` addresses a job that is not a `review`
  job.
- **`result --export <path>`** (additive, 3.2.0): writes the job's stored record,
  exactly the `result <job-id> --json` text with no other flag, to a new file.
  The file is never cut by `--head`/`--tail` and never carries a check result.
  Never overwrites.
- `details.exported` (additive, 3.2.0): `{ path, bytes }` on `result --export`;
  absent without the flag. `path` goes through the display sanitizer. Text mode
  ends with one line `Exported: <path>`.
- Error code `export_target_unwritable` (additive, 3.2.0): `invalid_input`
  (exit 1) for a bad `result --export` target. Cases as for
  `output_target_unwritable`. Nothing is written and nothing else is printed.
- **Trust checks on state reads** (2026-10): `status`, `result` and
  `cancel` refuse to read job state from a state root, workspace directory
  or `jobs` directory that is not a private directory owned by the user (the
  check that writes already ran). The refusal uses the existing `state_error`
  path: one stderr line naming the directory, `error.code` `job_not_found`,
  exit 1. A legacy temp workspace directory that fails the check is skipped
  (see [Job state and configuration locations](#job-state-and-configuration-locations)).
  An update-check cache in a directory that fails the check counts as no
  cache. On Windows the owner and mode check is a no-op. See
  [SECURITY.md](../SECURITY.md#shared-temporary-directories-posix).
- `state.json` entries (additive, 2026-10): an entry that fails the job record
  validator (an id that is not 12 hex characters, an unknown status, or a
  `pid`/`workerPid`/`agyPid` that is not a positive integer) is ignored on
  read. The plugin never writes such an entry.
- `recentProgress` on `status <id>` (additive, 2026-10): read only when the job's
  `logFile` is the plugin's own log path for that job; otherwise absent.
- **`update --apply` verifies the agy tarball** (2026-10): before
  `agy plugin uninstall`, the plugin reads the version's `dist.integrity`
  from the npm registry record, runs `npm pack` from its temporary directory
  with the npmjs.org registry and scope registry on the command line, and
  checks the tarball integrity and the extracted name and version. New
  messages, each on the `update --apply` output stream, with the existing
  apply-failure exit code 1 (`apply_failed` under `--json`):
  `agy: could not read the npm registry record for <version>: <reason>;
  nothing was installed, skipping this host.`;
  `agy: the @southcarpet/antigravity-plugin@<version> tarball does not match
  the npm registry record (registry <sri or none>, npm pack <sri or none>,
  computed <sri>); stopped, nothing after this step was run.`;
  `agy: the extracted package is <name>@<version>, not
  @southcarpet/antigravity-plugin@<version>; stopped, nothing after this step
  was run.` With the registry unreachable, agy is now skipped with the
  existing `no known "latest" version to pack` line; it used to pack the
  `latest` tag. The `npm pack` argv gains `--registry=https://registry.npmjs.org/`
  and `--@southcarpet:registry=https://registry.npmjs.org/`. See
  [`update`](./COMMANDS.md#update).
- `unconfirmed` (additive, 2026-10): a new `outcome` value in a `cancel --json`
  `details.termination[]` entry. `cancel` does not signal a running process
  whose OS start time differs by more than 1 second from the one the job
  record holds for it, whose start time cannot be read, or that has no
  recorded start time (a job record from an older version). For the last
  case the message tells the user to stop the process manually. The
  envelope status is the existing `cancel_failed`, and the exit code is the
  existing 1. See [`cancel`](./COMMANDS.md#cancel).
- `workerProcessStartedAt` (additive, 2026-10): on the job record and its
  `state.json` entry, the OS start time (ISO) of `workerPid`, read right
  after the plugin started that process and never updated. `null` when the
  read failed, absent on a job record from an older version. The job record
  validator accepts records with and without it.
- `agyProcessStartedAt` (additive, 2026-10): the same for `agyPid`, read
  right after agy started. Launch-time reads retry once after a failed query if the process is still alive;
  two PowerShell queries have a combined 10-second timeout bound. A failed
  second read still stores `null` and never permits an unconfirmed signal.
- `agyAliveAt` (additive, 3.2.0): optional ISO time written only by the
  background worker at agy PID publication and heartbeat patches while its
  own child session has not received exit. It stops advancing on exit.
  It is written on every platform and read for orphan cleanup only on Windows.
  Old records stay readable and confirm no orphan tools. Older readers
  ignore it. It is visible in stored job records, `state.json` entries and
  existing job objects in single-job and list `status --json` output;
  `result --json` and `cancel --json` add no field.
- **Worker diagnostics**: detached workers capture runtime stderr before the
  worker module loads. Safe, redacted diagnostic lines use a 64 KiB limit
  per worker. The final error handler also appends a safe reason and records failure
  when storage is available and the job is still active. Parents can exit
  while the worker runs; no console or parent pipe is attached.
- **State saves**: atomic rename retries only EPERM, EACCES and EBUSY, up to
  five attempts with four 50 ms waits (200 ms total backoff). Strict job-file reads
  use the same retry. A write or strict read blocks the calling process for at
  most 200 ms of backoff per file operation, in addition to file I/O time. One patch can use up to 600 ms of backoff; the second locked section of the vanish path can use up to 800 ms. Other errors
  surface immediately. Failed patches preserve the old job on read errors.
- **Vanished-worker decision**: the waiter reads and probes again under the
  state lock, then checks process identity and signals outside the lock. It
  takes the lock again and writes failure only for an active record with the same
  worker PID. Finished records and records naming another worker stay intact.
- **Vanished-worker cleanup checks process identity** (2026-10): when a
  background wait finds that the worker is gone, it signals the recorded
  `agyPid` only when `agyProcessStartedAt` matches the current start time
  of that process (within 1 second). Otherwise it writes
  `[wait] agy pid=<pid> not signalled: not confirmed as this job's process`
  to the job log and still records `worker_missing`, as before.
- **Windows orphan tools** (3.2.0): when agy is already gone, the vanished-worker
  waiter and `cancel` run one creator query outside the workspace lock.
  A tool must name the recorded agy PID as creator and have an OS creation
  time between `agyProcessStartedAt` and `agyAliveAt`, inclusive. No tolerance
  widens these bounds. Bounds compare at millisecond resolution: parsing the
  OS timestamp drops its smaller fractions. This is safe because the agy PID
  stays reserved until the process handle closes, after the live sample.
  Its current identity is checked again before tree
  termination. Unconfirmed tools stay running and get one job log line.
  The query has a 15000 ms timeout, no retry, a 64 KiB output cap and a
  limit of 64 candidates. An unusable answer signals nothing and logs a safe
  reason: `timeout`, `spawn_failed`, `exit_nonzero`, `malformed`, `too_many`, or `unsupported`.
  No query output or path is logged. One 60-second total cleanup budget starts
  before the query, for both `waitForJob` and `cancel`. Each candidate reserves
  5 seconds for its full identity check and 21 seconds for the existing tree
  termination (two 10-second attempts and two 500 ms grace windows). A candidate
  is not started without that reserve; the budget is checked again after its
  complete identity check. Remaining tools get one `not signalled: cleanup time
  budget used` line each. No identity check is shortened. The new worst case is
  60 seconds plus file I/O and OS scheduling delays, replacing 1669 seconds.
  No new candidate starts after about 34 seconds. One cleanup may stop about
  10 to 20 tools on an unloaded machine; this is no promise. The rest are left
  running and logged.
  The caller, its immediate parent, the recorded worker and agy PIDs, and PIDs
  at or below 4 are skipped before identity checks, with a `not signalled:
  reserved process id` log line. Tree termination can also stop the caller
  through a confirmed ancestor. The direct-child query and `process.ppid`
  identify only its immediate parent; a more distant ancestor cannot be
  identified from that answer, so that case remains a limit.
  Normal waits,
  normal failures, cancellation of live agy and POSIX do not run this query.
  POSIX keeps the existing process-group termination.
  Limits: tools started after the last `agyAliveAt` (about one heartbeat
  interval), deeper tools whose parent ended, and foreground runs whose CLI
  was killed can remain. A backwards system-clock change between OS creation
  and the worker reading can invalidate the interval proof. The three runtime
  probes, foreground runtime termination and media-download stay root-only
  callers when their root is already gone.
- **Google OAuth URLs are removed from output** (2026-10): each URL of the
  form `accounts.google.com/o/oauth2/...` or
  `accounts.google.com/signin/oauth...` becomes `[oauth-url-removed]` in
  stderr, streamed progress text, the stored and printed answer, the stored
  `result.rawOutput` and `result.stderr`, every `--json` envelope (for
  example `answer` and `details.result.rawOutput` of `result --json`), text
  reports, and output from job records an older version stored. Other URLs
  stay. Streamed progress text is now written up to its last whitespace
  character, because a URL can arrive split across two deltas; the rest is
  written when the run ends. See
  [SECURITY.md](../SECURITY.md#sign-in-auth-prompts).

### Structured output flag

`answer` stays opaque, with or without `--findings-json`. `details.findings`
is the only structured contract for review content. The plugin validates it
locally against the schema it ships, `scripts/lib/review-findings.schema.json`,
and never trusts agy to enforce the schema.

Measured on agy 1.2.12 (transcript `probe-json-schema.txt`): with
`--json-schema` and the stream-json transport, the final `result` event
carries a `structured_output` field. In the probe it parsed as JSON and
matched the schema exactly. `step_update.text_delta` still streams, and the
exit code was 0. `result.response`, which becomes `answer`, was JSON text,
not prose, and it carried keys the schema did not allow. So under
`--findings-json`, `answer` is JSON text rather than the Markdown review. The
plugin reads only `structured_output` and never parses `response`.

### Currentness check

`result <job-id> --check-current` answers one question: is the review input of
this finished `review` job the same as the one built from the repository now?
It calls `collectReviewContext` and `buildReviewInput` with the stored
`request.scope`, `request.base`, `request.focus` and `request.findingsJson`, and
compares the new `inputHash` with `request.inputHash` (see the `inputHash`
entry above). No hash rule is written a second time. `request.scope` is stored
resolved (`working-tree` or `branch`). A `branch` review stored with `base: null`
means the default base was used, so it is resolved again today: local `main`,
then `master`. The check is a snapshot of one moment, not a lock. It spawns only
git, never writes job state and never calls agy. A record from before
`inputHash` was stored gives `unknown` with reason `legacy_record`. A record
with extra request fields (such as `request.pairId`) is a review job like any
other. The flag has no measured demand yet.

### Heuristic location check

`--check-locations` finds `path:line` and `path:start-end` citations in a
review answer with one regular expression, tuned to exclude two shapes it
would otherwise catch: a bare three-part version string (`1.2.11`), and a
`http(s)://` URL whose path segment happens to look like `name.ext:port`
right after the scheme. It does not chase every possible false positive. For
one, a bare `host:port` with no `http(s)://` prefix still matches and is
reported as `unknown_path`. This is why the check is heuristic: it can both
miss a real citation the model wrote in an unexpected shape and report a
path-shaped string that was never meant as one. The path class also excludes
`\`, so a Windows-separator citation such as `C:\repo\src\file.mjs:42`
truncates to `file.mjs:42`, the file name only; the directory segments are
silently dropped rather than checked.

Measured against two stored `review --json` transcripts from earlier agy
probes (agy 1.2.11 and agy 1.2.7): neither answer contains a `path:line`-shaped
citation at all: both cite the changed file with a Markdown link and a `#L1`
anchor (`[answer.txt](file:///.../answer.txt#L1)`), not a colon. The regex
matched zero times in either transcript, so the measured false-positive
count is zero for both. A synthetic hunk set was not needed, since there was
nothing to classify.

## Deprecation and compatibility changes

2.0.0 changed the documented default on `task` and `rescue`: with neither
`--effort` nor `--model`, the plugin sends `medium`. Through 1.3.0 it sent no
flag.

2.0.2 narrowed that 2.0.0 default under the upstream-break exception. With
`--model` and no `--effort`, the plugin sends no `--effort` flag because agy
1.2.11 rejects the pair (`probe-task-pro-default-effort.txt`,
`probe-task-claude-default-effort.txt`). The default `medium` for a job with
neither `--model` nor `--effort` is unchanged. This is the compatibility
boundary.

**3.0.0 changed the default model of `vision`.** With no `--model`, `vision`
used `gemini-3.8-flash-high` in 3.0.0. Through 2.1.0 it used
`gemini-3.6-flash-high`. This is the only breaking change in 3.0.0. Every
verb, flag, exit code, `--json` field, and state location of 2.x keeps its
meaning.

Why. On agy 1.3.1, on 2026-10-08, the old default completed 3 of 5 `vision`
runs. The other 2 failed with `UNAVAILABLE (code 503): No capacity available
for model gemini-3.6-flash-high on the server` (`probe-vision-expect.txt`,
`probe-E-5-default.txt`). The new default completed 5 of 5 runs
(`probe-vision-38-stdout.txt`, `probe-E-2-38.txt`, `probe-E-4-38.txt`,
`probe-E-6-38.txt`, `probe-G2-vision-special-path-38.txt`). Per run, as agy
reported it, the new default used more tokens, 57,637 to 72,416 against
39,418 to 52,066 for the completed runs of the old default. It was also
faster, 27 to 51 seconds against 45 to 64 seconds (wall time of the plugin
command). The old default's completed runs are `probe-E-1-default.txt`,
`probe-E-3-default.txt`, and `probe-G2-vision-special-path-default.txt`. Five
runs per model are a small sample. The 503 is a capacity error on agy's side,
so it can come and go.

No 2.x release announced this change first. The contract above allows a
breaking change in a major release, so 3.0.0 makes it without a deprecation
period.

In 3.0.0, the `model` field of a `vision` `--json` envelope and
`provenance.model` named the Flash variant. The measured runs used more
tokens. Exact IDs still require the account to support that model.

**3.3.0 changed the default model of `vision` and `media`**, under the
upstream-break exception below. Through 3.2.0, with no `--model` and no
`--model-alias`, both sent `gemini-3.8-flash-high`. On agy 1.6.1, on
2026-12-21, the measured account no longer listed that id, and agy refused it
with `invalid model selection`, so a default run failed. Since 3.3.0 both take
the medium variant of the newest Neon version from `agy models`. If the listing
fails or holds no such variant, they send no `--model` and agy chooses. To pin
a model, pass `--model <id>`; `--model gemini-3.8-flash-high` still selects the
old default where the account lists it.

A documented public 3.x surface will be marked deprecated in release notes
and documentation and retained through at least one subsequent 3.x minor
release. Ordinary removal or another backward-incompatible change then waits
for 4.0.0. Additive commands, flags, fields, and behavior may ship in a 3.x
minor release.

There are two exceptions:

- An urgent security or privacy fix may disable or remove unsafe behavior in a
  3.x patch without the normal deprecation period. The release notes must name
  the affected surface, risk, and replacement or mitigation.
- An upstream agy change that breaks agy's own interface may force an
  immediate transport, flag, output-parsing, or supported-version change.
  The plugin may make that smallest necessary change in a 3.x patch and must
  document the upstream break and resulting compatibility boundary.

Neither exception authorizes unrelated breaking changes. Explicitly unstable
surfaces may change in 3.x without deprecation, but the change must still be
called out when it affects observable output.

## Media channel and size cap

Media uses agy read_file plus --add-dir for only the file directory. It does not use the vision MCP server. The historical read_file limitation in that server header describes agy 1.1.11. On agy 1.5.0 the earlier probes delivered real audio/video; these new command probes ran against the installed agy 1.5.1 binary. Media now uses the same Neon medium lookup as vision.

The cap is 100,000,000 bytes (decimal 100 MB). A real 99,993,947-byte, approximately eight-minute 480p MP4 passed on 2026-11-06 with agy 1.5.1: the answer described the picture and repeated speech, including pineapple and 42. Measured usage was total=96509 in=91222 out=5287. The fixture joins four copies of the earlier 24,982,222-byte probe. No cap reduction was needed. Probe ids dated 2026-11-06: near-generation.txt, near-cap.out and near-cap.err. The cap is a local guard, not a promise about every codec or future upstream limit.

yt-dlp 2026.10.26 was installed with winget. Video merges need ffmpeg; the installed yt-dlp FFmpeg package was N-127043-g5a54fcf75e-20260930. Both are optional for local files. Doctor reads their paths and yt-dlp version without network access. Subtitles use metadata to choose the original language and English, with manual captions before automatic captions in yt-dlp. Missing captions point to --audio; upstream download errors remain download_failed with a bounded, filtered diagnostic.

### Media probe evidence (2026-11-06)

The probe ids below are dated 2026-11-06. Native host discovery of the new tenth wrapper is covered by the fake-host tests, not a live install. No agy configuration or installed plugin copy was changed.

| Probe | Exit | Result | Files |
|---|---|---|---|
| local-wav | 0 | completed / all_found | local-wav.out, local-wav.err |
| local-mp4 | 0 | completed / all_found | local-mp4.out, local-mp4.err |
| youtube-360 | 0 | completed | youtube-360.out, youtube-360.err |
| youtube-720 | 0 | completed; the source has no mp4 video stream above 320x240, so 720p was a ceiling only | youtube-720.out, youtube-720.err |
| youtube-audio | 0 | completed | youtube-audio.out, youtube-audio.err |
| youtube-transcript | 0 | completed | youtube-transcript.out, youtube-transcript.err |
| youtube-summary | 0 | completed | youtube-summary.out, youtube-summary.err |
| near-cap | 0 | completed | near-cap.out, near-cap.err |
| doctor | 0 | warnings | doctor.out, doctor.err |
| doctor-no-ytdlp | 0 | warnings | doctor-no-ytdlp.out, doctor-no-ytdlp.err |
| refuse-playlist | 1 | youtube_url_invalid | refuse-playlist.out, refuse-playlist.err |
| refuse-image | 1 | media_unsupported_type | refuse-image.out, refuse-image.err |
| refuse-extension | 1 | media_unsupported_type | refuse-extension.out, refuse-extension.err |
| refuse-missing | 1 | media_not_found | refuse-missing.out, refuse-missing.err |
| refuse-conflict | 1 | parser refusal | refuse-conflict.out, refuse-conflict.err |

Earlier attempts are retained as *-attempt1.out/err. Initial local probes hit the existing five-second agy version-probe timeout under load. The first audio run hit a command-tool denial; the prompt now explicitly confines the model to read_file. The first subtitle attempt requested every language and failed; metadata-based selection passed on retry. These are not hidden passes.

Version-probe load measurements (2026-11-04): `agy --version` took 0.9 to 1.4 seconds idle and 2.5 to 7.7 seconds during the suite. The default deadline is now 20 seconds, with one timeout-only retry for verbs (at most two deadlines plus termination). Doctor uses the same 20-second probe default.

Load regression probes on 2026-11-06: `load-local` (`clip.mp4 --expect ZEBRA`) completed with `all_found`, and `load-transcript` (YouTube `jNQXAC9IVRw`, `--transcript --prompt "One sentence."`) completed. Each ran while `npm test` was active. Both used agy 1.5.1.

### Model selection in 3.3.0

- `neon` selects the Neon family.
- `carbon` selects the Carbon family.
- `helium` selects the Helium family.
- `hydrogen` selects the Hydrogen family.
- Aliases exclude IDs containing `orchestrator`, ignoring case. This keeps `pro` and `neon` separate from Orchestrator.
- `--effort xhigh` passes through on task, rescue and review. An explicit alias must have the matching suffix.
- With no explicit selection, vision and media analysis use the newest Neon version at medium. They omit `--model` if that variant is unavailable. The vision JSON field `model` is then null.
- The fallback prints `antigravity:<verb>: warning: <reason>. Using the agy default.` once. The verb is `vision` or `media`. Reasons are `listing failed`, `empty listing`, `unparsable listing`, `Neon family absent` and `Neon medium unavailable`.
- Setup checks the same variant. On a valid listing without it, setup prints `antigravity:setup: warning: Neon medium is unavailable.`
- Preview shows the unresolved Neon alias. Its note reads `The real run looks up Neon medium through agy models and uses the agy default if unavailable.` No fields were added to preview, JSON or job provenance.
- A single-job status wait confirms a missing worker and records failure with `worker_missing`.
- A `--model` value that starts with a dash, also after leading spaces, never reaches agy. The message is `runAgyPrint: model must not start with a dash`. Foreground `task`, `rescue`, `review` and `vision` print it on stderr and exit 1. A background job fails in its worker and stores it. `media` prints `Media run failed.`, exits 1 and stores it on the job. A value that starts with `--` fails earlier, during argument parsing, as `missing value for --model`.
- `review --models` refuses a token that starts with a dash, also after leading spaces, on stderr with exit 1, before any agy call or state write. The message is `--models token "<token>" must not start with a dash`.
- The newest measured agy version is 1.6.1. `doctor` reports it as `verified`, and `setup` and `status` print no version warning for it.

### Model aliases (3.2.0)

- Flag `--model-alias <alias>` on task, rescue, review, vision, and media.
- Setup flag `--json` reports the best-effort check after OAuth.
- JSON field `details.modelAlias`: alias resolution metadata.
- JSON key `details.modelAlias.requestedAlias`: the caller's alias.
- JSON key `details.modelAlias.resolvedModel`: the selected exact id.
- JSON key `details.modelAlias.listingSource`: the literal `agy models`.
- JSON field `details.defaultModelCheck`: present, absent, unknown.
- JSON field `details.modelMismatch`: comparison only when both models exist.
- Job field `provenance.requestedAlias`: alias or null.
- Job field `provenance.resolvedModel`: resolved/replayed id or null.
- Job field `provenance.replayedFromJobId`: replay source, absent otherwise.
- Stored request key `request.requestedAlias`: alias metadata used to build provenance.
- Stored request key `request.resolvedModel`: selected or replayed id used to build provenance.
- Stored request key `request.replayedFromJobId`: replay metadata used to build provenance.
- Error code `model_alias_unavailable` with exit 1 for alias resolution failures.
- Stderr refusal: family absent, including the complete listing.
- Stderr refusal: listing unavailable, with setup/exact-id remedy.
- Stderr refusal: effort mismatch or unknown alias.
- Stderr warning: setup found the pinned default absent.
- Stderr warning: setup could not check the pinned default (unknown).
- Stderr warning: agy reported a different model, with no exit-code change.
- Module `scripts/lib/model-alias.mjs` contains parsing and numeric selection.

The earlier listing was agy 1.5.3 on one account: 13 `id<TAB>name` rows.
The fixtures are `tests/fixtures/models-agy-1.5.3.txt` and `tests/fixtures/models-agy-1.6.1.txt`. This proves the shape,
not every account, future listing format, or model availability. Each alias
matches its literal family token; `pro` never maps to `argon`. Newer agy
versions with this shape use the same path, without a version ceiling.
Malformed or failed listings refuse aliases; setup reports unknown.
Exact ids never need a listing. Legacy jobs without a stored resolved id still
resume without a lock or lookup. Review resume replay is outside this release.
See [Model aliases](COMMANDS.md#model-aliases) for the full selection and output contract.

Model listings have a 20 second deadline and a 65 536 character cap. Larger
output is refused with reason "listing too large". `details.modelAlias` appears
in foreground and awaited `--show-result` output. Queued background envelopes
and `result <id> --json` carry `requestedAlias` and `resolvedModel` in
`details.provenance`.

### Additive run preview and rescue prompt files

- `--preview` now covers task, rescue, vision and media, alongside review. All five previews avoid agy spawns, downloads and state writes. Local input checks still apply. No preview resolves an alias or reads an alias cache. Missing agy does not block preview.
- The four new previews expose the details keys listed in [Run preview](./COMMANDS.md#run-preview), using the real argv builder with add-dir values redacted. YouTube uses placeholders for data that needs a download.
- `rescue --prompt-file <path>` adds task-compatible UTF-8 file and standalone stdin input, with the same limits and refusal codes.

### Compatibility receipt and job flag listing (3.2.0)

- `doctor --receipt`: optional redacted receipt, with no added spawn or write.
- `details.receipt`: the receipt object when `--receipt --json` is used.
- `pluginVersion`: the running plugin version.
- `agyVersion`: the probed agy version, or `null` when absent.
- `classification`: the existing agy version classification.
- `listedFlags`: an object with each forwarded flag mapped to `listed` or `not_listed`. This is a help listing, not proof the flag works.
- `modelFamilies`: always `unknown`. No model cache exists and doctor never calls `agy models`.
- `provenance.listedFlags`: the same table captured once at job creation, including resumed and background jobs. A failed, empty, nonzero or timed-out probe stores `null` and does not fail the job. A job that does not use agy (a transcript-only `media` job, which has `provenance.agyVersion: null`) runs no probe and stores `null`. Old records without this field stay readable.

Creation of a job that uses agy adds one local `agy --help` spawn, with a
1,000 ms timeout and a 65,536-byte limit per stream. A transcript-only
`media` job starts no agy process. The probe uses a synchronous child because
request-id creation runs inside a synchronous mutex callback. Model facts
remain in `provenance.requestedAlias`, `provenance.resolvedModel`, and the
reported model. Receipt text contains only its five named keys. Plain
doctor output and its exit rule stay unchanged except for the measured ceiling
updated by the 1.5.3 measurement. In serial test runs on this
Windows host, ten fake-agy foreground tasks per tree took median
2624.97 ms / maximum 3512.27 ms on the baseline, and median
2646.26 ms / maximum 3876.15 ms on the tree with the doctor receipt.
The median difference was 21.29 ms. This sample includes process
scheduling noise. The failure-path probe budget is 1,000 ms.

### Review with two models (3.2.0)

- Flag `--models <a,b>` on `review`: two comma-separated, non-empty, distinct
  model tokens, each an exact id or `alias:<name>`. Opt-in; never a default;
  never changes a plain single-model review in any way. Foreground only.
- Requires `--findings-json` on the same call.
- Conflicts with `--model`, `--model-alias`, `--background`, `--wait`,
  `--continue`, `--conversation`, `--show-result`, and `--preview`.
- Status `"paired"`, `jobId: null`: the command's own third envelope shape
  for a `--models` run, distinct from the single-job `"completed"` shape.
- JSON field `details.pairId`: the hex id shared by both legs' job records.
- JSON field `details.jobs`: one entry per leg, always both legs, in the
  given order.
- JSON key `details.jobs[].id`: the leg's job id; `null` for a leg that never
  ran.
- JSON key `details.jobs[].model`: the model id the leg used, after alias
  resolution.
- JSON key `details.jobs[].status`: the leg's own run status; `"not_run"` for
  a leg that never ran.
- JSON key `details.jobs[].findingsStatus`: `"valid"`, `"invalid"` or
  `"missing"` once the leg completed; `null` for a leg that did not complete.
- JSON key `details.jobs[].findingsError`: one line, only when that leg's
  `findingsStatus` is `"invalid"` or `"missing"`.
- JSON key `details.jobs[].locationCheck`: only with `--check-locations`
  and only on a completed leg, one check per leg, the same shape a
  single-model `--check-locations` run already carries.
- JSON key `details.jobs[].deniedActions`: only on a leg whose run reported a
  denied action, whatever its status; the same `{ action, displayName,
  target, remedy }` list a single-model review reports. A leg denied with an
  empty answer is a `failed` leg with `findingsStatus: null`.
- JSON field `details.comparison`: `{ bothFlagged, onlyA, onlyB }`, or `null`
  unless both legs completed with `findingsStatus: "valid"`.
- JSON key `details.comparison.bothFlagged`: array of `{ a, b }` pairs of
  findings that name the same file and fall in the same hunk.
- JSON key `details.comparison.bothFlagged[].a`: the finding as model A
  reported it.
- JSON key `details.comparison.bothFlagged[].b`: the finding as model B
  reported it.
- JSON key `details.comparison.onlyA`: findings only model A reported.
- JSON key `details.comparison.onlyB`: findings only model B reported.
- Job record field `request.pairId`: present on both legs of a `--models`
  run, absent on every single-model review (JSON key `request.pairId`).
- Stderr line: the two-model-calls cost notice, printed once before either
  leg dispatches.
- Stderr refusal: `--models` without `--findings-json`.
- Stderr refusal: a malformed `--models` value (not exactly two
  comma-separated, non-empty, distinct tokens), checked before the diff is
  read. A valid call on an empty diff returns `no_changes` with no agy call.
- Stderr refusal: a token with a control character (C0, DEL, C1) or over 200
  characters. Every refusal shows a token JSON-escaped and cut to 80
  characters, so one refusal is one line.
- Stderr refusal: two tokens that resolve to one model id (names both tokens
  and the id). An unknown alias and this refusal use the existing
  model-resolution refusal, which under `--json` is the existing
  `model_alias_unavailable` error envelope.
- Stderr line per denied action of a leg: `antigravity:review — "<model>"
  denied "<action>" ...: <remedy>`, escaped and cut to 80 characters per
  field.
- New file `scripts/lib/review-compare.mjs`: the value parser, the two-token
  model resolver, and the findings comparison.

The second leg still runs after the first leg's own run or findings
failure; it does not run after the first leg reports `auth_required` (not
model-specific, so the second leg would only hit it again). A missing `agy`
or an input refused by `--require-complete` stops the command before either
leg exists; authentication failure is learned from the first leg. The command's
exit code is the first non-zero leg's exit code, or 0 when both legs
completed. The text output shows comparison counts only; `--json` carries
the matched findings. Paths are compared as written and case-sensitively.
The feature does not promise that two models find more than one. See
[`--models`](COMMANDS.md#review) for the full match rule and output
contract. The feature's own bounded-value check (whether two models
find materially more than one, on real diffs) is a check after the
release, not a release gate.

### Windows console windows (3.2.0)

On Windows the plugin starts every process with Node's `windowsHide: true`
option. One module applies it, `scripts/lib/process-adapter.mjs`;
`scripts/lib/host-bootstrap.cjs` is CommonJS and sets the option itself.
No flag, field, status value, exit code or output text changes.

Why: the background worker runs with no console. Before this change each
console program that the worker started (agy, `taskkill`, git) got a new
console window. With Windows Terminal as the default terminal application,
Windows opened one terminal window for each of these programs. Measured on
Windows 11 with Windows Terminal 1.24 and Node 25.8.1 on 2026-11-09 and
2026-11-10: five of five programs opened a terminal window without the
option, and none of five with it. With Windows Console Host as the default terminal the same five
programs each showed a console window for a moment without the option, and
none with it. A background job with the fake agy opened one terminal window
before this change and none after it.

The option does two different things, by the stdio of the child (libuv
`src/win/process.c`; both cases were measured):

- All streams piped or ignored (agy runs, the probes, git, `taskkill`, the
  start-time query, `where.exe`, yt-dlp): the child gets a console of its
  own with no window. It no longer shares the caller's console.
- A stream inherited or given as a file descriptor (the host bootstrap,
  the steps of `update --apply`): the child stays in the caller's console
  and the caller's window stays visible. Only a console that Windows would
  create for it is hidden.

Consequences and limits:

- **Ctrl+C on a foreground run.** A hidden agy does not receive a Ctrl+C,
  a Ctrl+Break or the close of the terminal window from the caller's
  console. The plugin now forwards these three events on Windows and stops
  the agy process tree, as it already did on Linux and macOS. The run ends
  as `cancelled` with exit code 2, the existing code of a cancelled run
  (measured with a real Ctrl+C and the fake agy). Before this change
  Windows delivered the event to agy directly and the plugin process ended
  at once with the Windows Ctrl+C exit code and no output.
- **Short tools.** git, `taskkill`, `where.exe`, `tar` and `npm pack` run
  synchronously with piped streams. A Ctrl+C during one of them takes
  effect when the tool ends or reaches its existing timeout. The git timeout is 120 seconds (`GIT_TIMEOUT_MS` in `scripts/lib/process.mjs`). The `tar` and `npm pack` calls in `pack-for-agy` have no timeout. The steps of
  `update --apply` stay in the caller's console and receive Ctrl+C
  directly, as before.
- **Exception: the sign-in run of `setup`.** It starts exactly as before,
  with inherited streams and without the option, so an interactive sign-in
  is never hidden. Started from a process that has no console, it still
  gets a console window.
- **What the plugin cannot control.** A terminal window that the user's own
  shell or the host application opens for the plugin command itself, and a
  window that agy or a program started by agy opens on purpose. A program
  that agy starts normally shares the windowless console of agy.
