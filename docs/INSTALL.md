# Installation

`antigravity-plugin` runs the same source tree under four hosts. Pick the one
that matches your workflow.

## Prerequisites (all hosts)

1. **Node.js ≥ 22.3.0** — `node --version`.
2. **agy CLI 1.1.15 to 1.6.1; newest measured 1.6.1** - Google Antigravity CLI on `PATH`. See [COMPATIBILITY.md](./COMPATIBILITY.md) for the per-version table.
   Coverage differs by version. The 1.4.0 probes include native loading and
   a runtime subset; `setup` was not run.
   ```bash
   curl -fsSL https://antigravity.google/cli/install.sh | bash
   agy --version
   ```
3. **Google account** for `agy` OAuth. Either run `agy --print 'hi'` once and
   complete the browser flow, or use the plugin's `/antigravity:setup` wizard
   after install.

## Claude Code

```bash
claude plugin marketplace add SouthCarpet/antigravity-plugin
claude plugin install antigravity@antigravity
# inside Claude Code:
/antigravity:setup
```

## Codex CLI

Codex auto-discovers `antigravity-plugin` via three files at the plugin install
root: `.codex-plugin/plugin.json` (canonical manifest), `SKILL.md` (skill
discovery), and `agents/openai.yaml` (the `$antigravity` implicit-invocation
contract). Per the [OpenAI Codex plugin docs](https://developers.openai.com/codex/plugins/build),
plugins are registered through a marketplace descriptor at either
`$REPO_ROOT/.agents/plugins/marketplace.json` (repo-scoped) or
`~/.agents/plugins/marketplace.json` (personal).

### Option A — `codex plugin marketplace add` (recommended)

```bash
git clone https://github.com/SouthCarpet/antigravity-plugin.git ~/code/antigravity-plugin
codex plugin marketplace add ~/code/antigravity-plugin
# the local marketplace is the repo's .agents/plugins/marketplace.json
codex plugin marketplace list                    # confirm it shows up
codex plugin add antigravity@antigravity         # install; list will then show installed, enabled
# restart Codex, then inside Codex CLI:
$antigravity setup
$antigravity review --base main
```

### Option B — personal marketplace

If you prefer to keep one curated personal marketplace, copy the entry from
this repo's `.agents/plugins/marketplace.json` into `~/.agents/plugins/marketplace.json`
under the `plugins[]` array, pointing `source.path` at your local clone:

```json
{
  "name": "personal",
  "interface": { "displayName": "Personal plugins" },
  "plugins": [
    {
      "name": "antigravity",
      "source": { "source": "local", "path": "~/code/antigravity-plugin" },
      "policy": { "installation": "AVAILABLE", "authentication": "ON_INSTALL" },
      "category": "Productivity",
      "interface": { "displayName": "Antigravity (agy)" }
    }
  ]
}
```

Then install it (`codex plugin add antigravity@personal` for the example
name above) and restart Codex. The plugin is available under `$antigravity`.
Verbs: `setup`, `review`, `rescue`, `task`, `media`, `vision`, `status`, `result`,
`cancel`, `doctor`.

## agy itself

Install a prepared agy copy. The source and npm package keep the native
wrappers in `agy-skills/`, where Claude and Codex do not discover them.
Preparation creates a separate directory named `antigravity` and adds the
same ten wrappers under its standard `skills/<verb>/SKILL.md` paths.
This avoids agy 1.4.0 turning a custom directory path into a command prefix.
The source, npm tarball, host manifests, and runtime are preserved.

From a checkout:

```bash
node scripts/pack-for-agy.mjs
# Prints the prepared directory and the next command, for example:
# agy plugin install C:\Users\you\AppData\Local\Temp\pack-for-agy-XXXX\antigravity
agy plugin install <the printed directory>
```

From a published version, without a checkout:

```bash
npm pack @southcarpet/antigravity-plugin
tar -xzf southcarpet-antigravity-plugin-<version>.tgz
node package/scripts/prepare-for-agy.mjs ./package
# Prints: agy plugin install "<absolute path to antigravity>"
agy plugin install ./antigravity
```

`pack-for-agy` builds the npm tarball and verifies the extracted version
before preparation. The manual helper verifies the package and plugin
identity and all ten wrappers. Both refuse a missing or extra wrapper,
an incorrect public name, or a conflicting prepared copy. Repeating
preparation of the same unchanged extraction is safe. Neither helper runs
agy or changes a global installation.

`agy plugin install <path>` copies the whole directory it receives and
ignores npm's `files` list. On agy 1.4.0, do not install the source clone
or raw `package/` extraction directly: they have no standard native skills
directory. Use the prepared `antigravity/` copy, including for development.

To upgrade, run the uninstall and install from a neutral directory outside
the installed plugin tree. Close host sessions that hold the plugin open.

```bash
agy plugin uninstall antigravity
agy plugin install <fresh prepared antigravity directory>
agy plugin list --json
# skills: antigravity:setup, antigravity:review, antigravity:rescue,
# antigravity:task, antigravity:vision, antigravity:status,
# antigravity:result, antigravity:cancel, antigravity:doctor, antigravity:media
# Current prepared copy: 10 skills (including media).
agy plugin validate <fresh prepared antigravity directory>
# Historical measurement before media:
# agy 1.4.0: skills 9; Validation passed
# Optional on 1.4.0: plugin validate <dir> --strict --json
```

Restart the TUI after reinstalling. Check `/skills` for the exact names
above, then invoke `/antigravity:<verb>`. The native skill runs the same
protected Node bootstrap as the other hosts and requests normal terminal
approval if needed. If it cannot execute the runtime, it must show the
error and stop. The standalone fallback is
`npx @southcarpet/antigravity-plugin <verb>`.

The agy 1.4.0 installer can report `commands: 9 processed (converted to
skills)` even when the loader sees zero skills in an old or unprepared
copy. A successful validation with zero skills proves no command
availability. Validate the prepared copy and inspect its exact skill names.
See the [1.4.0 runtime results](./COMPATIBILITY.md#agy-140-runtime-probes)
for the measured subset; `setup` was not run.

## Standalone (any shell)

```bash
npx @southcarpet/antigravity-plugin setup
npx @southcarpet/antigravity-plugin review
npx @southcarpet/antigravity-plugin rescue 'investigate why the tests started failing'
npx @southcarpet/antigravity-plugin status
```

From a clone of this repository you can also run the dispatcher directly:

```bash
git clone https://github.com/SouthCarpet/antigravity-plugin.git
cd antigravity-plugin
node bin/antigravity.mjs review
```

## Job state location

Tracked jobs use the first non-empty host data variable in this compatibility
order: `CLAUDE_PLUGIN_DATA`, `CODEX_PLUGIN_DATA`, then `AGY_PLUGIN_DATA`.
Standalone runs with none of these variables set use
`<os-temporary-directory>/antigravity`. Each workspace leaf is named from a
sanitized basename plus a 12-character hash of the resolved (realpath) path.
A leaf written under the older logical spelling stays in use until the
realpath leaf exists. A background worker receives the caller's exact
workspace spelling. Codex and agy installations upgraded from a version that
ignored their host variable continue to read and write an existing workspace
state directory at that legacy temporary location. New workspaces use their
host-owned data directory.

## Verifying

Run `doctor` first. It is read-only, needs no OAuth, and checks Node,
the agy binary and version, the forwarded flags `agy --help` lists, the
vision configuration, and the job-state root in one call:

```bash
npx @southcarpet/antigravity-plugin doctor
```

Then, or instead, the individual host-agnostic checks:

```bash
agy --version              # 1.1.15 to 1.6.1; newest measured 1.6.1
node --version             # 22.3.0+
which agy                  # /home/<user>/.local/bin/agy on Linux
```

See [COMPATIBILITY.md](./COMPATIBILITY.md) for the per-version table and
[COMMANDS.md](./COMMANDS.md#doctor) for `doctor`'s exact checks.

## Troubleshooting

The lines below come from standalone commands run from a clone of this
repository. The test commands use temporary files, temporary job stores, and a
fake `agy`. They do not contact Google. A row that names an agy version was
measured with that real agy version instead.

| Situation | What you see (verbatim first line) | What to do |
|---|---|---|
| `agy` is not on `PATH`.<br><br>Commands: `node bin/antigravity.mjs setup`; `node bin/antigravity.mjs review`; `node bin/antigravity.mjs task probe --foreground` with a Node-only `PATH`; then `review` again with Git on `PATH` but no `agy`, first in a repository with a modified file and then with nothing to review. | `setup`: `antigravity:setup — \`agy\` is not on PATH (not-installed).` Exit 2.<br><br>`review` with a Node-only `PATH`: `antigravity:review — git is not on PATH (spawnSync git ENOENT).` Exit 1, because that `PATH` hides Git too and `review` reads the diff first.<br><br>`review` with Git on `PATH` and no `agy`: `antigravity:review — \`agy\` is not on PATH (not-installed). Run /antigravity:setup.` Exit 1 when there are changes. With nothing to review it prints the `no_changes` result and exits 0, so a machine without `agy` still gets an answer.<br><br>`task --foreground`: `antigravity:task — \`agy\` is not on PATH (not-installed). Run /antigravity:setup.` Exit 1. `rescue` and `vision` print the same line with their own prefix. The check runs before any job record or spawn. | Install `agy`. Restore the normal `PATH`, including Git, then run `setup` again. On WSL, remove a Windows-only `~/.local/bin/agy` link and install the Linux CLI. |
| `agy` is installed, but OAuth is incomplete.<br><br>Commands: `node bin/antigravity.mjs rescue probe`; `review`; `task probe --foreground`; and `vision pixel.png --prompt probe`, with `AGY_BIN` set to the test fake. | `rescue`: `antigravity:rescue — Antigravity is not authenticated.`<br><br>`review`: `antigravity:review — Antigravity is not authenticated.`<br><br>`task`: `antigravity:task — Antigravity is not authenticated.`<br><br>`vision`: `antigravity:vision — Antigravity is not authenticated.`<br><br>For every verb, the setup remedy is on the second line: `Run /antigravity:setup to complete the OAuth flow, then retry.` Each command exits 1. No Google OAuth URL is printed, here or later by `result` and `status`: the plugin replaces each one with `[oauth-url-removed]`, because it cannot prove that a URL came from agy. `setup` shows agy's own sign-in prompt instead. A background worker stores `auth_required` in the job state. | Run `/antigravity:setup`. Complete OAuth, then retry. For a background job, use `status` or `result` to inspect its health. |
| The installed `agy` version is outside the tested matrix.<br><br>Command: `node bin/antigravity.mjs setup --skip-vision` with a fake `agy` version 9.9.9. | `antigravity:setup — using <path to agy> v9.9.9` Exit 0. `setup` reports the version and does not enforce the matrix. | Use agy 1.1.15 to 1.6.1; newest measured 1.6.1. See [COMPATIBILITY.md](./COMPATIBILITY.md) for the per-version table. |
| A `vision` file does not exist.<br><br>Command: `node bin/antigravity.mjs vision Z:\missing.png --prompt probe`. | `antigravity:vision — image file not found: Z:\missing.png` Exit 1. | Correct the path and retry. |
| A `vision` file has an unsupported extension.<br><br>Command: `node bin/antigravity.mjs vision note.txt --prompt probe`. | `antigravity:vision — unsupported image extension ".txt": <path>\note.txt. Supported: .png, .jpg, .jpeg, .webp, .gif` Exit 1. The command checks the extension before it starts `agy`, so the run costs no tokens. | Use `.png`, `.jpg`, `.jpeg`, `.webp`, or `.gif`. |
| A `vision` file is over 10 MiB.<br><br>Command: `node bin/antigravity.mjs vision large.png --prompt probe` with an 11 MiB file. | `antigravity:vision — image too large (11534336 bytes > 10485760 byte cap): <path>\large.png` Exit 1. The command checks the size before it starts `agy`, so the run costs no tokens. | Reduce the file to 10 MiB or less. |
| `vision` receives `--add-dir`.<br><br>Command: `node bin/antigravity.mjs vision pixel.png --add-dir C:\scope`. | `antigravity:vision — unknown flag --add-dir; put prompt text after --` Exit 1. | Remove `--add-dir`. Name each image path on the command line. |
| `rescue` or `task` receives `--mode yolo`.<br><br>Commands: `node bin/antigravity.mjs rescue probe --mode yolo`; `node bin/antigravity.mjs task probe --mode yolo`. | `rescue`: `antigravity:rescue — invalid value for --mode: "yolo" (expected plan\|accept-edits)`<br><br>`task`: `antigravity:task — invalid value for --mode: "yolo" (expected plan\|accept-edits)`<br><br>Each command exits 1. | Use `--mode plan` or `--mode accept-edits`. |
| `result` receives an unknown job ID.<br><br>Command: `node bin/antigravity.mjs result unknown-job-id`. | `antigravity:result — No job found for "unknown-job-id". Run /antigravity:status to inspect active jobs.` Exit 1. | Run `status` and use a listed finished job ID. |
| `cancel` receives the ID of a finished job.<br><br>Command: `node bin/antigravity.mjs cancel a0a74eadce4a` after that job completed. | `antigravity:cancel — No active antigravity jobs to cancel.` Exit 1. | Use `result` to read the finished job. Cancel only a queued or running job. |
| `rescue` or `task` has a prompt that needs a shell command.<br><br>Command: `node bin/antigravity.mjs rescue "summarize this repository in one sentence"` on agy 1.3.1. | `antigravity:rescue — failed (failed).`<br><br>A later stderr line: `agent-runtime: command (RunCommand) for "Get-ChildItem -Force": Headless runs cannot grant "command"; the host must run this step itself.` Then a `resume with` line. Exit 1. With `--json`, the error code is `agy_denied`. | Headless agy denies the `command` tool, and the plugin never grants it. Run the command yourself, or let the host run it, and give the output to the model in the prompt. |
| A `vision` run fails with a 503 capacity error.<br><br>Command: `node bin/antigravity.mjs vision pixel.png --model gemini-3.6-flash-high` on agy 1.3.1, measured 2026-10-08. | After any model text on stderr: `antigravity:vision — failed (failed).`<br><br>A later stderr line: `agent-runtime: agy reported error: API error (attempt 1): UNAVAILABLE (code 503): No capacity available for model gemini-3.6-flash-high on the server`. Exit 1. With `--json`, `details.error.message` carries the reason. | The model has no capacity on the server side. Retry later, or pass another model with `--model`. `agy models` lists them. Without an explicit model or alias, `vision` looks up Neon medium and lets agy choose if it is unavailable. |
| `agy plugin install` reports that another process holds the plugin.<br><br>Command: `agy plugin install <dir>` on agy 1.3.1 or later. The agy 1.3.1 changelog describes this message. It was not seen in the isolated probes. | A message from agy that another Antigravity process still holds the plugin open. | Close the other process: another `agy` session, the Antigravity Hub, or the `remote-control` daemon. Then run the command again. If it still fails, use the uninstall-then-install recipe in [agy itself](#agy-itself). |
| `update --apply` runs with `ANTIGRAVITY_NO_UPDATE_CHECK=1`.<br><br>Command: `$env:ANTIGRAVITY_NO_UPDATE_CHECK='1'; node bin/antigravity.mjs update --apply`, with fake host binaries and a recording runner. | `agy: update check disabled (ANTIGRAVITY_NO_UPDATE_CHECK=1); no known "latest" version to pack, skipping this host.` Exit 1. Claude Code and Codex steps still run. | Allow the registry check before you apply an agy update. You can update the other detected hosts while the check stays disabled. |
| The npm registry is unreachable during `update`.<br><br>Command: `node bin/antigravity.mjs update`, with `fetch` forced to fail offline. | `- latest: unknown: could not reach the npm registry: probe offline` Exit 0. A failed check is a message, not a command error. | Check the network and run `update` again. You can still use the printed host instructions. |
| Codex reinstalled an old version.<br><br>Command: `node bin/antigravity.mjs update --apply`, with the `antigravity` marketplace registered from a local clone that is behind `main`. Measured on 2026-09-03 with 1.1.1: `plugin remove` and `plugin add` reinstalled 1.1.0. | `codex: the marketplace "antigravity" is a local clone at <path>. Pull that clone first; plugin add installs the version it holds. This command does not change it.`<br><br>After the install: `codex: installed 1.1.0`, then `codex: installed 1.1.0 does not match latest 1.1.2. Pull the marketplace clone, then run update --apply again.` Exit 0, because the commands themselves did not fail. | Run `git pull` in the named clone, then run `update --apply` again. `codex plugin marketplace list` prints the path. To leave local clones out of it, register the marketplace from GitHub instead. |
| Two copies of the test suite run at the same time on one machine.<br><br>Command: `node --test --experimental-test-module-mocks tests/*.test.mjs`. | A `job-lifecycle` test or one `denial-verbs` case can fail. Both suites share the fake `agy` template cache in the OS temporary directory. | Run the test suite alone in the foreground. |

### `agy` not found on WSL after a Windows install

The Windows Antigravity Desktop ships a symlink at `~/.local/bin/agy` that
points to the Windows binary and fails on WSL. Remove the symlink and run the
Linux installer instead:

```bash
rm -f ~/.local/bin/agy
curl -fsSL https://antigravity.google/cli/install.sh | bash
```

### `agy --print` blocks on first run

That is the OAuth flow. Open the URL printed on stdout in your browser, paste
the resulting code back in the terminal, and the prompt continues. Subsequent
calls reuse the cached token. The plugin's `/antigravity:setup` (or
`$antigravity setup` / `npx @southcarpet/antigravity-plugin setup`) wraps
this for you.

### `agy plugin install` syntax

Use `agy plugin install <path>` with the prepared `antigravity/` directory
from the [agy recipe](#agy-itself). Source-clone and raw-tarball installs do
not provide native commands on agy 1.4.0. There is no `agy plugin run`. After a plugin upgrade, run
`agy plugin uninstall antigravity` and then `agy plugin install <path>`
again with a fresh copy, so the TUI copy matches; otherwise
`/antigravity:<verb>` keeps the previous wrappers.

## Media smoke

Run `node bin/antigravity.mjs media ./speech.wav --expect pineapple --json`. No vision registration is needed. YouTube needs yt-dlp on PATH and ffmpeg for merged video. Install with `winget install yt-dlp.yt-dlp` or `py -m pip install --user yt-dlp`. Check `doctor --json` for both tools.
