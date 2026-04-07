import { useState, useEffect, useRef } from "react";
import { subscribeToChanges } from "../api.js";

interface FeedEvent {
  action: string;
  uri: string;
  updated_at: string;
}

export function LiveFeed() {
  const [pattern, setPattern] = useState("*");
  const [events, setEvents] = useState<FeedEvent[]>([]);
  const [connected, setConnected] = useState(false);
  const unsubRef = useRef<(() => void) | null>(null);

  const connect = () => {
    if (unsubRef.current) unsubRef.current();
    setEvents([]);
    setConnected(true);
    unsubRef.current = subscribeToChanges(pattern, (event) => {
      setEvents((prev) => [event, ...prev].slice(0, 100));
    });
  };

  const disconnect = () => {
    if (unsubRef.current) unsubRef.current();
    unsubRef.current = null;
    setConnected(false);
  };

  useEffect(() => () => disconnect(), []);

  return (
    <div>
      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <input
          value={pattern}
          onChange={(e) => setPattern(e.target.value)}
          placeholder="Path pattern (e.g., default/ns/*)"
          style={{
            flex: 1,
            padding: "6px 10px",
            background: "#0d1117",
            color: "#c9d1d9",
            border: "1px solid #30363d",
            borderRadius: 6,
            fontSize: 13,
          }}
        />
        <button
          onClick={connected ? disconnect : connect}
          style={{
            padding: "6px 16px",
            background: connected ? "#da3633" : "#238636",
            color: "#fff",
            border: "none",
            borderRadius: 6,
            cursor: "pointer",
          }}
        >
          {connected ? "Disconnect" : "Connect"}
        </button>
      </div>

      <div>
        {events.length === 0 && (
          <p style={{ color: "#8b949e" }}>
            {connected ? "Waiting for events..." : "Click Connect to start streaming."}
          </p>
        )}
        {events.map((e, i) => (
          <div
            key={i}
            style={{
              padding: "6px 10px",
              borderBottom: "1px solid #21262d",
              fontSize: 12,
              fontFamily: "monospace",
            }}
          >
            <span
              style={{
                color: e.action === "put" ? "#3fb950" : "#f85149",
                marginRight: 8,
              }}
            >
              {e.action.toUpperCase()}
            </span>
            <span style={{ color: "#58a6ff" }}>{e.uri}</span>
            <span style={{ color: "#8b949e", marginLeft: 12 }}>{e.updated_at}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
