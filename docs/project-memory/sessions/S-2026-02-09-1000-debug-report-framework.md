# Session

Session-ID: S-2026-02-09-1000-debug-report-framework
Date: 2026-02-09
Author: David Mar

## Goal

Build a zero-dependency React library that adds a one-tap "Send Debug Report" button to mobile web apps. Captures console logs, browser info, and app state, then uploads JSON to S3 via presigned URL.

## Context

Mobile web debugging is painful. There's no easy way for testers or users to capture what's happening in the browser and send it to developers. Need a drop-in component that works in any React app.

## Plan

1. Create ConsoleCapture class with ring buffer for log capture
2. Build browser info collector (UA, screen, GPU, memory, network)
3. Implement two-phase presigned URL upload (Lambda proxy + direct S3 PUT)
4. Create React hook managing capture lifecycle and state machine
5. Build DebugReportButton component with inline styles
6. Deploy backend infrastructure (S3, Lambda, API Gateway)
7. Create demo app showcasing the library

## Changes Made

### Initial Implementation (`0db5680`)
- Created library source in `src/`:
  - `console-capture.ts` — ConsoleCapture class with ring buffer (200 entries, 10KB truncation)
  - `browser-info.ts` — collectBrowserInfo() for UA, screen, viewport, GPU, memory, network
  - `uploader.ts` — Two-phase presigned URL upload
  - `use-debug-report.ts` — React hook with state machine (idle/collecting/uploading/success/error)
  - `DebugReportButton.tsx` — Drop-in button with inline styles
  - `types.ts` — TypeScript interfaces
  - `index.ts` — Public API exports
- Created demo app in `demo/`
- Created Lambda backend in `infra/`
- Set up tsup bundler for CJS + ESM output

### CLAUDE.md and Infrastructure (`e9368e2`)
- Added CLAUDE.md with project guidance
- Fixed Lambda build and deployment
- Deployed S3 bucket, IAM role, Lambda, API Gateway

### External ConsoleCapture Support (`1d3d067`)
- Added optional `consoleCapture` field to DebugReportConfig
- Allows consumers to pass their own ConsoleCapture instance

## Decisions Made

- **No CSS dependencies**: All styles inline for zero-config integration
- **Ring buffer pattern**: Fixed-size buffer prevents unbounded memory growth
- **Two-phase upload**: Client never gets S3 credentials; Lambda generates presigned URLs
- **Peer dependency on React >=18**: Not bundled; consumers provide their own
- **tsup bundler**: Outputs CJS + ESM + .d.ts declarations

## Open Questions

- Should we add screenshot capture capability?
- Network request logging (fetch/XHR interception)?
- Custom metadata fields for app-specific context?

## Links

Commits:
- `0db5680` [S-2026-02-09-1000-debug-report-framework] Initial implementation
- `e9368e2` [S-2026-02-09-1000-debug-report-framework] Add CLAUDE.md, fix Lambda build, deploy infra
- `1d3d067` Add optional external ConsoleCapture to DebugReportConfig
