import { useCallback, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

const SESSION_KEY = "onlychat_session";
const MSG_KEY = "onlychat_messages";
// Dev: Vite runs on :5174 but the Socket.io server is on :3002.
// Prod: client is served from the same Express that owns Socket.io, so
// same-origin works without any URL rewriting.
const SERVER_URL =
  import.meta.env.VITE_SERVER_URL ||
  (import.meta.env.DEV
    ? window.location.origin.replace(/:\d+$/, ":3002")
    : window.location.origin);

const readSession = () => {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};
const writeSession = (s) =>
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(s));
const clearSession = () => {
  sessionStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(MSG_KEY);
};

const readMsgs = () => {
  try {
    const raw = sessionStorage.getItem(MSG_KEY);
    if (!raw) return { global: [], dms: {} };
    const parsed = JSON.parse(raw);
    return {
      global: Array.isArray(parsed.global) ? parsed.global : [],
      dms: parsed.dms && typeof parsed.dms === "object" ? parsed.dms : {},
    };
  } catch {
    return { global: [], dms: {} };
  }
};
const writeMsgs = (global, dms) => {
  try {
    sessionStorage.setItem(MSG_KEY, JSON.stringify({ global, dms }));
  } catch {
    // sessionStorage quota exceeded — drop silently; feed stays in memory
  }
};

const appendUnique = (arr, msg) => {
  if (!msg?.id) return [...arr, msg];
  if (arr.some((m) => m.id === msg.id)) return arr;
  return [...arr, msg];
};

export function useChatRoom() {
  // hydrate messages synchronously from sessionStorage so the UI never flashes empty
  const initialMsgs = readMsgs();

  const [me, setMe] = useState(null);
  const [online, setOnline] = useState([]);
  const [globalMsgs, setGlobalMsgs] = useState(initialMsgs.global);
  const [dmTabs, setDmTabs] = useState([]);
  const [dmMsgs, setDmMsgs] = useState(initialMsgs.dms);
  const [activeTab, setActiveTab] = useState("global");
  const [unread, setUnread] = useState({});
  const [connecting, setConnecting] = useState(true);
  const [error, setError] = useState(null);
  const socketRef = useRef(null);
  const meRef = useRef(null);
  const activeRef = useRef("global");

  useEffect(() => {
    activeRef.current = activeTab;
    if (activeTab !== "global") {
      setUnread((u) => {
        if (!u[activeTab]) return u;
        const n = { ...u };
        delete n[activeTab];
        return n;
      });
    }
  }, [activeTab]);

  const persist = useCallback((user, tabs) => {
    if (!user) return;
    writeSession({
      id: user.id,
      name: user.name,
      tag: user.tag,
      gender: user.gender,
      age: user.age,
      country: user.country,
      sessionToken: user.sessionToken,
      openDms: tabs.map((t) => t.otherId),
    });
  }, []);

  // --- socket lifecycle ---
  useEffect(() => {
    const s = io(SERVER_URL, { transports: ["websocket", "polling"] });
    socketRef.current = s;

    s.on("connect", () => {
      const saved = readSession();
      if (saved?.sessionToken) {
        s.emit("resume", { sessionToken: saved.sessionToken }, (resp) => {
          if (resp?.ok) {
            const user = { ...resp.user };
            meRef.current = user;
            setMe(user);
            setOnline(resp.online || []);
            const tabs = (saved.openDms || [])
              .map((oid) => (resp.online || []).find((u) => u.id === oid))
              .filter(Boolean)
              .map((u) => ({ otherId: u.id, other: u }));
            setDmTabs(tabs);
            for (const t of tabs) s.emit("dm:open", { otherId: t.otherId });
            setConnecting(false);
          } else {
            // server dropped the session (grace expired). Identity is gone —
            // so wipe the stored message history too; nothing to show.
            clearSession();
            setGlobalMsgs([]);
            setDmMsgs({});
            setConnecting(false);
          }
        });
      } else {
        setConnecting(false);
      }
    });

    s.on("connect_error", (e) => setError(e.message));

    s.on("presence:update", (list) => setOnline(list));

    s.on("presence:leave", ({ id }) => {
      setDmTabs((tabs) => tabs.filter((t) => t.otherId !== id));
    });

    s.on("global:message", (msg) => {
      setGlobalMsgs((m) => appendUnique(m, msg));
    });

    s.on("dm:opened", ({ other }) => {
      setDmTabs((tabs) => {
        if (tabs.some((t) => t.otherId === other.id)) return tabs;
        return [...tabs, { otherId: other.id, other }];
      });
    });

    s.on("dm:message", (msg) => {
      const my = meRef.current;
      if (!my) return;
      const otherId =
        msg.senderId === my.id ? msg.recipientId : msg.senderId;
      setDmMsgs((d) => ({
        ...d,
        [otherId]: appendUnique(d[otherId] || [], msg),
      }));
      if (msg.senderId !== my.id && activeRef.current !== otherId) {
        setUnread((u) => ({ ...u, [otherId]: true }));
      }
    });

    s.on("dm:system", ({ otherId, text }) => {
      setDmMsgs((d) => {
        const msg = {
          id: `sys-${Date.now()}-${Math.random()}`,
          system: true,
          body: text,
          sentAt: Date.now(),
        };
        return { ...d, [otherId]: appendUnique(d[otherId] || [], msg) };
      });
    });

    return () => {
      s.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // persist identity + tab list whenever they change
  useEffect(() => {
    if (me) persist(me, dmTabs);
  }, [me, dmTabs, persist]);

  // V2: persist message history whenever it changes, but only while signed in.
  // Before join (me === null) and after leave we do not write, so the Leave
  // button's clearSession() stays authoritative.
  useEffect(() => {
    if (!me) return;
    writeMsgs(globalMsgs, dmMsgs);
  }, [me, globalMsgs, dmMsgs]);

  // --- popstate leave (back/forward away from chat route) ---
  useEffect(() => {
    if (me && window.history.state?.chat !== true) {
      window.history.pushState({ chat: true }, "");
    }
    const onPop = () => {
      if (meRef.current) leave();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  const join = useCallback(
    ({ name, gender, age, country }) =>
      new Promise((resolve) => {
        const s = socketRef.current;
        if (!s) return resolve({ ok: false, error: "Not connected" });
        s.emit("join", { name, gender, age, country }, (resp) => {
          if (resp?.ok) {
            meRef.current = resp.user;
            setMe(resp.user);
            // fresh join = fresh history
            setGlobalMsgs([]);
            setDmMsgs({});
            writeMsgs([], {});
            persist(resp.user, []);
          }
          resolve(resp);
        });
      }),
    [persist]
  );

  const leave = useCallback(() => {
    const s = socketRef.current;
    if (s) s.emit("leave");
    clearSession();
    meRef.current = null;
    setMe(null);
    setOnline([]);
    setGlobalMsgs([]);
    setDmTabs([]);
    setDmMsgs({});
    setUnread({});
    setActiveTab("global");
  }, []);

  const openDm = useCallback((userPublic) => {
    const s = socketRef.current;
    if (!s || !userPublic) return;
    setDmTabs((tabs) => {
      if (tabs.some((t) => t.otherId === userPublic.id)) return tabs;
      return [...tabs, { otherId: userPublic.id, other: userPublic }];
    });
    setActiveTab(userPublic.id);
    s.emit("dm:open", { otherId: userPublic.id });
  }, []);

  const closeDm = useCallback((otherId) => {
    const s = socketRef.current;
    if (s) s.emit("dm:close", { otherId });
    setDmTabs((tabs) => tabs.filter((t) => t.otherId !== otherId));
    setDmMsgs((d) => {
      const n = { ...d };
      delete n[otherId];
      return n;
    });
    setUnread((u) => {
      const n = { ...u };
      delete n[otherId];
      return n;
    });
    setActiveTab((t) => (t === otherId ? "global" : t));
  }, []);

  const sendGlobal = useCallback((body) => {
    const s = socketRef.current;
    if (!s) return;
    s.emit("global:message", { body });
  }, []);

  const sendDm = useCallback((otherId, body) => {
    const s = socketRef.current;
    if (!s) return;
    s.emit("dm:message", { otherId, body });
  }, []);

  return {
    me,
    online,
    globalMsgs,
    dmTabs,
    dmMsgs,
    activeTab,
    setActiveTab,
    unread,
    connecting,
    error,
    join,
    leave,
    openDm,
    closeDm,
    sendGlobal,
    sendDm,
  };
}
