import EntryScreen from "./components/EntryScreen.jsx";
import ChatRoom from "./components/ChatRoom.jsx";
import { useChatRoom } from "./useChatRoom.js";

export default function App() {
  const chat = useChatRoom();

  if (chat.connecting) {
    return (
      <div className="entry-bg min-h-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 animate-fade-in">
          <div className="relative w-10 h-10">
            <div className="absolute inset-0 rounded-full bg-accent-soft" />
            <div className="absolute inset-0 rounded-full border-2 border-accent border-t-transparent animate-spin" />
          </div>
          <div className="text-sm text-neutral-500">Connecting…</div>
        </div>
      </div>
    );
  }

  if (!chat.me) {
    return <EntryScreen onSubmit={chat.join} />;
  }

  return (
    <ChatRoom
      me={chat.me}
      online={chat.online}
      globalMsgs={chat.globalMsgs}
      dmTabs={chat.dmTabs}
      dmMsgs={chat.dmMsgs}
      activeTab={chat.activeTab}
      setActiveTab={chat.setActiveTab}
      unread={chat.unread}
      openDm={chat.openDm}
      closeDm={chat.closeDm}
      sendGlobal={chat.sendGlobal}
      sendDm={chat.sendDm}
      onLeave={chat.leave}
    />
  );
}
