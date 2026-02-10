# Semantic Search Demo

## Example from Debug Panel Project

### Question: "Show me anything about how uploads work"

### How Claude Searches

**Step 1: Read all session files**
```bash
grep -r "" docs/project-memory/sessions/S-*.md
```

**Step 2: Analyze semantically** (not just keyword matching)

**Step 3: Return results with explanations**

---

## How to Use

Just ask Claude natural questions:
- "Show me anything about console capture"
- "What decisions were made about the upload flow?"
- "When did we add browser info collection?"
- "What infrastructure work was done?"

Claude will:
1. Read all relevant files
2. Find conceptually related content
3. Explain why results match
4. Provide relevance scores
5. Show key excerpts

## Concept Mapping

Claude understands these relationships:

| User Query | Matched Concepts |
|------------|------------------|
| "upload" | → presigned URL, S3, Lambda proxy |
| "mobile" | → iOS, Android, viewport, touch |
| "capture" | → console logs, ring buffer, monkey-patch |
| "deploy" | → Lambda, API Gateway, CloudFormation |

No need to guess exact keywords!
