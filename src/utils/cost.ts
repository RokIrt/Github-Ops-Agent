import type { AgentOutcome } from '../agents/types.js';

export interface CostSummary {
  perAgent: Array<{ id: string; label: string; costUsd: number; durationMs: number }>;
  totalCostUsd: number;
  totalDurationMs: number;
  budgetLimit: number;
  budgetRemaining: number;
  budgetExceeded: boolean;
}

export function summarizeCosts(
  outcomes: AgentOutcome[],
  totalBudget: number,
  wallclockMs: number,
): CostSummary {
  const totalCostUsd = outcomes.reduce((sum, o) => sum + o.costUsd, 0);
  return {
    perAgent: outcomes.map((o) => ({
      id: o.taskId,
      label: o.label,
      costUsd: o.costUsd,
      durationMs: o.durationMs,
    })),
    totalCostUsd,
    totalDurationMs: wallclockMs,
    budgetLimit: totalBudget,
    budgetRemaining: totalBudget - totalCostUsd,
    budgetExceeded: totalCostUsd > totalBudget,
  };
}
