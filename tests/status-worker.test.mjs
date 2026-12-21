import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createTrackedJob, patchJob } from '../scripts/lib/job-helpers.mjs';

// A worker killed externally cannot write its own terminal state.
test('status --wait reports a killed worker before the job timeout', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'agy-wait-'));
  const saved = process.env.CLAUDE_PLUGIN_DATA;
  process.env.CLAUDE_PLUGIN_DATA = root;
  t.after(() => {
    if (saved === undefined) delete process.env.CLAUDE_PLUGIN_DATA;
    else process.env.CLAUDE_PLUGIN_DATA = saved;
    rmSync(root, { recursive: true, force: true });
  });
  const job = await createTrackedJob({ workspaceRoot: root, kind: 'task', title: 'lost' });
  const worker = spawn(process.execPath, ['-e', 'setTimeout(() => process.exit(), 30000)'], {
    windowsHide: true, stdio: 'ignore',
  });
  await once(worker, 'spawn');
  const exited = once(worker, 'exit');
  try {
    await patchJob(root, job.id, { status: 'running', workerPid: worker.pid });
  } finally {
    worker.kill('SIGKILL');
    await exited;
  }
  const cli = fileURLToPath(new URL('../bin/antigravity.mjs', import.meta.url));
  const result = spawnSync(process.execPath, [cli, 'status', job.id, '--wait', '--exit-status',
    '--timeout-ms', '60000', '--json'], { cwd: root, timeout: 10000, encoding: 'utf8' });
  assert.ifError(result.error);
  assert.equal(result.status, 1, result.stderr);
  const { details } = JSON.parse(result.stdout);
  assert.equal(details.job.healthStatus, 'worker_missing');
  assert.match(details.job.errorMessage, /no longer running/);
});
