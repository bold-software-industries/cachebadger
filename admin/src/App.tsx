import { useState } from "react";
import { TreeBrowser } from "./components/TreeBrowser.js";
import { RecordInspector } from "./components/RecordInspector.js";
import { LiveFeed } from "./components/LiveFeed.js";
import { RecordEditor } from "./components/RecordEditor.js";
import { SubscriptionViewer } from "./components/SubscriptionViewer.js";

type Tab = "browse" | "live" | "subscriptions";

export function App() {
  const [selectedUri, setSelectedUri] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("browse");
  const [showEditor, setShowEditor] = useState(false);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      <header
        style={{
          padding: "12px 20px",
          borderBottom: "1px solid #30363d",
          display: "flex",
          alignItems: "center",
          gap: 16,
        }}
      >
        <h1 style={{ fontSize: 16, fontWeight: 600 }}>CacheBadger Admin</h1>
        <nav style={{ display: "flex", gap: 8 }}>
          {(["browse", "live", "subscriptions"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              style={{
                padding: "4px 12px",
                background: tab === t ? "#1f6feb" : "#21262d",
                color: "#c9d1d9",
                border: "1px solid #30363d",
                borderRadius: 6,
                cursor: "pointer",
              }}
            >
              {t}
            </button>
          ))}
        </nav>
        <button
          onClick={() => setShowEditor(!showEditor)}
          style={{
            marginLeft: "auto",
            padding: "4px 12px",
            background: "#238636",
            color: "#fff",
            border: "none",
            borderRadius: 6,
            cursor: "pointer",
          }}
        >
          {showEditor ? "Close Editor" : "New Record"}
        </button>
      </header>

      <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
        {tab === "browse" && (
          <>
            <div
              style={{
                width: 320,
                borderRight: "1px solid #30363d",
                overflow: "auto",
                padding: 12,
              }}
            >
              <TreeBrowser onSelect={(uri) => setSelectedUri(uri)} />
            </div>
            <div style={{ flex: 1, overflow: "auto", padding: 20 }}>
              {showEditor ? (
                <RecordEditor onSaved={() => setShowEditor(false)} />
              ) : selectedUri ? (
                <RecordInspector uri={selectedUri} />
              ) : (
                <p style={{ color: "#8b949e" }}>
                  Select a record from the tree to inspect it.
                </p>
              )}
            </div>
          </>
        )}
        {tab === "live" && (
          <div style={{ flex: 1, overflow: "auto", padding: 20 }}>
            <LiveFeed />
          </div>
        )}
        {tab === "subscriptions" && (
          <div style={{ flex: 1, overflow: "auto", padding: 20 }}>
            <SubscriptionViewer />
          </div>
        )}
      </div>
    </div>
  );
}
