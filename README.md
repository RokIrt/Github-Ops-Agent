# claude-pr-ops

Parallel AI agent orchestrator that uses the [Claude Agent SDK](https://docs.anthropic.com/en/docs/claude-code/sdk) to run multiple Claude agents simultaneously for PR reviews, bugfixes, and test generation.

Each `query()` call spawns its own Claude subprocess — true OS-level parallelism. A 4-specialist review takes the same wall-clock time as running one.

## Prerequisites

- Node.js >= 18
- [GitHub CLI](https://cli.github.com/) (`gh`) authenticated (`gh auth status`)
- `ANTHROPIC_API_KEY` environment variable set

## Install

```bash
cd claude-pr-ops
npm install
npm run build
```

## Commands

### `review` — Parallel PR Review

Spawns 4 specialist agents (security, performance, test-coverage, code-quality) that analyze the same PR simultaneously, then aggregates and posts results.

```bash
# Dry run — see results in terminal only
claude-pr-ops review 42 --dry-run -v

# Post aggregated review as a PR comment
claude-pr-ops review 42 --post-comment

# Post as formal GitHub review, auto-approve/request-changes based on findings
claude-pr-ops review 42 --post-review --approve --request-changes

# Review a PR in another repo
claude-pr-ops review 42 -r owner/repo

# Only specific specialists
claude-pr-ops review 42 -s security,performance
```

**Flow:**

```
PR diff ──→ 4 specialists (parallel) ──→ aggregator ──→ terminal + GitHub comment/review
```

| Option | Default | Description |
|--------|---------|-------------|
| `-r, --repo <owner/repo>` | git remote | Target repository |
| `-s, --specialists <list>` | `security,performance,test-coverage,code-quality` | Comma-separated specialists |
| `-m, --model <model>` | `claude-sonnet-4-6` | Model for agents |
| `--max-budget <usd>` | `1.0` | Budget per specialist |
| `--total-budget <usd>` | `5.0` | Total budget |
| `--post-comment` | `true` | Post as PR comment |
| `--post-review` | `false` | Post as formal review |
| `--approve` | `false` | Approve if no critical findings |
| `--request-changes` | `false` | Request changes if critical findings |
| `--dry-run` | `false` | Skip GitHub interaction |
| `--output-json` | `false` | Raw JSON output |
| `-v, --verbose` | `false` | Show agent progress |

### `bugfix` — Parallel Bug Fixes

One agent per issue, each in its own isolated git worktree, all running in parallel.

```bash
# Fix two issues in parallel (dry run)
claude-pr-ops bugfix "#3" "#5" --dry-run -v

# Fix and create draft PRs
claude-pr-ops bugfix "#3" "#5" "#7" --create-prs --draft

# Fix by URL
claude-pr-ops bugfix "https://github.com/owner/repo/issues/3" --create-prs

# Custom base branch
claude-pr-ops bugfix "#3" --create-prs -b develop
```

**Flow:**

```
issues ──→ N worktrees (parallel) ──→ N agents (parallel) ──→ N draft PRs
```

| Option | Default | Description |
|--------|---------|-------------|
| `-r, --repo <owner/repo>` | git remote | Target repository |
| `-b, --base-branch <branch>` | `main` | Base branch for worktrees |
| `-m, --model <model>` | `claude-sonnet-4-6` | Model for agents |
| `--max-budget <usd>` | `3.0` | Budget per agent |
| `--total-budget <usd>` | `15.0` | Total budget |
| `--max-turns <n>` | `30` | Max turns per agent |
| `--create-prs` | `false` | Create PRs for fixes |
| `--draft` | `true` | PRs as drafts |
| `--branch-prefix <prefix>` | `ai-fix/` | Branch naming prefix |
| `--cleanup-worktrees` | `true` | Remove worktrees after |
| `--dry-run` | `false` | Skip PR creation |

### `test` — Parallel Test Generation

One agent per source file, all writing tests in parallel. Auto-detects your test framework.

```bash
# Generate tests for specific files
claude-pr-ops test "src/utils/cost.ts" "src/github/pr.ts" --dry-run -v

# Generate for all TypeScript files
claude-pr-ops test "src/**/*.ts" --run-tests --create-pr --draft

# Isolated worktrees (when test files might conflict)
claude-pr-ops test "src/**/*.ts" --isolate --create-pr

# Explicit framework
claude-pr-ops test "src/**/*.ts" --framework vitest
```

**Flow (shared worktree, default):**

```
source files ──→ N agents (parallel, shared worktree) ──→ run tests ──→ 1 PR
```

**Flow (`--isolate`):**

```
source files ──→ N worktrees (parallel) ──→ N agents (parallel) ──→ N PRs
```

| Option | Default | Description |
|--------|---------|-------------|
| `-r, --repo <owner/repo>` | git remote | Target repository |
| `-b, --base-branch <branch>` | `main` | Base branch |
| `-m, --model <model>` | `claude-sonnet-4-6` | Model for agents |
| `--framework <name>` | auto-detect | Test framework (vitest, jest, mocha, pytest, go) |
| `--max-budget <usd>` | `2.0` | Budget per agent |
| `--total-budget <usd>` | `10.0` | Total budget |
| `--max-turns <n>` | `20` | Max turns per agent |
| `--isolate` | `false` | Separate worktree per agent |
| `--create-pr` | `false` | Create PR with tests |
| `--draft` | `true` | PR as draft |
| `--run-tests` | `true` | Run test suite after writing |
| `--dry-run` | `false` | Skip git/GitHub operations |

## Architecture

```
src/
  index.ts                  CLI entry point (commander)
  commands/
    review.ts               Parallel PR review pipeline
    bugfix.ts               Parallel bugfix pipeline
    test.ts                 Parallel test generation pipeline
  agents/
    runner.ts               Wraps SDK query() with progress extraction
    orchestrator.ts         Promise.all() over multiple runners
    types.ts                AgentTask, AgentOutcome, schemas
    prompts/                7 specialist prompt templates
  github/
    pr.ts                   gh pr view/diff/comment/review/create
    issues.ts               gh issue view
    worktree.ts             git worktree add/remove
  output/
    terminal.ts             Spinners, colored tables, progress
    markdown.ts             GitHub-flavored markdown for PR comments
  config/                   Defaults, env validation, option types
  utils/                    Cost tracking, errors, logger
```

### Cost Control

Three layers of protection:

1. **Per-agent budget** — SDK kills the agent if `maxBudgetUsd` is exceeded
2. **Per-agent turns** — SDK kills the agent if `maxTurns` is exceeded
3. **Total budget** — Orchestrator reports if cumulative cost exceeds `totalBudget`

## Development

```bash
# Run directly without building
npx tsx src/index.ts review 42 --dry-run

# Type-check
npm run typecheck

# Build
npm run build
```

## License

MIT
