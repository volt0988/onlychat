import Avatar from "./Avatar.jsx";
import { flagFor, signFor } from "../countries.js";

export default function Sidebar({ online, me, onOpenDm, unread }) {
  const others = online.filter((u) => u.id !== me?.id);
  return (
    <aside className="w-[230px] shrink-0 border-r border-neutral-200 bg-neutral-50/70 flex flex-col">
      <div className="px-4 py-3.5 border-b border-neutral-200/80">
        <div className="flex items-center gap-2">
          <span className="relative inline-flex">
            <span className="absolute inline-flex h-2 w-2 rounded-full bg-emerald-400 opacity-75 animate-pulse-dot" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          <div className="text-[11px] uppercase tracking-[0.08em] text-neutral-500 font-medium">
            Online now
          </div>
        </div>
        <div className="text-sm font-semibold text-neutral-900 mt-1 tabular">
          {online.length} {online.length === 1 ? "person" : "people"}
        </div>
      </div>
      <div className="flex-1 overflow-y-auto scroll-quiet py-1">
        {others.length === 0 && (
          <div className="px-4 py-8 text-xs text-neutral-500 text-center leading-relaxed">
            You're the only one here.
            <br />
            Hang tight.
          </div>
        )}
        {others.map((u) => {
          const hasUnread = !!unread[u.id];
          return (
            <button
              key={u.id}
              onClick={() => onOpenDm(u)}
              className="group w-full text-left px-2.5 mx-1 my-0.5 py-2 rounded-lg hover:bg-white hover:shadow-card transition-all flex items-start gap-2.5"
            >
              <div className="relative shrink-0">
                <Avatar name={u.name} id={u.id} size={32} />
                {hasUnread && (
                  <span className="absolute -top-0.5 -right-0.5 block w-2.5 h-2.5 rounded-full bg-accent ring-2 ring-neutral-50 animate-pulse-dot" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-medium text-neutral-900 truncate">
                    {u.name}
                  </span>
                  {u.tag && (
                    <span className="text-[11px] text-neutral-400 tabular">
                      #{u.tag}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-neutral-500 mt-0.5 flex items-center gap-1.5">
                  <span
                    className="text-neutral-600"
                    title={u.gender}
                    aria-label={u.gender}
                  >
                    {signFor(u.gender)}
                  </span>
                  <span className="tabular">{u.age}</span>
                  <span className="text-neutral-300">·</span>
                  <span aria-hidden className="leading-none">
                    {flagFor(u.country)}
                  </span>
                  <span className="truncate">{u.country}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
