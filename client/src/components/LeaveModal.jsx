import { useEffect } from "react";

export default function LeaveModal({ open, onStay, onLeave }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onStay();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onStay]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-sm animate-backdrop-in"
      onClick={onStay}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white border border-neutral-200 shadow-soft p-6 animate-modal-in"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-full bg-red-50 text-red-600 flex items-center justify-center text-base">
            ⚠
          </div>
          <div className="flex-1">
            <h2 className="text-[15px] font-semibold text-neutral-900">
              Leave the chat?
            </h2>
            <p className="mt-1.5 text-[13px] text-neutral-600 leading-relaxed">
              Your conversations, your name, your session — all of it
              disappears the moment you leave.
            </p>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button
            onClick={onStay}
            className="px-4 py-2 rounded-lg border border-neutral-300 bg-white text-sm text-neutral-700 hover:bg-neutral-50 active:translate-y-px transition-all"
          >
            Stay
          </button>
          <button
            onClick={onLeave}
            className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700 active:translate-y-px transition-all shadow-card"
          >
            Leave & wipe
          </button>
        </div>
      </div>
    </div>
  );
}
