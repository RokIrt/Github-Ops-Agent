import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { PrInfo } from './types.js';

const exec = promisify(execFile);

export async function fetchPrInfo(prRef: string, repo?: string): Promise<PrInfo> {
  const args = ['pr', 'view', prRef, '--json', 'number,title,body,headRefName,baseRefName,url'];
  if (repo) args.push('-R', repo);
  const { stdout } = await exec('gh', args);
  const data = JSON.parse(stdout);
  return {
    number: data.number,
    title: data.title,
    body: data.body,
    headRef: data.headRefName,
    baseRef: data.baseRefName,
    url: data.url,
  };
}

export async function fetchPrDiff(prRef: string, repo?: string): Promise<string> {
  const args = ['pr', 'diff', prRef];
  if (repo) args.push('-R', repo);
  const { stdout } = await exec('gh', args);
  return stdout;
}

export async function postPrComment(
  prRef: string,
  body: string,
  repo?: string,
): Promise<void> {
  const args = ['pr', 'comment', prRef, '--body', body];
  if (repo) args.push('-R', repo);
  await exec('gh', args);
}

export async function submitPrReview(
  prRef: string,
  body: string,
  event: 'APPROVE' | 'REQUEST_CHANGES' | 'COMMENT',
  repo?: string,
): Promise<void> {
  const eventFlag = {
    APPROVE: '--approve',
    REQUEST_CHANGES: '--request-changes',
    COMMENT: '--comment',
  }[event];
  const args = ['pr', 'review', prRef, eventFlag, '--body', body];
  if (repo) args.push('-R', repo);
  await exec('gh', args);
}

export async function createPullRequest(options: {
  branchName: string;
  baseBranch: string;
  title: string;
  body: string;
  draft: boolean;
  repo?: string;
  cwd: string;
}): Promise<string> {
  await exec('git', ['push', '-u', 'origin', options.branchName], { cwd: options.cwd });

  const args = [
    'pr',
    'create',
    '--head',
    options.branchName,
    '--base',
    options.baseBranch,
    '--title',
    options.title,
    '--body',
    options.body,
  ];
  if (options.draft) args.push('--draft');
  if (options.repo) args.push('-R', options.repo);

  const { stdout } = await exec('gh', args, { cwd: options.cwd });
  return stdout.trim();
}

export async function resolveRepoCwd(repo?: string): Promise<string> {
  if (repo) {
    // If explicit repo given, assume user is in the repo directory
  }
  const { stdout } = await exec('git', ['rev-parse', '--show-toplevel']);
  return stdout.trim();
}

export async function getRepoInfo(cwd: string): Promise<string> {
  const { stdout: remote } = await exec('git', ['remote', 'get-url', 'origin'], { cwd });
  const { stdout: branch } = await exec('git', ['branch', '--show-current'], { cwd });
  return `Repository: ${remote.trim()}\nCurrent branch: ${branch.trim()}`;
}
