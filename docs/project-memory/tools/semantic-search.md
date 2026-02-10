# Semantic Search for Project Memory

## Why Semantic Search?

Keyword search misses related concepts:
- Search "upload" → misses sessions that say "presigned URL" or "S3"
- Search "performance" → misses "optimization" or "ring buffer"
- Search "mobile bugs" → misses "iOS viewport" or "touch events"

## How It Works

Claude reads all session/ADR files and uses AI understanding to find **concepts**, not just keywords.

## Solutions for Semantic Search

### Quick Implementation (No External Tools)

Just ask Claude natural questions:
- "Show me anything about the upload flow"
- "What decisions were made about console capture?"
- "When did we add the debug button?"
- "What performance work was done?"

Claude will:
1. Read all relevant files
2. Find conceptually related content
3. Explain why results match
4. Provide relevance scores
5. Show key excerpts

No need to guess exact keywords!

### Using the Index

The TypeScript index builder (`scripts/build-index.ts`) generates keyword indexes:

```bash
npm run build-index
```

This creates `docs/project-memory/.index/` with:
- `keywords.json` — keyword → session ID mapping
- `metadata.json` — session metadata for quick lookup
- `last-updated.txt` — timestamp of last build
