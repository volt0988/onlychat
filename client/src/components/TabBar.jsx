export default function TabBar({ tabs, active, onSelect, onClose, unread }) {
  return (
    <div className="flex items-stretch border-b border-neutral-200 bg-white/80 backdrop-blur-sm overflow-x-auto scroll-quiet">
      <TabButton
        label={
          <span className="flex items-center gap-1.5">
            <span aria-hidden>🌐</span>
            <span>Global lounge</span>
          </span>
        }
        active={active === "global"}
        onClick={() => onSelect("global")}
      />
      {tabs.map((t) => (
        <TabButton
          key={t.otherId}
          label={
            <span className="flex items-center gap-1.5">
              <span className="truncate max-w-[160px]">{t.other.name}</span>
              {t.other.tag && (
                <span className="text-neutral-400 tabular text-xs">
                  #{t.other.tag}
                </span>
              )}
              {unread[t.otherId] && active !== t.otherId && (
                <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse-dot" />
              )}
            </span>
          }
          active={active === t.otherId}
          onClick={() => onSelect(t.otherId)}
          onClose={() => onClose(t.otherId)}
        />
      ))}
    </div>
  );
}

function TabButton({ label, active, onClick, onClose }) {
  return (
    <div
      className={
        "group relative flex items-center px-4 py-2.5 text-[13px] cursor-pointer select-none transition-colors " +
        (active
          ? "text-neutral-900 font-medium bg-white"
          : "text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50")
      }
      onClick={onClick}
    >
      <span className="flex items-center">{label}</span>
      {onClose && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="ml-2 -mr-1 w-5 h-5 rounded-md hover:bg-neutral-200 flex items-center justify-center text-neutral-400 hover:text-neutral-700 opacity-60 group-hover:opacity-100 transition-opacity text-sm leading-none"
          aria-label="Close tab"
        >
          ×
        </button>
      )}
      <span
        aria-hidden
        className={
          "absolute left-3 right-3 -bottom-px h-[2px] rounded-full bg-accent transition-opacity " +
          (active ? "opacity-100" : "opacity-0")
        }
      />
    </div>
  );
}
