# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A zero-dependency React library that adds a one-tap "Send Debug Report" button to mobile web apps. Captures console logs, browser info, and app state, then uploads JSON to S3 via presigned URL.

## Build & Development Commands

```bash
# Build the library (CJS + ESM + .d.ts via tsup)
npm run build

# Watch mode for development
npm run dev

# Type-check without emitting
npm run typecheck
```

### Demo App (in demo/)

```bash
cd demo && npm install
VITE_PROXY_URL="https://YOUR_API.execute-api.../prod/debug-report-url" npm run dev
```

### Infrastructure Deployment (in infra/)

```bash
cd infra
cp config.example.sh config.sh   # Edit with your AWS values
./deploy.sh --setup               # Full infra setup (S3 + Lambda + API Gateway)
./deploy.sh                       # Code-only Lambda update
```

## Architecture

**Upload flow:** Browser collects data → POST to Lambda proxy for presigned S3 URL → PUT JSON directly to S3.

### Library Source (`src/`)

- **`index.ts`** — Public API exports (component, hook, utilities, types)
- **`DebugReportButton.tsx`** — Drop-in React button with inline styles and status-based UI states (idle/collecting/uploading/success/error)
- **`use-debug-report.ts`** — React hook managing ConsoleCapture lifecycle, state machine (idle → collecting → uploading → success/error → idle), and auto-reset timers
- **`console-capture.ts`** — `ConsoleCapture` class that monkey-patches `console.log/warn/error/info` with a ring buffer (default 200 entries, 10KB per-argument truncation). Must call `.destroy()` to restore originals
- **`browser-info.ts`** — `collectBrowserInfo()` gathers UA, platform, screen, viewport, device pixel ratio, GPU (WebGL), memory (Chrome), network info, and capability flags
- **`uploader.ts`** — `uploadDebugReport()` implements the two-phase presigned URL upload
- **`types.ts`** — All TypeScript interfaces (`DebugReportConfig`, `DebugReport`, `ConsoleEntry`, `BrowserInfo`, etc.)

### Backend (`infra/`)

- **`presign-lambda/handler.ts`** — Lambda that generates presigned S3 PutObject URLs (5-min expiry). Uses AWS SDK v3
- **`deploy.sh`** — Creates S3 bucket (CORS + 30-day lifecycle), IAM role, Lambda (Node.js 20.x), and API Gateway REST API

## Key Design Decisions

- **No CSS dependencies** — All component styles are inline to work in any React app without build config
- **Peer dependency on React >=18** — Not bundled; consumers provide their own React
- **Ring buffer pattern** — ConsoleCapture uses a fixed-size buffer to avoid unbounded memory growth
- **Two-phase upload** — Client never has direct S3 credentials; Lambda generates short-lived presigned URLs
- **tsup bundler** — Outputs both CJS (`dist/index.js`) and ESM (`dist/index.mjs`) with TypeScript declarations

## TypeScript Configuration

- Strict mode enabled with `noUnusedLocals` and `noUnusedParameters`
- Target: ES2020, Module: ESNext, JSX: react-jsx
- Library sources in `src/`; `infra/`, `demo/`, and `examples/` are excluded from main tsconfig

## Project Memory System

This repo uses a **Traceable Project Memory** system. Every coding session, commit, and decision must be documented and searchable.

### You MUST Follow These Rules

#### 1. Session ID Format

Every coding session gets a unique Session ID:
```
S-YYYY-MM-DD-HHMM-<slug>
```

Example: `S-2026-02-09-1000-debug-report-framework`

#### 2. Commit Message Format

Every commit message MUST include the Session ID:
```
[S-YYYY-MM-DD-HHMM-slug] description of change
```

Example:
```
[S-2026-02-09-1000-debug-report-framework] Add presigned URL upload
```

#### 3. Session Documentation

When starting work:

1. **Check if a session exists** for this work:
   ```bash
   ls docs/project-memory/sessions/
   ```

2. **If no session exists, create one:**
   - Copy `docs/project-memory/sessions/_template.md`
   - Name it with the Session ID: `S-YYYY-MM-DD-HHMM-slug.md`
   - Fill in Goal, Context, Plan

3. **After making changes, update the session doc:**
   - Add what changed to "Changes Made"
   - Document decisions in "Decisions Made"
   - Link commits after you create them

#### 4. When to Create an ADR

Create an ADR in `docs/project-memory/adr/` when:
- Making significant architectural decisions
- Choosing between technical approaches
- Establishing patterns that will be followed
- Making decisions with long-term consequences

Use the ADR template: `docs/project-memory/adr/_template.md`

#### 5. Searching Project Memory

To find context for code:

**Search commits by Session ID:**
```bash
git log --all --grep="S-2026-02-09-1000"
```

**Search session docs:**
```bash
grep -r "keyword" docs/project-memory/sessions/
```

**Search ADRs:**
```bash
grep -r "decision topic" docs/project-memory/adr/
```

#### 6. Building the Index

```bash
npm run build-index
```

Generates `docs/project-memory/.index/` with keyword and metadata indexes.

### Your Workflow

1. **Start of work:** Create or identify Session ID
2. **Create session doc:** Use template, fill in Goal/Context/Plan
3. **Make changes:** Write code
4. **Commit with Session ID:** `[SessionID] description`
5. **Update session doc:** Add Changes Made, Decisions, Links
6. **Create ADR if needed:** For significant decisions
7. **Build index:** `npm run build-index`

### Quick Reference

- **Session template:** `docs/project-memory/sessions/_template.md`
- **ADR template:** `docs/project-memory/adr/_template.md`
- **PR template:** `.github/PULL_REQUEST_TEMPLATE.md`
- **Overview:** `docs/project-memory/index.md`

### Always Enforce

- Every commit has `[SessionID]` prefix
- Every session has a markdown doc
- Significant decisions get ADRs
- PRs reference Session IDs
- Session docs link to commits, PRs, ADRs
