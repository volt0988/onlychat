import { useEffect, useRef } from "react";
import { flagFor, signFor } from "../countries.js";

function sameGroup(a, b) {
  if (!a || !b) return false;
  if (a.system || b.system) return false;
  if (a.senderId !== b.senderId) return false;
  return (b.sentAt || 0) - (a.sentAt || 0) < 60_000;
}

export default function MessageFeed({ messages, meId }) {
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  return (
    <div className="flex-1 overflow-y-auto scroll-quiet px-6 py-6 bg-neutral-50/40">
      {messages.length === 0 && (
        <div className="text-center text-sm text-neutral-400 mt-16 flex flex-col items-center gap-2">
          <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center text-lg">
            💬
          </div>
          <div>No messages yet. Say hi.</div>
        </div>
      )}
      <div className="flex flex-col gap-1 max-w-3xl mx-auto">
        {messages.map((m, i) => {
          if (m.system) {
            return (
              <div
                key={m.id}
                className="my-3 text-center text-[11px] text-neutral-500 animate-fade-in"
              >
                <span className="inline-block px-2.5 py-1 rounded-full bg-neutral-100 border border-neutral-200/70">
                  {m.body}
                </span>
              </div>
            );
          }
          const mine = m.senderId === meId;
          const prev = messages[i - 1];
          const next = messages[i + 1];
          const groupedWithPrev = sameGroup(prev, m);
          const groupedWithNext = sameGroup(m, next);

          return (
            <div
              key={m.id}
              className={
                "flex flex-col max-w-[78%] animate-fade-in " +
                (mine ? "self-end items-end" : "self-start items-start") +
                (groupedWithPrev ? " mt-0.5" : " mt-3")
              }
            >
              {!groupedWithPrev && (
                <div
                  className={
                    "text-[11px] text-neutral-500 mb-1 px-1 flex items-center gap-1 flex-wrap " +
                    (mine ? "justify-end" : "")
                  }
                >
                  <span className="font-medium text-neutral-700">
                    {m.senderName}
                  </span>
                  {m.senderTag && (
                    <span className="text-neutral-400 tabular">
                      #{m.senderTag}
                    </span>
                  )}
                  <span
                    className="text-neutral-600"
                    title={m.senderGender}
                    aria-label={m.senderGender}
                  >
                    {signFor(m.senderGender)}
                  </span>
                  <span className="tabular">{m.senderAge}</span>
                  <span className="text-neutral-300">·</span>
                  <span aria-hidden className="leading-none">
                    {flagFor(m.senderCountry)}
                  </span>
                  <span>{m.senderCountry}</span>
                </div>
              )}
              <div
                className={
                  "px-3.5 py-2 text-sm whitespace-pre-wrap break-words leading-relaxed " +
                  (mine
                    ? "bg-accent text-white shadow-bubble"
                    : "bg-white text-neutral-900 border border-neutral-200/80 shadow-bubble") +
                  " " +
                  bubbleRadius(mine, groupedWithPrev, groupedWithNext)
                }
              >
                {m.body}
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
    </div>
  );
}

function bubbleRadius(mine, groupedWithPrev, groupedWithNext) {
  // Tail and cluster the bubbles: flatten the corner that touches the
  // neighbor above/below in a same-sender group, keep the outer tail sharp.
  const base = "rounded-2xl";
  const tailSide = mine ? "rounded-br-md" : "rounded-bl-md";
  const topClamp = mine ? "rounded-tr-md" : "rounded-tl-md";
  const botClamp = mine ? "rounded-br-md" : "rounded-bl-md";
  let cls = base;
  if (groupedWithPrev) cls += " " + topClamp;
  if (groupedWithNext) cls += " " + botClamp;
  if (!groupedWithNext) cls += " " + tailSide;
  return cls;
}
