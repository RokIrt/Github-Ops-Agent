export class ClaudePrOpsError extends Error {
  constructor(message: string, public readonly code: string) {
    super(message);
    this.name = 'ClaudePrOpsError';
  }
}

export class GitHubError extends ClaudePrOpsError {
  constructor(message: string, public readonly command: string) {
    super(message, 'GITHUB_ERROR');
  }
}

export class BudgetExceededError extends ClaudePrOpsError {
  constructor(spent: number, limit: number) {
    super(
      `Budget exceeded: $${spent.toFixed(3)} spent, limit was $${limit.toFixed(3)}`,
      'BUDGET_EXCEEDED',
    );
  }
}

export class WorktreeError extends ClaudePrOpsError {
  constructor(message: string) {
    super(message, 'WORKTREE_ERROR');
  }
}
