import { useState, useEffect } from "react";
import { listRecords, type StoreRecord } from "../api.js";

interface TreeNode {
  name: string;
  fullPath: string;
  children: Map<string, TreeNode>;
  record?: StoreRecord;
}

function buildTree(records: StoreRecord[]): TreeNode {
  const root: TreeNode = { name: "mstore://", fullPath: "", children: new Map() };

  for (const rec of records) {
    const path = rec.uri.slice("mstore://".length);
    const segments = path.split("/");
    let node = root;
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      if (!node.children.has(seg)) {
        node.children.set(seg, {
          name: seg,
          fullPath: segments.slice(0, i + 1).join("/"),
          children: new Map(),
        });
      }
      node = node.children.get(seg)!;
    }
    node.record = rec;
  }

  return root;
}

function TreeNodeView({
  node,
  depth,
  onSelect,
}: {
  node: TreeNode;
  depth: number;
  onSelect: (uri: string) => void;
}) {
  const [expanded, setExpanded] = useState(depth < 2);
  const hasChildren = node.children.size > 0;

  return (
    <div style={{ marginLeft: depth * 16 }}>
      <div
        onClick={() => {
          if (node.record) onSelect(node.record.uri);
          if (hasChildren) setExpanded(!expanded);
        }}
        style={{
          padding: "2px 4px",
          cursor: "pointer",
          color: node.record ? "#58a6ff" : "#c9d1d9",
          fontSize: 13,
        }}
      >
        {hasChildren ? (expanded ? "v " : "> ") : "  "}
        {node.name}
        {node.record && (
          <span style={{ color: "#8b949e", marginLeft: 8, fontSize: 11 }}>
            {node.record.metadata.type}
          </span>
        )}
      </div>
      {expanded &&
        Array.from(node.children.values()).map((child) => (
          <TreeNodeView
            key={child.fullPath}
            node={child}
            depth={depth + 1}
            onSelect={onSelect}
          />
        ))}
    </div>
  );
}

export function TreeBrowser({ onSelect }: { onSelect: (uri: string) => void }) {
  const [tree, setTree] = useState<TreeNode | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listRecords("")
      .then((records) => setTree(buildTree(records)))
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <div style={{ color: "#f85149" }}>Error: {error}</div>;
  if (!tree) return <div>Loading...</div>;

  return (
    <div>
      {Array.from(tree.children.values()).map((child) => (
        <TreeNodeView
          key={child.fullPath}
          node={child}
          depth={0}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}
