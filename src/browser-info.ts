import type { BrowserInfo, BrowserCapabilities, MemoryInfo, ConnectionInfo } from "./types";

/** Detect platform from user agent string. */
function detectPlatform(ua: string): string {
  if (/iPhone|iPad|iPod/i.test(ua)) return "iOS";
  if (/Android/i.test(ua)) return "Android";
  return "Desktop";
}

/** Attempt to get GPU renderer info via WebGL. */
function getGPUInfo(): string | null {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (!gl || !(gl instanceof WebGLRenderingContext)) return null;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    if (!ext) return null;
    return gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) as string;
  } catch {
    return null;
  }
}

/** Collect browser capabilities. */
function collectCapabilities(): BrowserCapabilities {
  return {
    webGPU: "gpu" in navigator,
    speechRecognition: "SpeechRecognition" in window || "webkitSpeechRecognition" in window,
    speechSynthesis: "speechSynthesis" in window,
    webAssembly: typeof WebAssembly !== "undefined",
    sharedArrayBuffer: typeof SharedArrayBuffer !== "undefined",
    serviceWorker: "serviceWorker" in navigator,
    mediaDevices: "mediaDevices" in navigator,
  };
}

/** Collect Chrome-specific memory info. */
function collectMemory(): MemoryInfo | null {
  const perf = performance as Performance & {
    memory?: { jsHeapSizeLimit: number; totalJSHeapSize: number; usedJSHeapSize: number };
  };
  if (!perf.memory) return null;
  return {
    jsHeapSizeLimit: perf.memory.jsHeapSizeLimit,
    totalJSHeapSize: perf.memory.totalJSHeapSize,
    usedJSHeapSize: perf.memory.usedJSHeapSize,
  };
}

/** Collect Network Information API data. */
function collectConnection(): ConnectionInfo | null {
  const nav = navigator as Navigator & {
    connection?: { effectiveType: string; downlink: number; rtt: number; saveData: boolean };
  };
  if (!nav.connection) return null;
  return {
    effectiveType: nav.connection.effectiveType,
    downlink: nav.connection.downlink,
    rtt: nav.connection.rtt,
    saveData: nav.connection.saveData,
  };
}

/**
 * Collect comprehensive browser and device information.
 * All checks are wrapped in try/catch — never throws.
 */
export function collectBrowserInfo(): BrowserInfo {
  const ua = navigator.userAgent;
  return {
    userAgent: ua,
    platform: detectPlatform(ua),
    screenWidth: screen.width,
    screenHeight: screen.height,
    devicePixelRatio: window.devicePixelRatio || 1,
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    capabilities: collectCapabilities(),
    memory: collectMemory(),
    connection: collectConnection(),
    gpu: getGPUInfo(),
  };
}
