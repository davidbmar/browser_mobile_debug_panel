import type { DebugReportConfig, ReportStatus } from "./types";
import { useDebugReport } from "./use-debug-report";

export interface DebugReportButtonProps {
  config: DebugReportConfig;
  /** Optional CSS class name to override default styling. */
  className?: string;
}

const STATUS_LABELS: Record<ReportStatus, string> = {
  idle: "Send Debug Report",
  collecting: "Collecting...",
  uploading: "Uploading...",
  success: "Sent!",
  error: "Upload Failed",
};

const STATUS_COLORS: Record<ReportStatus, { bg: string; text: string }> = {
  idle: { bg: "#2563eb", text: "#ffffff" },
  collecting: { bg: "#6b7280", text: "#ffffff" },
  uploading: { bg: "#6b7280", text: "#ffffff" },
  success: { bg: "#16a34a", text: "#ffffff" },
  error: { bg: "#dc2626", text: "#ffffff" },
};

/**
 * Drop-in React button component for sending debug reports.
 * Uses inline styles (no CSS/Tailwind dependency) for maximum portability.
 * Override appearance via the `className` prop.
 */
export function DebugReportButton({ config, className }: DebugReportButtonProps) {
  const { status, sendReport } = useDebugReport(config);
  const isActive = status === "collecting" || status === "uploading";
  const colors = STATUS_COLORS[status];

  return (
    <button
      onClick={sendReport}
      disabled={isActive}
      className={className}
      style={
        className
          ? undefined
          : {
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "10px 20px",
              border: "none",
              borderRadius: "8px",
              fontSize: "14px",
              fontWeight: 600,
              fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
              cursor: isActive ? "not-allowed" : "pointer",
              opacity: isActive ? 0.7 : 1,
              backgroundColor: colors.bg,
              color: colors.text,
              transition: "background-color 0.2s, opacity 0.2s",
              WebkitTapHighlightColor: "transparent",
              touchAction: "manipulation",
            }
      }
    >
      {isActive && <Spinner />}
      {STATUS_LABELS[status]}
    </button>
  );
}

function Spinner() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      style={{ animation: "debug-report-spin 1s linear infinite" }}
    >
      <style>{`@keyframes debug-report-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
      <circle
        cx="8"
        cy="8"
        r="6"
        stroke="currentColor"
        strokeWidth="2"
        strokeDasharray="28"
        strokeDashoffset="8"
        strokeLinecap="round"
      />
    </svg>
  );
}
