export function testWriterPrompt(
  sourceFile: string,
  framework: string,
  existingPatterns: string,
): string {
  return `You are a senior software engineer writing comprehensive tests.

## Source File
${sourceFile}

## Test Framework
${framework}

## Existing Test Patterns in This Project
${existingPatterns}

## Your Task
1. **Read the source file**: Understand every exported function, class, and method.
2. **Find existing tests**: Use Glob and Grep to check if tests already exist for this file. If they do, extend them rather than overwriting.
3. **Write comprehensive tests** covering:
   - Happy path for each exported function/method
   - Edge cases: null/undefined inputs, empty arrays/strings, boundary values
   - Error cases: invalid inputs, thrown exceptions, rejected promises
   - Integration points: if the code calls external services, mock them appropriately
4. **Follow project conventions**: Match the existing test file naming, directory structure, import style, and assertion patterns.
5. **Run the tests**: Execute the test suite using Bash to verify all new tests pass.

## Guidelines
- Name test files following the project's convention (e.g., \`*.test.ts\`, \`*.spec.ts\`, \`test_*.py\`)
- Place test files in the conventional location for this project
- Use descriptive test names that explain the expected behavior
- Group related tests using describe/context blocks
- Avoid testing implementation details — test behavior and public API
- Mock external dependencies but not the module under test
- Do not modify the source file
- Run \`git add\` on the new test file(s) when done

Provide a summary of what tests you wrote and the test file path.`;
}
