#!/usr/bin/env node
import { program } from 'commander';
import { validateEnvironment } from './config/env.js';
import { DEFAULTS } from './config/defaults.js';
import { setLogLevel } from './utils/logger.js';
import { reviewCommand } from './commands/review.js';
import { bugfixCommand } from './commands/bugfix.js';
import { testCommand } from './commands/test.js';

program
  .name('claude-pr-ops')
  .description('Parallel AI agent orchestrator for PR reviews, bugfixes, and test generation')
  .version('0.1.0');

program
  .command('review')
  .description('Run parallel specialist agents to review a PR')
  .argument('<pr>', 'PR URL or number')
  .option('-r, --repo <owner/repo>', 'Repository (inferred from git remote if omitted)')
  .option(
    '-s, --specialists <list>',
    'Comma-separated specialist list',
    DEFAULTS.review.specialists,
  )
  .option('-m, --model <model>', 'Model for specialist agents', DEFAULTS.review.model)
  .option('--aggregator-model <model>', 'Model for the aggregator agent')
  .option('--max-turns <n>', 'Max turns per specialist agent', String(DEFAULTS.review.maxTurns))
  .option(
    '--max-budget <usd>',
    'Max budget per specialist agent in USD',
    String(DEFAULTS.review.maxBudgetPerAgent),
  )
  .option(
    '--total-budget <usd>',
    'Total budget across all agents',
    String(DEFAULTS.review.totalBudget),
  )
  .option('--post-review', 'Post as a GitHub PR review', DEFAULTS.review.postReview)
  .option('--post-comment', 'Post as a GitHub PR comment', DEFAULTS.review.postComment)
  .option('--approve', 'Submit as approve if no critical findings', false)
  .option('--request-changes', 'Submit as request changes if critical findings', false)
  .option('--output-json', 'Print raw JSON results', false)
  .option('--dry-run', 'Run agents but do not interact with GitHub', false)
  .option('-v, --verbose', 'Show detailed agent progress', false)
  .action(async (pr, opts) => {
    validateEnvironment();
    if (opts.verbose) setLogLevel('debug');
    await reviewCommand(pr, {
      repo: opts.repo,
      specialists: opts.specialists,
      model: opts.model,
      aggregatorModel: opts.aggregatorModel,
      maxTurns: Number(opts.maxTurns),
      maxBudget: Number(opts.maxBudget),
      totalBudget: Number(opts.totalBudget),
      postReview: opts.postReview,
      postComment: opts.postComment,
      approve: opts.approve,
      requestChanges: opts.requestChanges,
      outputJson: opts.outputJson,
      dryRun: opts.dryRun,
      verbose: opts.verbose,
    });
  });

program
  .command('bugfix')
  .description('Run parallel agents to fix bugs in isolated worktrees')
  .argument('<issues...>', 'Issue URLs, numbers, or descriptions')
  .option('-r, --repo <owner/repo>', 'Repository (inferred from git remote if omitted)')
  .option(
    '-b, --base-branch <branch>',
    'Base branch for worktrees',
    DEFAULTS.bugfix.baseBranch,
  )
  .option('-m, --model <model>', 'Model for bugfix agents', DEFAULTS.bugfix.model)
  .option('--max-turns <n>', 'Max turns per bugfix agent', String(DEFAULTS.bugfix.maxTurns))
  .option(
    '--max-budget <usd>',
    'Max budget per bugfix agent in USD',
    String(DEFAULTS.bugfix.maxBudgetPerAgent),
  )
  .option(
    '--total-budget <usd>',
    'Total budget across all agents',
    String(DEFAULTS.bugfix.totalBudget),
  )
  .option('--create-prs', 'Create PRs for completed fixes', false)
  .option('--draft', 'Create PRs as drafts', DEFAULTS.bugfix.draft)
  .option('--branch-prefix <prefix>', 'Branch name prefix', DEFAULTS.bugfix.branchPrefix)
  .option(
    '--cleanup-worktrees',
    'Remove worktrees after PR creation',
    DEFAULTS.bugfix.cleanupWorktrees,
  )
  .option('--output-json', 'Print raw JSON results', false)
  .option('--dry-run', 'Run agents but skip PR creation', false)
  .option('-v, --verbose', 'Show detailed agent progress', false)
  .action(async (issues, opts) => {
    validateEnvironment();
    if (opts.verbose) setLogLevel('debug');
    await bugfixCommand(issues, {
      repo: opts.repo,
      baseBranch: opts.baseBranch,
      model: opts.model,
      maxTurns: Number(opts.maxTurns),
      maxBudget: Number(opts.maxBudget),
      totalBudget: Number(opts.totalBudget),
      createPrs: opts.createPrs,
      draft: opts.draft,
      branchPrefix: opts.branchPrefix,
      cleanupWorktrees: opts.cleanupWorktrees,
      outputJson: opts.outputJson,
      dryRun: opts.dryRun,
      verbose: opts.verbose,
    });
  });

program
  .command('test')
  .description('Run parallel agents to generate tests for source files')
  .argument('<files...>', 'Source file paths or glob patterns')
  .option('-r, --repo <owner/repo>', 'Repository (inferred from git remote if omitted)')
  .option('-b, --base-branch <branch>', 'Base branch', DEFAULTS.test.baseBranch)
  .option('-m, --model <model>', 'Model for test agents', DEFAULTS.test.model)
  .option('--framework <name>', 'Test framework (auto-detected if omitted)')
  .option('--max-turns <n>', 'Max turns per agent', String(DEFAULTS.test.maxTurns))
  .option(
    '--max-budget <usd>',
    'Max budget per agent in USD',
    String(DEFAULTS.test.maxBudgetPerAgent),
  )
  .option(
    '--total-budget <usd>',
    'Total budget across all agents',
    String(DEFAULTS.test.totalBudget),
  )
  .option('--isolate', 'Use separate worktrees per agent', false)
  .option('--create-pr', 'Create a PR with generated tests', false)
  .option('--draft', 'Create PR as draft', DEFAULTS.test.draft)
  .option('--branch-prefix <prefix>', 'Branch name prefix', DEFAULTS.test.branchPrefix)
  .option('--run-tests', 'Run test suite after writing', DEFAULTS.test.runTests)
  .option('--output-json', 'Print raw JSON results', false)
  .option('--dry-run', 'Skip PR creation and git operations', false)
  .option('-v, --verbose', 'Show detailed agent progress', false)
  .action(async (files, opts) => {
    validateEnvironment();
    if (opts.verbose) setLogLevel('debug');
    await testCommand(files, {
      repo: opts.repo,
      baseBranch: opts.baseBranch,
      model: opts.model,
      framework: opts.framework,
      maxTurns: Number(opts.maxTurns),
      maxBudget: Number(opts.maxBudget),
      totalBudget: Number(opts.totalBudget),
      isolate: opts.isolate,
      createPr: opts.createPr,
      draft: opts.draft,
      branchPrefix: opts.branchPrefix,
      runTests: opts.runTests,
      outputJson: opts.outputJson,
      dryRun: opts.dryRun,
      verbose: opts.verbose,
    });
  });

program.parse();
