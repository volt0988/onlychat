// Reads the runtime environment from window.__ENV__ (injected by the server
// when it serves index.html in production) or falls back to Vite's build
// mode in dev. Renders a single pill; returns null in production.
function detectEnv() {
  const runtime =
    typeof window !== "undefined" && window.__ENV__ && window.__ENV__.app;
  if (runtime) return runtime;
  if (import.meta.env.DEV) return "development";
  return "production";
}

const STYLES = {
  development: {
    label: "dev",
    className:
      "text-[10px] font-medium uppercase tracking-wider text-neutral-600 bg-neutral-100 border border-neutral-200",
  },
  staging: {
    label: "staging",
    className:
      "text-[10px] font-medium uppercase tracking-wider text-amber-800 bg-amber-100 border border-amber-200",
  },
};

export default function EnvBadge({ className = "" }) {
  const env = detectEnv();
  if (env === "production") return null;
  const style = STYLES[env] || STYLES.development;
  return (
    <span
      className={
        "px-1.5 py-0.5 rounded " + style.className + " " + className
      }
      title={`Environment: ${env}`}
    >
      {style.label}
    </span>
  );
}

export { detectEnv };
