# Debug Report — Developer Guide

## Quick Start

### 1. Install the package

```bash
npm install github:davidbmar/browser_mobile_debug_panel
```

### 2. Add the button to your app

```tsx
import { DebugReportButton } from 'browser-mobile-debug-panel';

function MyApp() {
  return (
    <DebugReportButton config={{
      proxyUrl: 'https://YOUR_API_ID.execute-api.us-east-1.amazonaws.com/prod/debug-report-url',
      collectAppState: () => ({ myKey: 'myValue' }),
      projectName: 'my-app',
    }} />
  );
}
```

### 3. Deploy the backend

```bash
git clone https://github.com/davidbmar/browser_mobile_debug_panel.git
cd browser_mobile_debug_panel/infra
cp config.example.sh config.sh
# Edit config.sh with your BUCKET_NAME, ALLOWED_ORIGIN, etc.
./deploy.sh --setup
```

The script outputs an endpoint URL — use that as `proxyUrl`.

---

## Backend Setup

The backend is a single Lambda function behind API Gateway. When called, it generates a presigned S3 PUT URL that the browser uses to upload the report directly.

### What `deploy.sh --setup` creates

| Resource | Purpose |
|----------|---------|
| S3 bucket | Stores debug report JSON files |
| S3 CORS policy | Allows PUT from your app's origin |
| S3 lifecycle rule | Auto-deletes reports after 30 days |
| IAM role | Grants Lambda `s3:PutObject` permission |
| Lambda function | Generates presigned S3 PUT URLs |
| API Gateway | Exposes `POST /debug-report-url` endpoint |

### Configuration

Copy `infra/config.example.sh` to `infra/config.sh`:

```bash
export BUCKET_NAME="debug-reports-YOUR_ACCOUNT_ID"
export AWS_REGION="us-east-1"
export ALLOWED_ORIGIN="https://your-app.cloudfront.net"
```

### Updating code

After changes to the Lambda handler:

```bash
./deploy.sh   # Rebuilds and updates Lambda code only
```

---

## Configuration Reference

```typescript
interface DebugReportConfig {
  /** Lambda endpoint URL (required) */
  proxyUrl: string;

  /** Function that returns project-specific state (required) */
  collectAppState: () => Record<string, unknown>;

  /** Label used in S3 key path. Default: 'unknown' */
  projectName?: string;

  /** Max console entries to buffer. Default: 200 */
  maxConsoleEntries?: number;
}
```

---

## Custom State Collector

Write a `collectAppState()` function that returns whatever diagnostic data is useful for debugging your specific app:

```typescript
// Redux example
function collectAppState() {
  const state = store.getState();
  return {
    auth: { isLoggedIn: state.auth.isLoggedIn, role: state.auth.role },
    ui: { currentRoute: state.router.location.pathname, theme: state.ui.theme },
    errors: state.errors.recent.slice(-20),
  };
}

// React context example
function collectAppState() {
  return {
    currentRoute: window.location.pathname,
    wsConnected: socketRef.current?.readyState === WebSocket.OPEN,
    queueLength: messageQueue.length,
    lastEventTime: lastEvent?.toISOString(),
  };
}

// FSM / state machine example
function collectAppState(controller: LoopController) {
  const state = controller.getState();
  return {
    stage: state.stage,
    isRunning: state.isRunning,
    loopCount: state.loopCount,
    error: state.error,
    decisionTrace: controller.trace.getRecent(50),
    speechLog: controller.speechLog.getRecent(50),
    history: state.history.slice(-10),
  };
}
```

### Tips

- **Cap arrays** to a reasonable length (e.g., `.slice(-50)`)
- **Omit sensitive data** — no tokens, passwords, or PII
- **Keep total under 500KB** — presigned URL PUT has reasonable limits
- **Include error states** — these are the most useful for debugging
- **Timestamp recent events** — helps correlate with console logs

---

## Using the Hook Directly

For custom UI instead of the drop-in button:

```tsx
import { useDebugReport } from 'browser-mobile-debug-panel';

function MyCustomDebugUI() {
  const { status, sendReport } = useDebugReport({
    proxyUrl: PROXY_URL,
    collectAppState: () => myState,
    projectName: 'my-app',
  });

  return (
    <div>
      <button onClick={sendReport} disabled={status === 'collecting' || status === 'uploading'}>
        {status === 'idle' && 'Report Bug'}
        {status === 'collecting' && 'Gathering data...'}
        {status === 'uploading' && 'Sending...'}
        {status === 'success' && 'Done!'}
        {status === 'error' && 'Failed — try again'}
      </button>
    </div>
  );
}
```

### Status lifecycle

```
idle → collecting → uploading → success → idle (after 3s)
                              → error   → idle (after 5s)
```

---

## Styling

The default button uses **inline styles** with no CSS dependency. This means it works everywhere — no Tailwind, no CSS modules, no imports needed.

To use your own styles, pass a `className` prop:

```tsx
<DebugReportButton config={config} className="my-custom-class" />
```

When `className` is provided, **all inline styles are removed**, giving your CSS full control.

---

## Early Console Capture

By default, `ConsoleCapture` is created when the hook mounts (inside React). To catch errors that happen **before** React renders (boot errors, script load failures), instantiate it earlier:

```tsx
// main.tsx — before React
import { ConsoleCapture } from 'browser-mobile-debug-panel';

const earlyCapture = new ConsoleCapture(200);
earlyCapture.start();

// Later, in your component, pass the entries to your report
function collectAppState() {
  return {
    ...myOtherState,
    earlyLogs: earlyCapture.getEntries(),
  };
}
```

---

## Architecture

### Two-step presigned URL flow

```
Browser                           Lambda                    S3
  │                                │                        │
  │  POST /debug-report-url       │                        │
  │  {projectName, platform, id}  │                        │
  │──────────────────────────────>│                        │
  │                                │  PutObject presigned   │
  │                                │──────────────────────>│
  │  {uploadUrl, key}             │                        │
  │<──────────────────────────────│                        │
  │                                                         │
  │  PUT uploadUrl                                         │
  │  (JSON report body)                                    │
  │───────────────────────────────────────────────────────>│
  │                                                         │
  │  200 OK                                                │
  │<───────────────────────────────────────────────────────│
```

### Why presigned URLs?

- **No AWS credentials in the browser** — the Lambda has the IAM role
- **No Lambda payload limit** — reports go directly to S3, not through Lambda
- **Simple CORS** — S3 bucket CORS allows PUT from your origin
- **Temporary** — presigned URLs expire after 5 minutes

---

## Where Reports Go

### S3 key structure

```
reports/{projectName}/{YYYY-MM-DD}/{HHMMSS}-{platform}-{reportId}.json
```

Example:
```
s3://debug-reports-123456789/reports/bug-loop-voice-agent/2026-02-09/143025-iOS-a7b3c2.json
```

### Browsing reports

```bash
# List all reports
aws s3 ls s3://debug-reports-123456789/reports/ --recursive

# List reports for a specific project
aws s3 ls s3://debug-reports-123456789/reports/my-app/ --recursive

# List reports from a specific date
aws s3 ls s3://debug-reports-123456789/reports/my-app/2026-02-09/

# Download a report
aws s3 cp s3://debug-reports-123456789/reports/my-app/2026-02-09/143025-iOS-a7b3c2.json ./report.json

# Pretty-print sections
cat report.json | jq '.browserInfo'
cat report.json | jq '.appState'
cat report.json | jq '.consoleLogs[-10:]'   # last 10 console entries
```

### AWS Console

Direct link:
```
https://s3.console.aws.amazon.com/s3/buckets/debug-reports-123456789?prefix=reports/
```

### Lifecycle

Reports auto-delete after **30 days** via S3 lifecycle policy. This is configurable in `deploy.sh` — look for the `Expiration.Days` value in the lifecycle configuration.

---

## Report Schema

```typescript
interface DebugReport {
  projectName: string;          // from config
  timestamp: string;            // ISO 8601
  reportId: string;             // 6-char hex
  platform: string;             // "iOS" | "Android" | "Desktop"
  browserInfo: {
    userAgent: string;
    platform: string;
    screenWidth: number;
    screenHeight: number;
    devicePixelRatio: number;
    viewportWidth: number;
    viewportHeight: number;
    capabilities: {
      webGPU: boolean;
      speechRecognition: boolean;
      speechSynthesis: boolean;
      webAssembly: boolean;
      sharedArrayBuffer: boolean;
      serviceWorker: boolean;
      mediaDevices: boolean;
    };
    memory: { jsHeapSizeLimit, totalJSHeapSize, usedJSHeapSize } | null;
    connection: { effectiveType, downlink, rtt, saveData } | null;
    gpu: string | null;
  };
  consoleLogs: Array<{
    timestamp: string;
    level: "log" | "warn" | "error" | "info";
    args: unknown[];
  }>;
  appState: Record<string, unknown>;   // from collectAppState()
}
```

---

## Troubleshooting

| Symptom | Cause | Fix |
|---------|-------|-----|
| CORS error in console | S3 bucket CORS doesn't match origin | Check `ALLOWED_ORIGIN` in config.sh and re-run deploy |
| 403 from presigned URL | IAM policy missing `s3:PutObject` | Check the Lambda role has PutObject on `reports/*` |
| Button stuck on "Uploading" | Network timeout | Check browser network tab; ensure device has connectivity |
| "proxyUrl is not configured" | Empty proxyUrl in config | Set the `proxyUrl` to your API Gateway endpoint |
| Lambda returns 500 | BUCKET_NAME env var not set | Check Lambda environment variables in AWS Console |
| Presigned URL expired | Upload took > 5 minutes | Retry — the button handles this automatically |
| Report JSON too large | collectAppState returns too much data | Cap arrays, omit large objects, keep under 500KB |
