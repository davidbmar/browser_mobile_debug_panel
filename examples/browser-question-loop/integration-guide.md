# Integration Guide: browser_question_loop

This guide shows how to add the debug report button to the Bug Loop Voice Agent app.

## Step 1: Install

```bash
cd /path/to/browser_question_loop
npm install github:davidbmar/browser_mobile_debug_panel
```

## Step 2: Create the state collector

Create `src/lib/debug-app-state.ts`:

```typescript
import type { LoopController } from "./loop-controller";

export function collectAppState(controller: LoopController): Record<string, unknown> {
  const state = controller.getState();
  return {
    stage: state.stage,
    isRunning: state.isRunning,
    loopCount: state.loopCount,
    error: state.error,
    vad: state.vad,
    interimTranscript: state.interimTranscript,
    finalTranscript: state.finalTranscript,
    modelConfig: {
      modelId: state.modelConfig.modelId,
      isLoaded: state.modelConfig.isLoaded,
    },
    audioDiagnostics: state.audioDiagnostics,
    bias: state.bias,
    decisionTrace: controller.trace.getRecent(50),
    speechLog: controller.speechLog.getRecent(50),
    history: state.history.slice(-10),
    pendingTurnCount: state.pendingTurnCount,
  };
}
```

## Step 3: Wire into the mobile layout

### In `src/App.tsx`:

Pass a `onCollectDebugState` callback to MobileLayout:

```tsx
import { collectAppState } from "./lib/debug-app-state";

// Inside your component, where controller is available:
<MobileLayout
  {...existingProps}
  onCollectDebugState={() => collectAppState(controller)}
/>
```

### In `src/components/layout/mobile-layout.tsx`:

Add the button in the debug panel section:

```tsx
import { DebugReportButton } from 'browser-mobile-debug-panel';

// Add to MobileLayoutProps:
interface MobileLayoutProps {
  // ... existing props
  onCollectDebugState?: () => Record<string, unknown>;
}

// Inside the showDebug section:
{onCollectDebugState && (
  <DebugReportButton config={{
    proxyUrl: __DEBUG_REPORT_PROXY_URL__,
    collectAppState: onCollectDebugState,
    projectName: 'bug-loop-voice-agent',
  }} />
)}
```

## Step 4: Add build-time env var

In `vite.config.ts`, add to the `define` block:

```typescript
define: {
  // ... existing defines
  __DEBUG_REPORT_PROXY_URL__: JSON.stringify(
    process.env.DEBUG_REPORT_PROXY_URL || ""
  ),
},
```

And add the type declaration in your `vite-env.d.ts`:

```typescript
declare const __DEBUG_REPORT_PROXY_URL__: string;
```

## Step 5: Deploy the backend

```bash
cd /path/to/browser_mobile_debug_panel/infra
cp config.example.sh config.sh
# Set BUCKET_NAME, ALLOWED_ORIGIN to your CloudFront domain
./deploy.sh --setup
# Note the endpoint URL from the output
```

## Step 6: Build with the endpoint

```bash
DEBUG_REPORT_PROXY_URL="https://YOUR_API_ID.execute-api.us-east-1.amazonaws.com/prod/debug-report-url" \
  npx vite build
```

## Verification

1. Open the voice agent on mobile
2. Tap the Info (i) toggle to show the debug panel
3. Tap "Send Debug Report"
4. See the success feedback
5. Check S3: `aws s3 ls s3://YOUR_BUCKET/reports/bug-loop-voice-agent/ --recursive`
