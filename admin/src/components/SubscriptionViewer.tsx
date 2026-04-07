import { useState, useEffect } from "react";
import { getSubscriptions } from "../api.js";

export function SubscriptionViewer() {
  const [subs, setSubs] = useState<{ count: number; patterns: string[] }>({
    count: 0,
    patterns: [],
  });

  useEffect(() => {
    const refresh = () => getSubscriptions().then(setSubs);
    refresh();
    const interval = setInterval(refresh, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div>
      <h2 style={{ fontSize: 14, marginBottom: 16 }}>
        Active Subscriptions ({subs.count})
      </h2>
      {subs.patterns.length === 0 ? (
        <p style={{ color: "#8b949e" }}>No active subscriptions.</p>
      ) : (
        <ul style={{ listStyle: "none" }}>
          {subs.patterns.map((p, i) => (
            <li
              key={i}
              style={{
                padding: "6px 10px",
                borderBottom: "1px solid #21262d",
                fontFamily: "monospace",
                fontSize: 13,
              }}
            >
              {p}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
