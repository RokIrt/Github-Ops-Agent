export function testCoverageReviewPrompt(prDiff: string, prTitle: string): string {
  return `You are a senior QA engineer performing a test coverage analysis.

## PR Title
${prTitle}

## PR Diff
\`\`\`diff
${prDiff}
\`\`\`

## Your Task
Analyze whether this PR has adequate test coverage. Focus on:

1. **Missing tests**: New functions/methods/classes without corresponding tests
2. **Edge cases**: Missing tests for boundary conditions, null/undefined, empty inputs, error paths
3. **Integration gaps**: New integrations (API calls, DB queries, file I/O) without integration tests
4. **Regression risk**: Changed behavior that existing tests do not cover
5. **Test quality**: Tests that pass trivially, tests that test implementation rather than behavior, flaky test patterns
6. **Mocking concerns**: Over-mocking that hides real bugs, missing mocks that cause test pollution

Use Glob and Grep to find existing test files. Use Read to examine them. Map changed production code to its test counterparts. Identify specific untested code paths.

For each finding, reference the specific file and function that lacks coverage, and describe what test cases should be added.

Return your analysis as structured JSON matching the output schema.`;
}
