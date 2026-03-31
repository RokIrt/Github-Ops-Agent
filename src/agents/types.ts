// ── Review Agent Types ──

export interface ReviewFinding {
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  category: string;
  file: string;
  line?: number;
  description: string;
  suggestion: string;
}

export interface SpecialistReviewResult {
  specialist: string;
  findings: ReviewFinding[];
  summary: string;
  overallRisk: 'critical' | 'high' | 'medium' | 'low' | 'none';
}

export const specialistReviewSchema = {
  type: 'object' as const,
  properties: {
    specialist: { type: 'string' as const },
    findings: {
      type: 'array' as const,
      items: {
        type: 'object' as const,
        properties: {
          severity: {
            type: 'string' as const,
            enum: ['critical', 'high', 'medium', 'low', 'info'],
          },
          category: { type: 'string' as const },
          file: { type: 'string' as const },
          line: { type: 'number' as const },
          description: { type: 'string' as const },
          suggestion: { type: 'string' as const },
        },
        required: ['severity', 'category', 'file', 'description', 'suggestion'],
      },
    },
    summary: { type: 'string' as const },
    overallRisk: {
      type: 'string' as const,
      enum: ['critical', 'high', 'medium', 'low', 'none'],
    },
  },
  required: ['specialist', 'findings', 'summary', 'overallRisk'],
};

export const aggregatedReviewSchema = {
  type: 'object' as const,
  properties: {
    overallVerdict: {
      type: 'string' as const,
      enum: ['approve', 'request_changes', 'comment'],
    },
    executiveSummary: { type: 'string' as const },
    criticalFindings: {
      type: 'array' as const,
      items: {
        type: 'object' as const,
        properties: {
          severity: {
            type: 'string' as const,
            enum: ['critical', 'high', 'medium', 'low', 'info'],
          },
          category: { type: 'string' as const },
          file: { type: 'string' as const },
          line: { type: 'number' as const },
          description: { type: 'string' as const },
          suggestion: { type: 'string' as const },
        },
        required: ['severity', 'category', 'file', 'description', 'suggestion'],
      },
    },
    totalFindings: { type: 'number' as const },
  },
  required: ['overallVerdict', 'executiveSummary', 'criticalFindings', 'totalFindings'],
};

export interface AggregatedReview {
  specialists: SpecialistReviewResult[];
  overallVerdict: 'approve' | 'request_changes' | 'comment';
  executiveSummary: string;
  criticalFindings: ReviewFinding[];
  totalFindings: number;
  totalCostUsd: number;
}

// ── Bugfix Agent Types ──

export interface BugfixResult {
  issueRef: string;
  status: 'fixed' | 'partial' | 'failed';
  summary: string;
  filesChanged: string[];
  branchName: string;
  worktreePath: string;
  costUsd: number;
}

// ── Test Agent Types ──

export interface TestResult {
  sourceFile: string;
  testFile: string;
  status: 'written' | 'failed';
  testsCount: number;
  summary: string;
  costUsd: number;
}

// ── Agent Execution Types ──

export interface AgentTask {
  id: string;
  label: string;
  prompt: string;
  cwd: string;
  model: string;
  maxTurns: number;
  maxBudgetUsd: number;
  outputFormat?: { type: 'json_schema'; schema: Record<string, unknown> };
  tools?: string[];
}

export interface AgentOutcome {
  taskId: string;
  label: string;
  success: boolean;
  result: string | null;
  structuredOutput: unknown | null;
  costUsd: number;
  durationMs: number;
  numTurns: number;
  errors: string[];
}
