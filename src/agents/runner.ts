import { query } from '@anthropic-ai/claude-agent-sdk';
import type { AgentTask, AgentOutcome } from './types.js';

export interface ProgressCallback {
  (taskId: string, event: ProgressEvent): void;
}

export type ProgressEvent =
  | { type: 'started' }
  | { type: 'tool_use'; toolName: string; elapsed: number }
  | { type: 'completed'; costUsd: number; durationMs: number }
  | { type: 'error'; message: string };

export async function runAgent(
  task: AgentTask,
  onProgress?: ProgressCallback,
): Promise<AgentOutcome> {
  onProgress?.(task.id, { type: 'started' });

  const q = query({
    prompt: task.prompt,
    options: {
      model: task.model,
      cwd: task.cwd,
      maxTurns: task.maxTurns,
      maxBudgetUsd: task.maxBudgetUsd,
      permissionMode: 'bypassPermissions',
      allowDangerouslySkipPermissions: true,
      tools: task.tools ?? ['Read', 'Grep', 'Glob', 'Bash'],
      outputFormat: task.outputFormat,
      persistSession: false,
      env: {
        ...process.env,
        CLAUDE_AGENT_SDK_CLIENT_APP: 'claude-pr-ops/0.1.0',
      },
    },
  });

  let result: string | null = null;
  let structuredOutput: unknown | null = null;
  let costUsd = 0;
  let durationMs = 0;
  let numTurns = 0;
  const errors: string[] = [];

  for await (const message of q) {
    if (message.type === 'assistant' && message.message?.content) {
      for (const block of message.message.content) {
        if ('name' in block) {
          onProgress?.(task.id, {
            type: 'tool_use',
            toolName: block.name,
            elapsed: 0,
          });
        }
      }
    }

    if (message.type === 'result') {
      costUsd = message.total_cost_usd;
      durationMs = message.duration_ms;
      numTurns = message.num_turns;

      if (message.subtype === 'success') {
        result = message.result;
        structuredOutput = message.structured_output ?? null;
      } else {
        const msg = message as Record<string, unknown>;
        errors.push(
          ...((Array.isArray(msg.errors) ? msg.errors : [msg.subtype ?? 'unknown_error']) as string[]),
        );
      }
    }
  }

  const outcome: AgentOutcome = {
    taskId: task.id,
    label: task.label,
    success: errors.length === 0 && result !== null,
    result,
    structuredOutput,
    costUsd,
    durationMs,
    numTurns,
    errors,
  };

  if (outcome.success) {
    onProgress?.(task.id, { type: 'completed', costUsd, durationMs });
  } else {
    onProgress?.(task.id, { type: 'error', message: errors.join('; ') });
  }

  return outcome;
}
