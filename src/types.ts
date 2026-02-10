import type { ConsoleCapture } from "./console-capture";

/** Configuration for the debug report system. Each project supplies this. */
export interface DebugReportConfig {
  /** Lambda endpoint URL for getting presigned S3 upload URLs */
  proxyUrl: string;
  /** Function that returns project-specific state to include in reports */
  collectAppState: () => Record<string, unknown>;
  /** Label used in S3 key path (e.g. 'my-voice-app') */
  projectName?: string;
  /** Maximum number of console entries to capture. Default: 200 */
  maxConsoleEntries?: number;
  /** Externally-managed ConsoleCapture instance (e.g. started at boot).
   *  When provided, the hook will read from it instead of creating its own.
   *  The caller is responsible for starting/stopping this instance. */
  consoleCapture?: ConsoleCapture;
}

/** A captured console log entry */
export interface ConsoleEntry {
  timestamp: string;
  level: "log" | "warn" | "error" | "info";
  args: unknown[];
}

/** Browser and device information */
export interface BrowserInfo {
  userAgent: string;
  platform: string;
  screenWidth: number;
  screenHeight: number;
  devicePixelRatio: number;
  viewportWidth: number;
  viewportHeight: number;
  capabilities: BrowserCapabilities;
  memory: MemoryInfo | null;
  connection: ConnectionInfo | null;
  gpu: string | null;
}

export interface BrowserCapabilities {
  webGPU: boolean;
  speechRecognition: boolean;
  speechSynthesis: boolean;
  webAssembly: boolean;
  sharedArrayBuffer: boolean;
  serviceWorker: boolean;
  mediaDevices: boolean;
}

export interface MemoryInfo {
  jsHeapSizeLimit: number;
  totalJSHeapSize: number;
  usedJSHeapSize: number;
}

export interface ConnectionInfo {
  effectiveType: string;
  downlink: number;
  rtt: number;
  saveData: boolean;
}

/** The full debug report uploaded to S3 */
export interface DebugReport {
  projectName: string;
  timestamp: string;
  reportId: string;
  platform: string;
  browserInfo: BrowserInfo;
  consoleLogs: ConsoleEntry[];
  appState: Record<string, unknown>;
}

/** Status of the report send flow */
export type ReportStatus =
  | "idle"
  | "collecting"
  | "uploading"
  | "success"
  | "error";

/** Response from the presigned URL Lambda */
export interface PresignResponse {
  uploadUrl: string;
  key: string;
}
