import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { basename, dirname } from 'node:path';
import type { TestOptions } from '../config/types.js';
import type { AgentTask, TestResult } from '../agents/types.js';
import { runParallel } from '../agents/orchestrator.js';
import { createWorktree, removeWorktree } from '../github/worktree.js';
import { createPullRequest, resolveRepoCwd } from '../github/pr.js';
import { testWriterPrompt } from '../agents/prompts/test-writer.js';
import { printTestResults, createProgressTracker } from '../output/terminal.js';
import { log } from '../utils/logger.js';

const exec = promisify(execFile);

// ── Framework detection ──

interface FrameworkInfo {
  name: string;
  testCommand: string;
}

const FRAMEWORK_SIGNALS: Array<{
  name: string;
  testCommand: string;
  configPatterns: string[];
  packageKeys: string[];
}> = [
  {
    name: 'vitest',
    testCommand: 'npx vitest run',
    configPatterns: ['vitest.config.*', 'vite.config.*'],
    packageKeys: ['vitest'],
  },
  {
    name: 'jest',
    testCommand: 'npx jest',
    configPatterns: ['jest.config.*', '.jestrc*'],
    packageKeys: ['jest', 'ts-jest', '@jest/core'],
  },
  {
    name: 'mocha',
    testCommand: 'npx mocha',
    configPatterns: ['.mocharc.*'],
    packageKeys: ['mocha'],
  },
  {
    name: 'pytest',
    testCommand: 'python -m pytest',
    configPatterns: ['pytest.ini', 'pyproject.toml', 'setup.cfg'],
    packageKeys: [],
  },
  {
    name: 'go test',
    testCommand: 'go test ./...',
    configPatterns: ['go.mod'],
    packageKeys: [],
  },
];

async function detectFramework(cwd: string): Promise<FrameworkInfo> {
  // Check package.json dependencies
  try {
    const { stdout } = await exec('cat', ['package.json'], { cwd });
    const pkg = JSON.parse(stdout);
    const allDeps = {
      ...pkg.dependencies,
      ...pkg.devDependencies,
    };

    for (const signal of FRAMEWORK_SIGNALS) {
      for (const key of signal.packageKeys) {
        if (allDeps[key]) {
          return { name: signal.name, testCommand: signal.testCommand };
        }
      }
    }
  } catch {
    // No package.json — try config file detection
  }

  // Check for config files
  for (const signal of FRAMEWORK_SIGNALS) {
    for (const pattern of signal.configPatterns) {
      try {
        const { stdout } = await exec('ls', [pattern], { cwd });
        if (stdout.trim()) {
          return { name: signal.name, testCommand: signal.testCommand };
        }
      } catch {
        // Not found, continue
      }
    }
  }

  return { name: 'unknown', testCommand: 'npm test' };
}

// ── Resolve source files, filtering out existing test files ──

async function resolveSourceFiles(patterns: string[], cwd: string): Promise<string[]> {
  const files: string[] = [];

  for (const pattern of patterns) {
    // Use git ls-files to respect .gitignore
    try {
      const { stdout } = await exec('git', ['ls-files', '--cached', '--others', '--exclude-standard', pattern], { cwd });
      for (const f of stdout.trim().split('\n').filter(Boolean)) {
        files.push(f);
      }
    } catch {
      // Fallback: treat as literal path
      files.push(pattern);
    }
  }

  // Filter out test files and non-source files
  const testPatterns = /\.(test|spec)\.[^.]+$|__tests__|test_.*\.py$|_test\.go$/;
  const sourcePatterns = /\.(ts|tsx|js|jsx|py|go|rs|java|rb)$/;

  return [...new Set(files)]
    .filter((f) => sourcePatterns.test(f) && !testPatterns.test(f));
}

// ── Find existing test patterns in the repo for context ──

async function findExistingTestPatterns(cwd: string): Promise<string> {
  const lines: string[] = [];

  try {
    const { stdout } = await exec(
      'git',
      ['ls-files', '--cached', '--others', '--exclude-standard'],
      { cwd },
    );
    const testFiles = stdout
      .trim()
      .split('\n')
      .filter((f) => /\.(test|spec)\.[^.]+$|__tests__|test_.*\.py$|_test\.go$/.test(f))
      .slice(0, 10);

    if (testFiles.length > 0) {
      lines.push(`Existing test files (sample): ${testFiles.join(', ')}`);
      lines.push(`Test file naming convention: ${basename(testFiles[0])}`);
      lines.push(`Test directory: ${dirname(testFiles[0])}`);
    } else {
      lines.push('No existing test files found. Use standard conventions for this language.');
    }
  } catch {
    lines.push('Could not scan for existing tests.');
  }

  return lines.join('\n');
}

// ── Main command ──

export async function testCommand(filePatterns: string[], options: TestOptions): Promise<void> {
  const mainCwd = await resolveRepoCwd(options.repo);

  // Detect or use provided framework
  const framework = options.framework
    ? { name: options.framework, testCommand: `npx ${options.framework}` }
    : await detectFramework(mainCwd);
  log('info', `Detected test framework: ${framework.name} (${framework.testCommand})`);

  // Resolve source files from globs
  const sourceFiles = await resolveSourceFiles(filePatterns, mainCwd);
  if (sourceFiles.length === 0) {
    console.error('No source files matched the provided patterns.');
    process.exit(1);
  }
  log('info', `Found ${sourceFiles.length} source file(s) to generate tests for`);

  // Find existing test patterns for prompt context
  const existingPatterns = await findExistingTestPatterns(mainCwd);

  // Create worktree(s)
  const branchName = `${options.branchPrefix}${Date.now()}`;

  if (options.isolate) {
    // Each agent gets its own worktree — full isolation, runs in parallel
    const worktrees = await Promise.all(
      sourceFiles.map(async (file, i) => {
        const wtBranch = `${branchName}-${i}`;
        log('info', `Creating isolated worktree for ${file}...`);
        const path = await createWorktree(mainCwd, wtBranch, options.baseBranch);
        return { file, worktreePath: path, branchName: wtBranch };
      }),
    );

    // Build one agent task per file, each in its own worktree
    const tasks: AgentTask[] = worktrees.map(({ file, worktreePath }) => ({
      id: `test-${file.replace(/\//g, '-')}`,
      label: `tests for ${file}`,
      prompt: testWriterPrompt(file, framework.name, existingPatterns),
      cwd: worktreePath,
      model: options.model,
      maxTurns: options.maxTurns,
      maxBudgetUsd: options.maxBudget,
      tools: ['Read', 'Grep', 'Glob', 'Bash', 'Edit', 'Write'],
    }));

    // Run ALL agents in parallel
    log('info', `Launching ${tasks.length} test agents in parallel (isolated worktrees)...`);
    const progressTracker = createProgressTracker(tasks);
    const result = await runParallel({
      tasks,
      totalBudgetUsd: options.totalBudget,
      onProgress: progressTracker.onProgress,
    });

    // Collect results and optionally create PRs — each worktree is independent
    const testResults: TestResult[] = [];

    // Create PRs in parallel too — each worktree has its own branch
    const prPromises = worktrees.map(async (wt, i) => {
      const outcome = result.outcomes[i];
      const testResult: TestResult = {
        sourceFile: wt.file,
        testFile: outcome.result?.match(/test file[:\s]+(\S+)/i)?.[1] ?? 'unknown',
        status: outcome.success ? 'written' : 'failed',
        testsCount: 0,
        summary: outcome.result ?? outcome.errors.join('; '),
        costUsd: outcome.costUsd,
      };

      if (outcome.success && options.runTests && !options.dryRun) {
        try {
          await exec('bash', ['-c', framework.testCommand], {
            cwd: wt.worktreePath,
            timeout: 120_000,
          });
        } catch (err) {
          testResult.summary += '\n(tests failed after generation)';
        }
      }

      if (outcome.success && options.createPr && !options.dryRun) {
        try {
          const prUrl = await createPullRequest({
            branchName: wt.branchName,
            baseBranch: options.baseBranch,
            title: `test: add tests for ${wt.file}`,
            body: `## AI-Generated Tests for \`${wt.file}\`\n\n${outcome.result}\n\n---\n_Generated by claude-pr-ops_`,
            draft: options.draft,
            repo: options.repo,
            cwd: wt.worktreePath,
          });
          log('info', `Created PR: ${prUrl}`);
        } catch (err) {
          testResult.summary += `\n\nPR creation failed: ${err}`;
        }
      }

      return testResult;
    });

    testResults.push(...(await Promise.all(prPromises)));

    // Cleanup worktrees in parallel
    if (!options.dryRun) {
      await Promise.all(
        worktrees.map(({ worktreePath }) =>
          removeWorktree(mainCwd, worktreePath).catch(() => {}),
        ),
      );
    }

    // Output
    if (options.outputJson) {
      console.log(
        JSON.stringify({ results: testResults, totalCostUsd: result.totalCostUsd }, null, 2),
      );
    } else {
      printTestResults(testResults, result.totalCostUsd);
    }
  } else {
    // Shared worktree — all agents write into the same worktree
    log('info', `Creating shared worktree ${branchName}...`);
    const worktreePath = await createWorktree(mainCwd, branchName, options.baseBranch);

    // Build one agent task per file, all sharing the same worktree cwd
    const tasks: AgentTask[] = sourceFiles.map((file) => ({
      id: `test-${file.replace(/\//g, '-')}`,
      label: `tests for ${file}`,
      prompt: testWriterPrompt(file, framework.name, existingPatterns),
      cwd: worktreePath,
      model: options.model,
      maxTurns: options.maxTurns,
      maxBudgetUsd: options.maxBudget,
      tools: ['Read', 'Grep', 'Glob', 'Bash', 'Edit', 'Write'],
    }));

    // Run ALL agents in parallel — they write different test files in the same worktree
    log('info', `Launching ${tasks.length} test agents in parallel (shared worktree)...`);
    const progressTracker = createProgressTracker(tasks);
    const result = await runParallel({
      tasks,
      totalBudgetUsd: options.totalBudget,
      onProgress: progressTracker.onProgress,
    });

    // Collect results
    const testResults: TestResult[] = result.outcomes.map((outcome, i) => ({
      sourceFile: sourceFiles[i],
      testFile: outcome.result?.match(/test file[:\s]+(\S+)/i)?.[1] ?? 'unknown',
      status: outcome.success ? 'written' : 'failed',
      testsCount: 0,
      summary: outcome.result ?? outcome.errors.join('; '),
      costUsd: outcome.costUsd,
    }));

    // Run test suite once for the whole worktree
    if (options.runTests && !options.dryRun) {
      log('info', `Running test suite: ${framework.testCommand}`);
      try {
        const { stdout } = await exec('bash', ['-c', framework.testCommand], {
          cwd: worktreePath,
          timeout: 120_000,
        });
        log('info', 'Test suite passed');
        console.log(stdout);
      } catch (err) {
        log('warn', 'Test suite had failures after generation');
      }
    }

    // Commit all and create single PR
    if (options.createPr && !options.dryRun) {
      try {
        await exec('git', ['add', '-A'], { cwd: worktreePath });
        await exec('git', ['commit', '-m', 'test: add AI-generated tests'], {
          cwd: worktreePath,
        });
        const prUrl = await createPullRequest({
          branchName,
          baseBranch: options.baseBranch,
          title: `test: add tests for ${sourceFiles.length} file(s)`,
          body: `## AI-Generated Tests\n\n${testResults.filter((r) => r.status === 'written').map((r) => `- \`${r.sourceFile}\``).join('\n')}\n\n---\n_Generated by claude-pr-ops_`,
          draft: options.draft,
          repo: options.repo,
          cwd: worktreePath,
        });
        log('info', `Created PR: ${prUrl}`);
      } catch (err) {
        log('error', `PR creation failed: ${err}`);
      }
    }

    // Cleanup
    if (!options.dryRun) {
      await removeWorktree(mainCwd, worktreePath).catch(() => {});
    }

    // Output
    if (options.outputJson) {
      console.log(
        JSON.stringify({ results: testResults, totalCostUsd: result.totalCostUsd }, null, 2),
      );
    } else {
      printTestResults(testResults, result.totalCostUsd);
    }
  }
}
