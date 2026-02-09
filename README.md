# browser-mobile-debug-panel

One-tap "Send Debug Report" button for mobile web apps. Captures console logs, browser info, and app-specific state, then uploads JSON to S3 via presigned URL.

## Install

```bash
npm install github:davidbmar/browser_mobile_debug_panel
```

## Usage

```tsx
import { DebugReportButton } from 'browser-mobile-debug-panel';

<DebugReportButton config={{
  proxyUrl: 'https://YOUR_API.execute-api.us-east-1.amazonaws.com/prod/debug-report-url',
  collectAppState: () => ({ stage: 'running', errors: [] }),
  projectName: 'my-app',
}} />
```

## What It Does

1. **Console Capture** — Monkey-patches `console.log/warn/error/info`, buffers last 200 entries
2. **Browser Info** — Collects UA, platform, screen, capabilities, memory, GPU, connection
3. **App State** — Your `collectAppState()` function returns whatever you need
4. **Upload** — Two-step presigned URL: POST to Lambda for URL, PUT JSON to S3

## Backend Setup

```bash
cd infra
cp config.example.sh config.sh
# Edit config.sh
./deploy.sh --setup
```

Creates S3 bucket (with CORS + 30-day lifecycle), Lambda, API Gateway.

## Documentation

- [User Guide](docs/user-guide.md) — For end users sending reports
- [Developer Guide](docs/developer-guide.md) — For developers integrating the package

## Exports

```typescript
// React component (drop-in button)
export { DebugReportButton } from 'browser-mobile-debug-panel';

// React hook (for custom UI)
export { useDebugReport } from 'browser-mobile-debug-panel';

// Standalone utilities
export { ConsoleCapture } from 'browser-mobile-debug-panel';
export { collectBrowserInfo } from 'browser-mobile-debug-panel';
export { uploadDebugReport } from 'browser-mobile-debug-panel';

// Types
export type { DebugReportConfig, DebugReport, ConsoleEntry, BrowserInfo } from 'browser-mobile-debug-panel';
```

## License

MIT
