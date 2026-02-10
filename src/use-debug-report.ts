import { useState, useRef, useCallback, useEffect } from "react";
import type { DebugReportConfig, DebugReport, ReportStatus } from "./types";
import { ConsoleCapture } from "./console-capture";
import { collectBrowserInfo } from "./browser-info";
import { uploadDebugReport } from "./uploader";

/** Generate a short random ID (6 hex chars). */
function shortId(): string {
  return Math.random().toString(16).slice(2, 8);
}

/**
 * React hook for sending debug reports.
 *
 * Creates a ConsoleCapture instance on mount and tears it down on unmount.
 * Returns `{ status, sendReport }` where status cycles through:
 *   idle → collecting → uploading → success → idle (auto-resets after 3s)
 *   On error: error → idle (auto-resets after 5s)
 */
export function useDebugReport(config: DebugReportConfig) {
  const [status, setStatus] = useState<ReportStatus>("idle");
  const captureRef = useRef<ConsoleCapture | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Use externally-provided ConsoleCapture, or create one internally
  useEffect(() => {
    if (config.consoleCapture) {
      captureRef.current = config.consoleCapture;
      return () => {
        captureRef.current = null;
      };
    }

    const capture = new ConsoleCapture(config.maxConsoleEntries ?? 200);
    capture.start();
    captureRef.current = capture;
    return () => {
      capture.stop();
      captureRef.current = null;
    };
  }, [config.consoleCapture, config.maxConsoleEntries]);

  // Clean up reset timer on unmount
  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  const sendReport = useCallback(async () => {
    if (status === "collecting" || status === "uploading") return;

    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }

    try {
      // Phase 1: Collect
      setStatus("collecting");

      const browserInfo = collectBrowserInfo();
      const consoleLogs = captureRef.current?.getEntries() ?? [];
      const appState = config.collectAppState();
      const reportId = shortId();

      const report: DebugReport = {
        projectName: config.projectName ?? "unknown",
        timestamp: new Date().toISOString(),
        reportId,
        platform: browserInfo.platform,
        browserInfo,
        consoleLogs,
        appState,
      };

      // Phase 2: Upload
      setStatus("uploading");

      if (!config.proxyUrl) {
        throw new Error("proxyUrl is not configured");
      }

      await uploadDebugReport(config.proxyUrl, report);

      // Phase 3: Success
      setStatus("success");
      resetTimerRef.current = setTimeout(() => setStatus("idle"), 3000);
    } catch (err) {
      console.error("[debug-report] Upload failed:", err);
      setStatus("error");
      resetTimerRef.current = setTimeout(() => setStatus("idle"), 5000);
    }
  }, [config, status]);

  return { status, sendReport };
}
