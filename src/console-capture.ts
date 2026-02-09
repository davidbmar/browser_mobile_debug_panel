import type { ConsoleEntry } from "./types";

const LEVELS = ["log", "warn", "error", "info"] as const;

/**
 * Monkey-patches console.log/warn/error/info and stores entries
 * in a ring buffer. Original console methods are still called.
 */
export class ConsoleCapture {
  private buffer: ConsoleEntry[] = [];
  private maxEntries: number;
  private originals: Record<string, (...args: unknown[]) => void> = {};
  private active = false;

  constructor(maxEntries = 200) {
    this.maxEntries = maxEntries;
  }

  /** Start capturing console output. Safe to call multiple times. */
  start(): void {
    if (this.active) return;
    this.active = true;

    for (const level of LEVELS) {
      this.originals[level] = console[level].bind(console);
      console[level] = (...args: unknown[]) => {
        this.push(level, args);
        this.originals[level](...args);
      };
    }
  }

  /** Stop capturing and restore original console methods. */
  stop(): void {
    if (!this.active) return;
    this.active = false;

    for (const level of LEVELS) {
      if (this.originals[level]) {
        console[level] = this.originals[level] as typeof console.log;
      }
    }
    this.originals = {};
  }

  /** Get all captured entries (oldest first). */
  getEntries(): ConsoleEntry[] {
    return [...this.buffer];
  }

  /** Clear all captured entries. */
  clear(): void {
    this.buffer = [];
  }

  private push(level: ConsoleEntry["level"], args: unknown[]): void {
    const entry: ConsoleEntry = {
      timestamp: new Date().toISOString(),
      level,
      args: args.map(serializeArg),
    };

    this.buffer.push(entry);

    // Ring buffer: drop oldest entries when over limit
    if (this.buffer.length > this.maxEntries) {
      this.buffer = this.buffer.slice(-this.maxEntries);
    }
  }
}

/** Safely serialize a console argument to something JSON-friendly. */
function serializeArg(arg: unknown): unknown {
  if (arg === null || arg === undefined) return arg;
  if (typeof arg === "string" || typeof arg === "number" || typeof arg === "boolean") {
    return arg;
  }
  if (arg instanceof Error) {
    return { __error: true, name: arg.name, message: arg.message, stack: arg.stack };
  }
  try {
    // Test if it's serializable, cap at 10KB per arg
    const json = JSON.stringify(arg);
    if (json.length > 10_000) {
      return json.slice(0, 10_000) + "...[truncated]";
    }
    return JSON.parse(json);
  } catch {
    return String(arg);
  }
}
