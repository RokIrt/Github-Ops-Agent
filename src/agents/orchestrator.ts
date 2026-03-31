import type { AgentTask, AgentOutcome } from './types.js';
import { runAgent, type ProgressCallback } from './runner.js';

export interface OrchestrationOptions {
  tasks: AgentTask[];
  totalBudgetUsd: number;
  onProgress?: ProgressCallback;
}

export interface OrchestrationResult {
  outcomes: AgentOutcome[];
  totalCostUsd: number;
  totalDurationMs: number;
  budgetExceeded: boolean;
}

export async function runParallel(
  options: OrchestrationOptions,
): Promise<OrchestrationResult> {
  const { tasks, totalBudgetUsd, onProgress } = options;
  const startTime = Date.now();

  const promises = tasks.map(async (task): Promise<AgentOutcome> => {
    try {
      return await runAgent(task, onProgress);
    } catch (error) {
      return {
        taskId: task.id,
        label: task.label,
        success: false,
        result: null,
        structuredOutput: null,
        costUsd: 0,
        durationMs: 0,
        numTurns: 0,
        errors: [error instanceof Error ? error.message : String(error)],
      };
    }
  });

  const outcomes = await Promise.all(promises);
  const totalCostUsd = outcomes.reduce((sum, o) => sum + o.costUsd, 0);

  return {
    outcomes,
    totalCostUsd,
    totalDurationMs: Date.now() - startTime,
    budgetExceeded: totalCostUsd > totalBudgetUsd,
  };
}
