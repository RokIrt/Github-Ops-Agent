export interface ReviewOptions {
  repo?: string;
  specialists: string;
  model: string;
  aggregatorModel?: string;
  maxTurns: number;
  maxBudget: number;
  totalBudget: number;
  postReview: boolean;
  postComment: boolean;
  approve: boolean;
  requestChanges: boolean;
  outputJson: boolean;
  dryRun: boolean;
  verbose: boolean;
}

export interface BugfixOptions {
  repo?: string;
  baseBranch: string;
  model: string;
  maxTurns: number;
  maxBudget: number;
  totalBudget: number;
  createPrs: boolean;
  draft: boolean;
  branchPrefix: string;
  cleanupWorktrees: boolean;
  outputJson: boolean;
  dryRun: boolean;
  verbose: boolean;
}

export interface TestOptions {
  repo?: string;
  baseBranch: string;
  model: string;
  framework?: string;
  maxTurns: number;
  maxBudget: number;
  totalBudget: number;
  isolate: boolean;
  createPr: boolean;
  draft: boolean;
  branchPrefix: string;
  runTests: boolean;
  outputJson: boolean;
  dryRun: boolean;
  verbose: boolean;
}
