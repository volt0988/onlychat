import { useMemo, useState } from "react";
import { flagFor, signFor } from "../countries.js";
import Avatar from "./Avatar.jsx";
import EnvBadge from "./EnvBadge.jsx";
import Sidebar from "./Sidebar.jsx";
import TabBar from "./TabBar.jsx";
import MessageFeed from "./MessageFeed.jsx";
import Composer from "./Composer.jsx";
import LeaveModal from "./LeaveModal.jsx";

export default function ChatRoom({
  me,
  online,
  globalMsgs,
  dmTabs,
  dmMsgs,
  activeTab,
  setActiveTab,
  unread,
  openDm,
  closeDm,
  sendGlobal,
  sendDm,
  onLeave,
}) {
  const [leaveOpen, setLeaveOpen] = useState(false);

  const messages = useMemo(() => {
    if (activeTab === "global") return globalMsgs;
    return dmMsgs[activeTab] || [];
  }, [activeTab, globalMsgs, dmMsgs]);

  const activeDm = dmTabs.find((t) => t.otherId === activeTab);
  const placeholder =
    activeTab === "global"
      ? "Message the global lounge…"
      : activeDm
      ? `Message ${activeDm.other.name}${
          activeDm.other.tag ? "#" + activeDm.other.tag : ""
        }…`
      : "Type a message…";

  const handleSend = (text) => {
    if (activeTab === "global") sendGlobal(text);
    else sendDm(activeTab, text);
  };

  return (
    <div className="h-full flex flex-col bg-white">
      {/* Top bar */}
      <header className="h-14 shrink-0 flex items-center justify-between px-4 border-b border-neutral-200 bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-accent text-white flex items-center justify-center text-[13px] font-semibold tracking-tight">
            Oc
          </div>
          <span className="text-sm font-semibold tracking-tight">
            OnlyChat<span className="text-neutral-400">.com</span>
          </span>
          <EnvBadge />
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 pl-1 pr-3 py-1 rounded-full bg-neutral-100 border border-neutral-200/70 text-xs text-neutral-700">
            <Avatar name={me.name} id={me.id} size={22} ring />
            <span className="font-medium text-neutral-900">
              {me.name}
              {me.tag && (
                <span className="text-neutral-400 tabular"> #{me.tag}</span>
              )}
            </span>
            <span
              className="text-sm leading-none text-neutral-600"
              title={me.gender}
              aria-label={me.gender}
            >
              {signFor(me.gender)}
            </span>
            <span className="tabular">{me.age}</span>
            <span className="text-neutral-300">·</span>
            <span className="flex items-center gap-1">
              <span aria-hidden className="leading-none">
                {flagFor(me.country)}
              </span>
              <span>{me.country}</span>
            </span>
          </div>
          <button
            onClick={() => setLeaveOpen(true)}
            className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 active:translate-y-px transition-all shadow-card"
          >
            Leave
          </button>
        </div>
      </header>

      {/* Body */}
      <div className="flex-1 flex min-h-0">
        <Sidebar
          online={online}
          me={me}
          onOpenDm={openDm}
          unread={unread}
        />
        <main className="flex-1 flex flex-col min-w-0">
          <TabBar
            tabs={dmTabs}
            active={activeTab}
            onSelect={setActiveTab}
            onClose={closeDm}
            unread={unread}
          />
          <MessageFeed messages={messages} meId={me.id} />
          <Composer onSend={handleSend} placeholder={placeholder} />
        </main>
      </div>

      <LeaveModal
        open={leaveOpen}
        onStay={() => setLeaveOpen(false)}
        onLeave={() => {
          setLeaveOpen(false);
          onLeave();
        }}
      />
    </div>
  );
}
