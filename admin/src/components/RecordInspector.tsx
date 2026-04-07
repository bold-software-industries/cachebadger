import { useState, useEffect } from "react";
import { getRecord, deleteRecord, type StoreRecord } from "../api.js";

export function RecordInspector({ uri }: { uri: string }) {
  const [record, setRecord] = useState<StoreRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setRecord(null);
    setError(null);
    const path = uri.replace("mstore://", "");
    getRecord(path)
      .then(setRecord)
      .catch((err) => setError(err.message));
  }, [uri]);

  const handleDelete = async () => {
    if (!confirm(`Delete ${uri}?`)) return;
    try {
      await deleteRecord(uri.replace("mstore://", ""));
      setRecord(null);
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (error) return <div style={{ color: "#f85149" }}>Error: {error}</div>;
  if (!record) return <div>Loading...</div>;

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
        <h2 style={{ fontSize: 14, fontWeight: 600 }}>{record.uri}</h2>
        <button
          onClick={handleDelete}
          style={{
            padding: "2px 8px",
            background: "#da3633",
            color: "#fff",
            border: "none",
            borderRadius: 4,
            cursor: "pointer",
            fontSize: 12,
          }}
        >
          Delete
        </button>
      </div>

      <section style={{ marginBottom: 16 }}>
        <h3 style={{ fontSize: 12, color: "#8b949e", marginBottom: 8 }}>Metadata</h3>
        <pre
          style={{
            background: "#161b22",
            padding: 12,
            borderRadius: 6,
            fontSize: 12,
            overflow: "auto",
          }}
        >
          {JSON.stringify(record.metadata, null, 2)}
        </pre>
      </section>

      <section>
        <h3 style={{ fontSize: 12, color: "#8b949e", marginBottom: 8 }}>Content</h3>
        <pre
          style={{
            background: "#161b22",
            padding: 12,
            borderRadius: 6,
            fontSize: 12,
            overflow: "auto",
          }}
        >
          {record.content ? JSON.stringify(record.content, null, 2) : "(null)"}
        </pre>
      </section>

      {record.metadata.blob_ref && (
        <section style={{ marginTop: 16 }}>
          <h3 style={{ fontSize: 12, color: "#8b949e" }}>
            Blob: {record.metadata.blob_ref}
          </h3>
        </section>
      )}
    </div>
  );
}
