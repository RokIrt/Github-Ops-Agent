import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join } from 'node:path';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';

const exec = promisify(execFile);

export async function createWorktree(
  mainRepoPath: string,
  branchName: string,
  baseBranch: string,
): Promise<string> {
  const worktreeBase = await mkdtemp(join(tmpdir(), 'claude-pr-ops-'));
  const worktreePath = join(worktreeBase, branchName.replace(/\//g, '-'));

  await exec('git', ['fetch', 'origin', baseBranch], { cwd: mainRepoPath });

  await exec(
    'git',
    ['worktree', 'add', '-b', branchName, worktreePath, `origin/${baseBranch}`],
    { cwd: mainRepoPath },
  );

  return worktreePath;
}

export async function removeWorktree(
  mainRepoPath: string,
  worktreePath: string,
): Promise<void> {
  await exec('git', ['worktree', 'remove', '--force', worktreePath], {
    cwd: mainRepoPath,
  });
}
