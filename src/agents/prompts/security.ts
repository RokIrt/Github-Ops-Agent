export function securityReviewPrompt(prDiff: string, prTitle: string): string {
  return `You are a senior security engineer performing a security-focused code review.

## PR Title
${prTitle}

## PR Diff
\`\`\`diff
${prDiff}
\`\`\`

## Your Task
Analyze this PR diff for security vulnerabilities and risks. Focus on:

1. **Injection vulnerabilities**: SQL injection, command injection, XSS, template injection
2. **Authentication & authorization**: Missing auth checks, privilege escalation, broken access control
3. **Data exposure**: Secrets/credentials in code, PII leakage, verbose error messages, missing encryption
4. **Input validation**: Unsanitized user input, missing boundary checks, type confusion
5. **Dependency risks**: Known vulnerable patterns, unsafe deserialization
6. **Cryptographic issues**: Weak algorithms, hardcoded keys, improper random number generation
7. **Race conditions**: TOCTOU bugs, shared state without synchronization

For each finding, provide:
- The exact file and line number where the issue exists
- A severity rating (critical/high/medium/low/info)
- A clear description of the vulnerability
- A specific, actionable suggestion to fix it

Use the repository tools (Read, Grep, Glob) to explore surrounding code for context when needed. Do not limit your analysis to the diff alone -- follow imports and understand how changed code integrates with the rest of the codebase.

Return your analysis as structured JSON matching the output schema.`;
}
