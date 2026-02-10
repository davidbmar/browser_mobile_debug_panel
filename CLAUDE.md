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
