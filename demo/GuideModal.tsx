import { USER_GUIDE, DEVELOPER_GUIDE } from "./guide-content";

interface GuideModalProps {
  guide: "user" | "dev";
  onClose: () => void;
}

const TITLES = {
  user: "User Guide",
  dev: "Developer Guide",
};

const CONTENT = {
  user: USER_GUIDE,
  dev: DEVELOPER_GUIDE,
};

export function GuideModal({ guide, onClose }: GuideModalProps) {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(0, 0, 0, 0.6)",
        padding: "16px",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          backgroundColor: "#1e293b",
          borderRadius: "12px",
          maxWidth: "680px",
          width: "100%",
          maxHeight: "85vh",
          display: "flex",
          flexDirection: "column",
          boxShadow: "0 25px 50px rgba(0,0,0,0.5)",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "16px 20px",
            borderBottom: "1px solid #334155",
          }}
        >
          <h2 style={{ margin: 0, fontSize: "18px", color: "#f1f5f9" }}>
            {TITLES[guide]}
          </h2>
          <button
            onClick={onClose}
            style={{
              background: "none",
              border: "none",
              color: "#94a3b8",
              fontSize: "24px",
              cursor: "pointer",
              padding: "0 4px",
              lineHeight: 1,
            }}
          >
            &times;
          </button>
        </div>

        {/* Content */}
        <div
          style={{
            padding: "20px",
            overflowY: "auto",
            flex: 1,
            color: "#cbd5e1",
            fontSize: "14px",
            lineHeight: "1.7",
          }}
          dangerouslySetInnerHTML={{ __html: CONTENT[guide] }}
        />
      </div>

      {/* Global styles for guide content */}
      <style>{`
        .guide-modal-content h2 { color: #f1f5f9; margin-top: 24px; margin-bottom: 8px; font-size: 16px; }
        .guide-modal-content pre {
          background: #0f172a;
          border: 1px solid #334155;
          border-radius: 6px;
          padding: 12px;
          overflow-x: auto;
          font-size: 13px;
          line-height: 1.5;
        }
        .guide-modal-content code {
          background: #0f172a;
          padding: 2px 6px;
          border-radius: 3px;
          font-size: 13px;
        }
        .guide-modal-content pre code {
          background: none;
          padding: 0;
        }
        .guide-modal-content ul, .guide-modal-content ol {
          padding-left: 24px;
        }
        .guide-modal-content li {
          margin-bottom: 4px;
        }
      `}</style>
    </div>
  );
}
