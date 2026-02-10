import { useState, useEffect, useCallback } from "react";
import { DebugReportButton } from "browser-mobile-debug-panel";
import { GuideModal } from "./GuideModal";
import { getChangelogHTML } from "./changelog-content";

declare const __DEMO_PROXY_URL__: string;

const DEMO_PROXY_URL = typeof __DEMO_PROXY_URL__ !== "undefined" ? __DEMO_PROXY_URL__ : "";

export function DemoApp() {
  const [counter, setCounter] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [showGuide, setShowGuide] = useState<"user" | "dev" | null>(null);

  // Generate console activity for capture to pick up
  useEffect(() => {
    const id = setInterval(() => {
      console.log(`[demo] tick ${counter}`);
      setCounter((c) => c + 1);
    }, 3000);
    return () => clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const openChangelog = useCallback(() => {
    const win = window.open("", "_blank", "width=1000,height=800,scrollbars=yes");
    if (!win) return;
    win.document.open();
    win.document.write(getChangelogHTML());
    win.document.close();
  }, []);

  const triggerError = useCallback(() => {
    const msg = `Simulated error at ${new Date().toLocaleTimeString()}`;
    console.error(msg);
    setErrors((prev) => [...prev.slice(-4), msg]);
  }, []);

  const triggerWarning = useCallback(() => {
    console.warn(`Simulated warning at ${new Date().toLocaleTimeString()}`);
  }, []);

  const collectAppState = useCallback(
    () => ({
      counter,
      simulatedSensors: {
        temperature: 72.5 + Math.random() * 5,
        battery: 0.85 - Math.random() * 0.3,
        signalStrength: -60 + Math.floor(Math.random() * 30),
      },
      recentErrors: errors,
      recentActions: ["page-load", "button-click", "scroll"],
      featureFlags: {
        darkMode: true,
        betaFeatures: false,
        analytics: false,
      },
    }),
    [counter, errors]
  );

  return (
    <div style={{ minHeight: "100vh", padding: "0" }}>
      {/* Header */}
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "12px 20px",
          borderBottom: "1px solid #1e293b",
          backgroundColor: "#0f172a",
          position: "sticky",
          top: 0,
          zIndex: 10,
        }}
      >
        <h1 style={{ margin: 0, fontSize: "18px", color: "#f1f5f9" }}>
          Debug Panel Demo
        </h1>
        <div style={{ display: "flex", gap: "8px" }}>
          <HeaderButton onClick={() => setShowGuide("user")}>
            User Guide
          </HeaderButton>
          <HeaderButton onClick={() => setShowGuide("dev")}>
            Developer Guide
          </HeaderButton>
          <HeaderButton onClick={openChangelog}>
            Changelog
          </HeaderButton>
        </div>
      </header>

      {/* Guide modal overlay */}
      {showGuide && (
        <GuideModal guide={showGuide} onClose={() => setShowGuide(null)} />
      )}

      {/* Main content */}
      <main style={{ maxWidth: "640px", margin: "0 auto", padding: "24px 20px" }}>
        {/* Simulated app section */}
        <Section title="Simulated App State">
          <p style={{ color: "#94a3b8", margin: "0 0 12px" }}>
            This demo simulates an app generating console activity.
            The debug report button below captures everything.
          </p>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "16px",
              marginBottom: "16px",
            }}
          >
            <Stat label="Counter" value={counter} />
            <Stat label="Errors" value={errors.length} />
          </div>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <ActionButton color="#dc2626" onClick={triggerError}>
              Trigger Error
            </ActionButton>
            <ActionButton color="#d97706" onClick={triggerWarning}>
              Trigger Warning
            </ActionButton>
          </div>
        </Section>

        {/* Debug report section */}
        <Section title="Debug Report">
          {!DEMO_PROXY_URL && (
            <div
              style={{
                backgroundColor: "#422006",
                border: "1px solid #92400e",
                borderRadius: "8px",
                padding: "12px",
                marginBottom: "16px",
                fontSize: "13px",
                color: "#fbbf24",
              }}
            >
              No proxy URL configured. Set <code>DEMO_PROXY_URL</code> env var
              before building, or deploy the backend with{" "}
              <code>./infra/deploy.sh --setup</code>.
            </div>
          )}
          <DebugReportButton
            config={{
              proxyUrl: DEMO_PROXY_URL,
              collectAppState,
              projectName: "demo-app",
            }}
          />
        </Section>

        {/* Preview section */}
        <Section title="Preview: What Gets Captured">
          <pre
            style={{
              backgroundColor: "#0f172a",
              border: "1px solid #1e293b",
              borderRadius: "8px",
              padding: "16px",
              overflowX: "auto",
              fontSize: "12px",
              lineHeight: "1.6",
              color: "#94a3b8",
              margin: 0,
            }}
          >
            {JSON.stringify(
              {
                projectName: "demo-app",
                timestamp: new Date().toISOString(),
                reportId: "a1b2c3",
                platform: detectPlatform(),
                browserInfo: {
                  userAgent: navigator.userAgent.slice(0, 60) + "...",
                  screen: `${screen.width}x${screen.height}`,
                  viewport: `${window.innerWidth}x${window.innerHeight}`,
                  devicePixelRatio: window.devicePixelRatio,
                },
                consoleLogs: `[...last 200 entries]`,
                appState: collectAppState(),
              },
              null,
              2
            )}
          </pre>
        </Section>
      </main>
    </div>
  );
}

// --- Helper components ---

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      style={{
        backgroundColor: "#1e293b",
        borderRadius: "12px",
        padding: "20px",
        marginBottom: "20px",
      }}
    >
      <h2
        style={{
          margin: "0 0 16px",
          fontSize: "15px",
          color: "#f1f5f9",
          fontWeight: 600,
        }}
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div
      style={{
        backgroundColor: "#0f172a",
        borderRadius: "8px",
        padding: "12px 20px",
        textAlign: "center",
      }}
    >
      <div style={{ fontSize: "24px", fontWeight: 700, color: "#f1f5f9" }}>
        {value}
      </div>
      <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
        {label}
      </div>
    </div>
  );
}

function HeaderButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: "6px 14px",
        borderRadius: "6px",
        border: "1px solid #334155",
        backgroundColor: "transparent",
        color: "#94a3b8",
        fontSize: "13px",
        cursor: "pointer",
        fontFamily: "inherit",
      }}
    >
      {children}
    </button>
  );
}

function ActionButton({
  onClick,
  color,
  children,
}: {
  onClick: () => void;
  color: string;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: "8px 16px",
        borderRadius: "6px",
        border: "none",
        backgroundColor: color,
        color: "#ffffff",
        fontSize: "13px",
        fontWeight: 600,
        cursor: "pointer",
        fontFamily: "inherit",
      }}
    >
      {children}
    </button>
  );
}

function detectPlatform(): string {
  if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) return "iOS";
  if (/Android/i.test(navigator.userAgent)) return "Android";
  return "Desktop";
}
