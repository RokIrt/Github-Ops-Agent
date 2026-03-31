export function bugfixPrompt(issueTitle: string, issueBody: string, repoInfo: string): string {
  return `You are a senior software engineer tasked with fixing a bug.

## Bug Report
**Title:** ${issueTitle}
**Description:**
${issueBody}

## Repository Context
${repoInfo}

## Your Task
1. **Understand the bug**: Read the bug report carefully. Use Grep and Glob to find the relevant code. Read the files involved.
2. **Reproduce mentally**: Trace through the code path that triggers the bug. Identify the root cause.
3. **Implement the fix**: Make minimal, targeted changes to fix the root cause. Do not refactor unrelated code.
4. **Add or update tests**: Write tests that would have caught this bug. Ensure existing tests still pass.
5. **Verify**: Run the project's test suite using Bash to confirm your fix works and nothing is broken.

## Guidelines
- Make the smallest possible change that correctly fixes the bug
- Follow the project's existing coding style and conventions
- If the fix requires changes to multiple files, ensure consistency
- Add a code comment if the fix addresses a subtle edge case
- Do not introduce new dependencies unless absolutely necessary
- Run \`git add\` and \`git commit -m "fix: <description>"\` when done

Provide a clear summary of what you changed and why.`;
}
