import type { ReviewOptions } from '../config/types.js';
import type { SpecialistReviewResult, AggregatedReview, AgentTask } from '../agents/types.js';
import { specialistReviewSchema, aggregatedReviewSchema } from '../agents/types.js';
import { runParallel } from '../agents/orchestrator.js';
import { runAgent } from '../agents/runner.js';
import { fetchPrDiff, fetchPrInfo, postPrComment, submitPrReview, resolveRepoCwd } from '../github/pr.js';
import { securityReviewPrompt } from '../agents/prompts/security.js';
import { performanceReviewPrompt } from '../agents/prompts/performance.js';
import { testCoverageReviewPrompt } from '../agents/prompts/test-coverage.js';
import { codeQualityReviewPrompt } from '../agents/prompts/code-quality.js';
import { aggregatorPrompt } from '../agents/prompts/aggregator.js';
import { printReviewResults, createProgressTracker } from '../output/terminal.js';
import { formatReviewAsMarkdown } from '../output/markdown.js';
import { log } from '../utils/logger.js';

const SPECIALIST_PROMPT_MAP: Record<string, (diff: string, title: string) => string> = {
  security: securityReviewPrompt,
  performance: performanceReviewPrompt,
  'test-coverage': testCoverageReviewPrompt,
  'code-quality': codeQualityReviewPrompt,
};

export async function reviewCommand(prRef: string, options: ReviewOptions): Promise<void> {
  const cwd = await resolveRepoCwd(options.repo);
  log('info', `Reviewing PR ${prRef} in ${cwd}`);

  const prInfo = await fetchPrInfo(prRef, options.repo);
  const prDiff = await fetchPrDiff(prRef, options.repo);
  log('info', `PR: "${prInfo.title}" (${prDiff.length} chars of diff)`);

  // Build specialist agent tasks
  const specialists = options.specialists.split(',').map((s) => s.trim());
  const tasks: AgentTask[] = specialists.map((specialist) => {
    const promptFn = SPECIALIST_PROMPT_MAP[specialist];
    if (!promptFn) {
      throw new Error(`Unknown specialist: ${specialist}. Available: ${Object.keys(SPECIALIST_PROMPT_MAP).join(', ')}`);
    }
    return {
      id: `review-${specialist}`,
      label: `${specialist} review`,
      prompt: promptFn(prDiff, prInfo.title),
      cwd,
      model: options.model,
      maxTurns: options.maxTurns,
      maxBudgetUsd: options.maxBudget,
      outputFormat: { type: 'json_schema' as const, schema: specialistReviewSchema as Record<string, unknown> },
      tools: ['Read', 'Grep', 'Glob'],
    };
  });

  // Run specialists in parallel
  log('info', `Launching ${tasks.length} specialist agents in parallel...`);
  const progressTracker = createProgressTracker(tasks);
  const orchestrationResult = await runParallel({
    tasks,
    totalBudgetUsd: options.totalBudget,
    onProgress: progressTracker.onProgress,
  });

  // Parse structured outputs
  const specialistResults: SpecialistReviewResult[] = orchestrationResult.outcomes
    .filter((o) => o.success && o.structuredOutput)
    .map((o) => o.structuredOutput as SpecialistReviewResult);

  // Run aggregator
  log('info', 'Running aggregator agent...');
  const aggregatorResult = await runAgent({
    id: 'aggregator',
    label: 'result aggregation',
    prompt: aggregatorPrompt(JSON.stringify(specialistResults, null, 2)),
    cwd,
    model: options.aggregatorModel ?? options.model,
    maxTurns: 5,
    maxBudgetUsd: 0.5,
    outputFormat: { type: 'json_schema', schema: aggregatedReviewSchema as Record<string, unknown> },
    tools: [],
  });

  const aggregatedOutput = (aggregatorResult.structuredOutput ?? {}) as Partial<AggregatedReview>;
  const aggregated: AggregatedReview = {
    specialists: specialistResults,
    overallVerdict: aggregatedOutput.overallVerdict ?? 'comment',
    executiveSummary: aggregatedOutput.executiveSummary ?? 'Review completed.',
    criticalFindings: aggregatedOutput.criticalFindings ?? [],
    totalFindings: aggregatedOutput.totalFindings ?? 0,
    totalCostUsd: orchestrationResult.totalCostUsd + aggregatorResult.costUsd,
  };

  // Output
  if (options.outputJson) {
    console.log(JSON.stringify(aggregated, null, 2));
  } else {
    printReviewResults(aggregated);
  }

  // Post to GitHub
  if (!options.dryRun) {
    const markdown = formatReviewAsMarkdown(aggregated);

    if (options.postComment) {
      log('info', 'Posting PR comment...');
      await postPrComment(prRef, markdown, options.repo);
    }
    if (options.postReview) {
      const event =
        aggregated.overallVerdict === 'approve' && options.approve
          ? ('APPROVE' as const)
          : aggregated.overallVerdict === 'request_changes' && options.requestChanges
            ? ('REQUEST_CHANGES' as const)
            : ('COMMENT' as const);
      log('info', `Submitting PR review (${event})...`);
      await submitPrReview(prRef, markdown, event, options.repo);
    }
  }
}
