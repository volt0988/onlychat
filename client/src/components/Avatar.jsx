// Carefully picked, slightly muted tones that still read distinctly against
// white. Avoiding pure-bright primaries so avatars don't fight the accent.
const PALETTE = [
  "#ef4444", "#f97316", "#f59e0b", "#65a30d", "#10b981",
  "#0d9488", "#0891b2", "#3b82f6", "#6366f1", "#8b5cf6",
  "#c026d3", "#db2777",
];

function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export default function Avatar({ name, id, size = 32, ring = false }) {
  const color = PALETTE[hash(id || name || "x") % PALETTE.length];
  const initial = (name || "?").trim().charAt(0).toUpperCase();
  return (
    <div
      className={
        "flex items-center justify-center rounded-full text-white font-semibold select-none " +
        (ring ? "ring-2 ring-white" : "")
      }
      style={{
        background: color,
        width: size,
        height: size,
        fontSize: Math.floor(size * 0.42),
        boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.2)",
      }}
    >
      {initial}
    </div>
  );
}
