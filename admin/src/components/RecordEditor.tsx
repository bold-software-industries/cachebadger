import { useState } from "react";
import { putRecord } from "../api.js";

export function RecordEditor({ onSaved }: { onSaved: () => void }) {
  const [path, setPath] = useState("");
  const [type, setType] = useState("");
  const [summary, setSummary] = useState("");
  const [content, setContent] = useState("{}");
  const [ttl, setTtl] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setError(null);
    try {
      const parsed = content.trim() ? JSON.parse(content) : null;
      await putRecord(path, parsed, {
        type,
        content_summary: summary,
        ttl: ttl ? parseInt(ttl, 10) : undefined,
      });
      onSaved();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const inputStyle = {
    width: "100%",
    padding: "6px 10px",
    background: "#0d1117",
    color: "#c9d1d9",
    border: "1px solid #30363d",
    borderRadius: 6,
    fontSize: 13,
    marginBottom: 8,
  };

  return (
    <div style={{ maxWidth: 600 }}>
      <h2 style={{ fontSize: 14, marginBottom: 16 }}>Create / Update Record</h2>

      <label style={{ fontSize: 12, color: "#8b949e" }}>Path (e.g., default/ns/my-record)</label>
      <input value={path} onChange={(e) => setPath(e.target.value)} style={inputStyle} />

      <label style={{ fontSize: 12, color: "#8b949e" }}>Type</label>
      <input value={type} onChange={(e) => setType(e.target.value)} style={inputStyle} />

      <label style={{ fontSize: 12, color: "#8b949e" }}>Content Summary</label>
      <input value={summary} onChange={(e) => setSummary(e.target.value)} style={inputStyle} />

      <label style={{ fontSize: 12, color: "#8b949e" }}>TTL (seconds, blank = no expiry)</label>
      <input value={ttl} onChange={(e) => setTtl(e.target.value)} style={inputStyle} />

      <label style={{ fontSize: 12, color: "#8b949e" }}>Content (JSON)</label>
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        rows={8}
        style={{ ...inputStyle, fontFamily: "monospace" }}
      />

      {error && <div style={{ color: "#f85149", marginBottom: 8 }}>{error}</div>}

      <button
        onClick={handleSave}
        style={{
          padding: "8px 20px",
          background: "#238636",
          color: "#fff",
          border: "none",
          borderRadius: 6,
          cursor: "pointer",
        }}
      >
        Save
      </button>
    </div>
  );
}
