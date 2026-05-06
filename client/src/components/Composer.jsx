import { useEffect, useRef, useState } from "react";

const MAX = 500;

export default function Composer({ onSend, placeholder }) {
  const [value, setValue] = useState("");
  const ref = useRef(null);

  // Auto-grow textarea up to a cap
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = Math.min(el.scrollHeight, 160) + "px";
  }, [value]);

  const send = () => {
    const v = value.trim();
    if (!v) return;
    onSend(v.slice(0, MAX));
    setValue("");
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const near = value.length >= MAX - 40;

  return (
    <div className="border-t border-neutral-200 bg-white px-4 py-3">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-end gap-2">
          <div className="flex-1 rounded-xl border border-neutral-300 bg-white focus-within:border-accent focus-within:shadow-focus transition-shadow">
            <textarea
              ref={ref}
              rows={1}
              value={value}
              maxLength={MAX}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={placeholder || "Type a message…"}
              className="w-full resize-none bg-transparent px-3.5 py-2.5 text-sm placeholder:text-neutral-400 focus:outline-none max-h-40"
            />
          </div>
          <button
            onClick={send}
            disabled={!value.trim()}
            className="shrink-0 rounded-xl bg-accent text-white text-sm px-4 py-2.5 font-medium hover:bg-accent-hover active:translate-y-px transition-all shadow-card disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Send
          </button>
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[11px] text-neutral-400">
          <span className="flex items-center gap-1.5">
            <kbd>Enter</kbd>
            <span>send</span>
            <span className="text-neutral-300">·</span>
            <kbd>Shift</kbd>
            <span className="text-neutral-300">+</span>
            <kbd>Enter</kbd>
            <span>newline</span>
          </span>
          <span
            className={
              "tabular transition-colors " +
              (near ? "text-amber-600 font-medium" : "text-neutral-400")
            }
          >
            {value.length}/{MAX}
          </span>
        </div>
      </div>
    </div>
  );
}
