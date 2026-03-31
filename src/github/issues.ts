import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { IssueInfo } from './types.js';

const exec = promisify(execFile);

export async function fetchIssueInfo(
  issueRef: string,
  repo?: string,
): Promise<IssueInfo> {
  const isNumeric = /^#?\d+$/.test(issueRef);

  if (isNumeric) {
    const num = issueRef.replace('#', '');
    const args = ['issue', 'view', num, '--json', 'number,title,body,labels,url'];
    if (repo) args.push('-R', repo);
    const { stdout } = await exec('gh', args);
    const data = JSON.parse(stdout);
    return {
      number: data.number,
      title: data.title,
      body: data.body,
      labels: data.labels.map((l: { name: string }) => l.name),
      url: data.url,
    };
  }

  if (issueRef.startsWith('http')) {
    const match = issueRef.match(/github\.com\/([^/]+\/[^/]+)\/issues\/(\d+)/);
    if (match) {
      const [, repoSlug, num] = match;
      const args = [
        'issue',
        'view',
        num,
        '--json',
        'number,title,body,labels,url',
        '-R',
        repoSlug,
      ];
      const { stdout } = await exec('gh', args);
      const data = JSON.parse(stdout);
      return {
        number: data.number,
        title: data.title,
        body: data.body,
        labels: data.labels.map((l: { name: string }) => l.name),
        url: data.url,
      };
    }
  }

  // Free-text description: create a synthetic issue
  return {
    number: 0,
    title: issueRef.slice(0, 80),
    body: issueRef,
    labels: [],
    url: '',
  };
}
