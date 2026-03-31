import chalk from 'chalk';
import ora from 'ora';
import Table from 'cli-table3';
import type { AggregatedReview, BugfixResult, TestResult, AgentTask } from '../agents/types.js';
import type { ProgressCallback, ProgressEvent } from '../agents/runner.js';

export function createProgressTracker(tasks: AgentTask[]): { onProgress: ProgressCallback } {
  const spinners = new Map<string, ReturnType<typeof ora>>();

  for (const task of tasks) {
    spinners.set(task.id, ora({ text: `${task.label}: waiting...`, prefixText: '  ' }).start());
  }

  return {
    onProgress(taskId: string, event: ProgressEvent) {
      const spinner = spinners.get(taskId);
      if (!spinner) return;

      const label = spinner.text.split(':')[0];

      switch (event.type) {
        case 'started':
          spinner.text = `${label}: running...`;
          break;
        case 'tool_use':
          spinner.text = `${label}: using ${event.toolName}`;
          break;
        case 'completed':
          spinner.succeed(`${label}: done ($${event.costUsd.toFixed(3)})`);
          break;
        case 'error':
          spinner.fail(`${label}: ${event.message}`);
          break;
      }
    },
  };
}

function severityBadge(severity: string): string {
  const colors: Record<string, (s: string) => string> = {
    critical: chalk.bgRed.white,
    high: chalk.red,
    medium: chalk.yellow,
    low: chalk.blue,
    info: chalk.dim,
  };
  return (colors[severity] ?? chalk.white)(severity.toUpperCase());
}

export function printReviewResults(review: AggregatedReview): void {
  console.log('\n' + chalk.bold.underline('PR Review Summary'));
  console.log(chalk.dim(`Total cost: $${review.totalCostUsd.toFixed(3)}`));
  console.log();

  const verdictColor = {
    approve: chalk.green,
    request_changes: chalk.red,
    comment: chalk.yellow,
  }[review.overallVerdict];
  console.log(`Verdict: ${verdictColor(review.overallVerdict.toUpperCase())}`);
  console.log();
  console.log(review.executiveSummary);
  console.log();

  if (review.criticalFindings.length > 0) {
    console.log(chalk.red.bold(`Critical Findings (${review.criticalFindings.length}):`));
    const table = new Table({
      head: ['Severity', 'Category', 'File', 'Description'],
      colWidths: [12, 20, 30, 50],
      wordWrap: true,
    });
    for (const f of review.criticalFindings) {
      table.push([
        severityBadge(f.severity),
        f.category,
        f.file + (f.line ? `:${f.line}` : ''),
        f.description,
      ]);
    }
    console.log(table.toString());
  }

  console.log(`\nTotal findings: ${review.totalFindings}`);
}

export function printBugfixResults(results: BugfixResult[], totalCost: number): void {
  console.log('\n' + chalk.bold.underline('Bugfix Results'));
  console.log(chalk.dim(`Total cost: $${totalCost.toFixed(3)}`));
  console.log();

  const table = new Table({
    head: ['Issue', 'Status', 'Branch', 'Cost', 'Summary'],
    colWidths: [10, 10, 25, 10, 50],
    wordWrap: true,
  });

  for (const r of results) {
    const statusColor =
      r.status === 'fixed' ? chalk.green : r.status === 'partial' ? chalk.yellow : chalk.red;
    table.push([
      r.issueRef,
      statusColor(r.status),
      r.branchName,
      `$${r.costUsd.toFixed(3)}`,
      r.summary.slice(0, 200),
    ]);
  }

  console.log(table.toString());
}

export function printTestResults(results: TestResult[], totalCost: number): void {
  console.log('\n' + chalk.bold.underline('Test Generation Results'));
  console.log(chalk.dim(`Total cost: $${totalCost.toFixed(3)}`));
  console.log();

  const table = new Table({
    head: ['Source File', 'Test File', 'Status', 'Tests', 'Cost', 'Summary'],
    colWidths: [25, 25, 10, 8, 10, 30],
    wordWrap: true,
  });

  for (const r of results) {
    const statusColor = r.status === 'written' ? chalk.green : chalk.red;
    table.push([
      r.sourceFile,
      r.testFile,
      statusColor(r.status),
      String(r.testsCount),
      `$${r.costUsd.toFixed(3)}`,
      r.summary.slice(0, 100),
    ]);
  }

  console.log(table.toString());
}
