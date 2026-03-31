export function aggregatorPrompt(specialistResults: string): string {
  return `You are a lead engineer aggregating the results of multiple specialist code reviewers.

## Specialist Reviews
${specialistResults}

## Your Task
1. **Deduplicate**: Multiple specialists may flag the same issue. Identify duplicates and keep the most detailed version.
2. **Prioritize**: Rank findings by severity and actionability. Critical security issues come first.
3. **Synthesize**: Write a concise executive summary (2-4 sentences) that captures the overall state of the PR.
4. **Verdict**: Based on the findings, determine the overall verdict:
   - "approve" -- No critical or high-severity findings. The PR is safe to merge.
   - "request_changes" -- At least one critical or high-severity finding that must be addressed.
   - "comment" -- Only medium/low/info findings. Worth noting but not blocking.

Return your analysis as structured JSON matching the output schema.`;
}
