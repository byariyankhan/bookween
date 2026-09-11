"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Navbar } from "@/components/navigation/navbar";
import { MobileBottomNav } from "@/components/navigation/mobile-bottom-nav";
import { ConversationActionsSheet } from "@/components/messages/conversation-actions-sheet";
import { ConversationAvatar, ConversationRow } from "@/components/messages/conversation-row";
import { useDeviceId } from "@/lib/message-key-store";
import { usePreviewDecryption } from "@/lib/use-preview-decryption";
import { MessageComposer } from "@/components/messages/message-composer";
import { MessageRequestPanel } from "@/components/messages/message-request-panel";
import { MessageThread } from "@/components/messages/message-thread";
import { pingTyping, useConversationThread } from "@/lib/use-conversation-thread";
import { useMessageEncryption } from "@/lib/use-message-encryption";
import { NewChatPicker } from "@/components/messages/new-chat-picker";
import { DotsIcon, PencilIcon, SearchIcon } from "@/components/ui/icons";
import { WriterBadge } from "@/components/verification/writer-badge";
import type { ChatMessage } from "@/lib/messages";
import { formatLastSeen } from "@/lib/presence";
import { useMountedSession } from "@/lib/use-mounted-session";
import type { ConversationSummary } from "@/server/messages";

const TABS = ["all", "unread", "requests"] as const;
type Tab = (typeof TABS)[number];

function BackIcon() {
  return (
    <svg aria-hidden="true" className="size-3" viewBox="0 0 10 20" fill="none">
      <path d="M8 2 2 10l6 8" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
    </svg>
  );
}

// 07 — Messaging, as ONE screen.
//
// The phone frames are two places: a list, then a thread. 1007:2 (07.05
// Full Messages Page — Desktop) is one place: a 420 sidebar and the thread
// beside it, both on screen at once. So this is a single component holding
// both panes, and which of them you SEE is a breakpoint and a selection —
// not a second component. `/messages` and `/messages/[id]` both render it.
//
// It replaces MessagesListPage + MessagesChatPage, which were `md:hidden`
// at the top level: on a laptop both routes rendered an empty page.
export function MessagesScreen({ conversationId }: { conversationId?: string }) {
  const router = useRouter();
  const { data: session, isPending } = useMountedSession();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [newChatOpen, setNewChatOpen] = useState(false);

  // Keyed by the thread it belongs to, so switching conversations shows an
  // empty thread by DERIVING it rather than by clearing state in an effect —
  // the latter is a cascading render, and it flashed the previous person's
  // messages for a frame on the way in.
  // Open, poll and "Load earlier" for the open thread — the same hook the
  // navbar popup uses, so the two surfaces read a conversation identically.
  const encryption = useMessageEncryption(session?.user.id ?? null, conversationId ?? null);
  // The list's own previews: the server cannot write one for an encrypted
  // message, so the browser decrypts them itself.
  const previews = usePreviewDecryption(session?.user.id ?? null, conversations);
  // Read straight from the key store, NOT from `encryption.deviceId`. They are
  // the same id, but the encryption hook only publishes it after IndexedDB,
  // a publish and a key fetch have all come back — and the thread's first
  // page goes out long before that. Asked without a device, the server joins
  // no envelopes, and every message in that page reads "sent before this
  // device was authorized". This is the same id the list below already uses.
  const { deviceId, previousDeviceId } = useDeviceId(session?.user.id ?? null);
  const thread = useConversationThread(
    conversationId ?? null,
    Boolean(session && conversationId),
    encryption.open,
    deviceId,
    previousDeviceId,
  );
  const [actionsOpen, setActionsOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!session) return;
    // ?deviceId so each preview arrives with the envelope addressed to this
    // device. Without it the list is a column of blanks on every device but
    // the one that happened to send the last message.
    const query = new URLSearchParams();
    if (deviceId) query.set("deviceId", deviceId);
    // The name this browser used to answer to, so a preview written before it
    // was renamed is still openable here.
    if (previousDeviceId) query.set("formerDeviceId", previousDeviceId);
    fetch(`/api/messages${query.size > 0 ? `?${query}` : ""}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { conversations: ConversationSummary[] } | null) => {
        if (data) setConversations(data.conversations);
      });
    // deviceId is a dependency on purpose: it resolves a moment after the
    // session does, and the first fetch without it returns previews this
    // device cannot open.
  }, [session, deviceId, previousDeviceId]);

  useEffect(() => {
    if (!session || !conversationId) return;
    void fetch(`/api/messages/${conversationId}/read`, { method: "POST" });
  }, [conversationId, session]);

  useEffect(() => {
    if (!isPending && !session) router.replace("/login");
  }, [isPending, router, session]);

  const messages = thread.messages;

  const filtered = useMemo(
    () =>
      conversations.filter((conversation) => {
        const matchesSearch = `${conversation.name} ${conversation.preview}`
          .toLowerCase()
          .includes(search.toLowerCase());
        // Requests live only in their own tab; All/Unread show accepted
        // conversations.
        const matchesTab =
          tab === "requests"
            ? conversation.isRequest
            : tab === "unread"
              ? conversation.unread && !conversation.isRequest
              : !conversation.isRequest;
        return matchesSearch && matchesTab;
      }),
    [conversations, search, tab],
  );

  const requestCount = conversations.filter((conversation) => conversation.isRequest).length;
  const conversation = conversationId
    ? (conversations.find((item) => item.id === conversationId) ?? null)
    : null;

  async function send(text: string) {
    if (!conversationId) return;
    // Encrypt BEFORE anything is drawn or sent. If the key is ready and
    // encryption fails, the send is abandoned rather than falling back to
    // plain text — a message the sender believes is protected must never
    // go out in the clear.
    // Sealed for every device that may read it — the other person's, this
    // reader's others, and this one. Since 0075 that is a set, not a single
    // key: a message sealed only for the peer's newest phone is unreadable on
    // their laptop and on the sender's own other device.
    const body = encryption.canEncrypt
      ? await encryption.seal(text).then((sealed) =>
          sealed
            ? {
                text: sealed.ciphertext,
                encrypted: true,
                senderDeviceId: encryption.deviceId,
                envelopes: sealed.envelopes,
              }
            : null,
        )
      : { text, encrypted: false };
    if (!body) return;

    // The optimistic bubble shows what was TYPED, not the ciphertext: the
    // sender is the one person who does not need to decrypt it.
    const optimistic: ChatMessage = {
      id: `pending-${Date.now()}`,
      from: "me",
      text,
      createdAt: new Date().toISOString(),
    };
    thread.append(optimistic);
    const response = await fetch(`/api/messages/${conversationId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) {
      const data = (await response.json()) as { message?: ChatMessage };
      if (data.message) {
        // Swap in the server's real id and timestamp — the optimistic one
        // carried the sender's clock, which is not what anyone else sees.
        // The text stays what was typed, for the same reason as above.
        thread.replace(optimistic.id, { ...data.message, text, encrypted: false });
      }
    }
  }

  async function respondToRequest(action: "accept" | "decline") {
    if (busy || !conversationId) return;
    setBusy(true);
    const response = await fetch(`/api/messages/${conversationId}/request`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (!response.ok) {
      setBusy(false);
      return;
    }
    if (action === "decline") {
      router.push("/messages");
      return;
    }
    setConversations((current) =>
      current.map((item) => (item.id === conversationId ? { ...item, isRequest: false } : item)),
    );
    setBusy(false);
  }

  function patchConversation(patch: Partial<ConversationSummary>) {
    setConversations((current) =>
      current.map((item) => (item.id === conversationId ? { ...item, ...patch } : item)),
    );
  }

  if (isPending || !session) return <main className="min-h-screen bg-canvas" />;

  const hasThread = conversationId != null;

  return (
    // The desktop navbar is in the DOM at every width, so the page opts out
    // of the global mobile body offsets it would otherwise trigger.
    <div className="mobile-page-no-nav-offset">
      {/* Navbar's own MobileBottomNav can never render here — this wrapper
          is display:none below md, and the bar is md:hidden above it — so
          it is dropped rather than left in the DOM as a second, dead
          "Mobile navigation" landmark beside the real one below. */}
      <div className="hidden md:block">
        <Navbar hideMobileBottomNav />
      </div>

      <div className="md:flex md:h-[calc(100vh-var(--size-nav-height))] md:overflow-hidden">
        {/* --- 420 sidebar / the phone's whole list screen --- */}
        <aside
          className={`fixed inset-0 z-[100] flex-col overflow-y-auto bg-canvas md:static md:z-auto md:w-[420px] md:shrink-0 md:overflow-hidden md:border-r md:border-border ${
            hasThread ? "hidden md:flex" : "flex"
          }`}
        >
          <header className="sticky top-0 z-[100] flex h-14 shrink-0 items-center justify-between border-b border-border bg-chrome px-4 shadow-[0_1px_4px_rgb(0_0_0/0.3)] md:static md:h-auto md:border-0 md:bg-transparent md:px-6 md:pb-0 md:pt-5 md:shadow-none">
            <button
              type="button"
              aria-label="Back"
              onClick={() => router.back()}
              className="tap-target flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent md:hidden"
            >
              <BackIcon />
            </button>
            <h1 className="text-xl font-bold text-text md:text-[22px]">Chats</h1>
            <button
              type="button"
              aria-label="New chat"
              onClick={() => setNewChatOpen(true)}
              className="tap-target flex size-8 items-center justify-center rounded-full text-accent transition-colors focus-visible:ring-2 focus-visible:ring-accent md:size-9 md:border md:border-accent/40 md:bg-accent/10 md:hover:bg-accent/20"
            >
              <PencilIcon className="size-[22px] md:size-4" />
            </button>
          </header>

          <label className="mx-4 mt-3 flex h-10 shrink-0 items-center gap-2 rounded-control bg-message-input px-3 text-text-muted md:mx-6 md:mt-4 md:h-[42px]">
            <SearchIcon className="size-4" aria-hidden="true" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search messages"
              aria-label="Search messages"
              className="min-w-0 flex-1 bg-transparent text-sm text-text outline-none placeholder:text-text-muted"
            />
          </label>

          <div className="flex shrink-0 gap-2 px-4 pb-2 pt-3 md:gap-2.5 md:px-6 md:pb-3 md:pt-4">
            {TABS.map((item) => (
              <button
                type="button"
                key={item}
                onClick={() => setTab(item)}
                className={`rounded-card px-3.5 py-1.5 text-[13px] capitalize transition-colors md:h-8 md:rounded-pill ${
                  tab === item
                    ? "border border-accent/30 bg-accent/15 font-semibold text-accent"
                    : "text-text-muted md:hover:text-text"
                }`}
              >
                {item}
                {item === "requests" && requestCount > 0 && (
                  <span className="ml-1 font-semibold">({requestCount})</span>
                )}
              </button>
            ))}
          </div>

          <div className="md:min-h-0 md:flex-1 md:overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="px-4 py-12 text-center text-sm text-text-muted">
                {tab === "requests"
                  ? "No message requests."
                  : tab === "unread"
                    ? "Nothing unread."
                    : "No conversations yet."}
              </p>
            ) : (
              filtered.map((item) => (
                <ConversationRow
                  key={item.id}
                  conversation={item}
                  active={item.id === conversationId}
                  decryptedPreview={previews[item.id]}
                  onOpen={() => router.push(`/messages/${item.id}`)}
                />
              ))
            )}
          </div>

          {/* The phone reaches this screen from the bottom nav, which this
              route does not render — the spacer keeps the last row clear of
              the home indicator. */}
          <div className="h-[84px] shrink-0 md:hidden" aria-hidden="true" />
        </aside>

        {/* --- the thread / the phone's whole chat screen --- */}
        <section
          className={`fixed inset-0 z-[110] h-[100dvh] flex-col overflow-hidden bg-canvas md:static md:z-auto md:h-auto md:min-w-0 md:flex-1 ${
            hasThread ? "flex" : "hidden md:flex"
          }`}
        >
          {conversation == null ? (
            // 1007:2 always draws a thread open; a laptop arriving at
            // /messages has none selected yet, and saying so beats an
            // empty half-screen.
            <div className="m-auto max-w-[280px] px-6 text-center">
              <p className="text-[15px] font-semibold text-text">No conversation open</p>
              <p className="mt-1.5 text-[13px] leading-5 text-text-muted">
                Pick someone on the left, or start a new chat.
              </p>
            </div>
          ) : (
            <>
              <header className="flex h-[60px] shrink-0 items-center gap-2.5 bg-chrome px-3 shadow-[0_1px_4px_rgb(0_0_0/0.3)] md:h-[76px] md:gap-3.5 md:border-b md:border-border md:bg-transparent md:px-6 md:shadow-none">
                <button
                  type="button"
                  aria-label="Back to chats"
                  onClick={() => router.push("/messages")}
                  className="tap-target flex size-8 items-center justify-center text-text md:hidden"
                >
                  <BackIcon />
                </button>
                {conversation.profileHref ? (
                  <Link
                    href={conversation.profileHref}
                    className="flex min-w-0 flex-1 items-center gap-2.5 rounded-control focus-visible:ring-2 focus-visible:ring-accent md:gap-3.5"
                  >
                    <ConversationAvatar
                      conversation={conversation}
                      size={36}
                      className="md:[&>span:first-child]:size-[46px] md:[&>span:first-child]:text-[17px]"
                    />
                    <ChatHeaderName conversation={conversation} />
                  </Link>
                ) : (
                  <span className="flex min-w-0 flex-1 items-center gap-2.5 md:gap-3.5">
                    <ConversationAvatar
                      conversation={conversation}
                      size={36}
                      className="md:[&>span:first-child]:size-[46px] md:[&>span:first-child]:text-[17px]"
                    />
                    <ChatHeaderName conversation={conversation} />
                  </span>
                )}
                {!conversation.isRequest && (
                  <button
                    type="button"
                    aria-label="Conversation actions"
                    onClick={() => setActionsOpen(true)}
                    className="tap-target flex size-8 items-center justify-center text-text-muted focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <DotsIcon className="size-5" />
                  </button>
                )}
              </header>

              {conversation.isRequest ? (
                <div className="min-h-0 flex-1 overflow-y-auto">
                  <MessageRequestPanel
                    conversation={conversation}
                    messages={messages}
                    busy={busy}
                    onAccept={() => void respondToRequest("accept")}
                    onDelete={() => void respondToRequest("decline")}
                  />
                </div>
              ) : (
                <>
                  <MessageThread
                    messages={messages}
                    className="md:px-10 md:py-7"
                    bubbleClassName="md:max-w-[520px]"
                    emptyMessage="No messages yet — say something."
                    hasEarlier={thread.hasEarlier}
                    loadingEarlier={thread.loadingEarlier}
                    onLoadEarlier={() => void thread.loadEarlier()}
                    otherTyping={thread.otherTyping}
                    otherLastReadAt={thread.otherLastReadAt}
                    encryptionStatus={encryption.status}
                  />
                  <MessageComposer
                    onSend={send}
                    onTyping={conversationId ? () => pingTyping(conversationId) : undefined}
                    className="bg-chrome px-3 pb-[calc(10px+env(safe-area-inset-bottom))] pt-2 shadow-[0_-1px_4px_rgb(0_0_0/0.2)] md:gap-4 md:border-t md:border-border md:bg-transparent md:px-6 md:py-4 md:shadow-none"
                    fieldClassName="md:h-[46px] md:rounded-control md:text-[15px]"
                    sendClassName="md:size-[46px] md:[&>svg]:size-[18px]"
                  />
                </>
              )}
            </>
          )}
        </section>
      </div>

      {newChatOpen && (
        <NewChatPicker
          currentUserId={session.user.id}
          onClose={() => setNewChatOpen(false)}
          onPicked={(_writer, newId) => router.push(`/messages/${newId}`)}
        />
      )}

      {actionsOpen && conversation && (
        <ConversationActionsSheet
          conversation={conversation}
          onClose={() => setActionsOpen(false)}
          onDeleted={() => router.push("/messages")}
          onBlocked={() => router.push("/messages")}
          onMuteChange={(muted) => patchConversation({ muted })}
        />
      )}

      {/* /messages IS one of the five bottom-nav tabs, so landing here must
          not take the tab bar away — without it the only way back to Home,
          Search or Following is the header's back arrow, which is a trap on
          the tab you just tapped. The open THREAD keeps it hidden: that is a
          sub-screen, and its composer owns the bottom edge.

          It renders LAST on purpose. The list pane is `fixed inset-0` at the
          same z-index, so an earlier sibling is painted over by it — the bar
          measured in the right place and was invisible underneath. */}
      {!hasThread && <MobileBottomNav />}
    </div>
  );
}

function ChatHeaderName({ conversation }: { conversation: ConversationSummary }) {
  return (
    <span className="flex min-w-0 flex-col text-left">
      <strong className="flex min-w-0 items-center gap-1.5 text-base font-semibold text-text md:text-[17px]">
        <span className="truncate">{conversation.name}</span>
        <WriterBadge slug={conversation.badgeSlug} className="size-3.5 shrink-0" />
      </strong>
      {/* Real presence, not an "Active now" that is always on: the same
          lastSeenAt the profile pages read. */}
      <span className={`text-[11px] md:text-xs ${conversation.online ? "text-online" : "text-text-muted"}`}>
        {conversation.online ? "Active now" : formatLastSeen(conversation.lastSeenAt)}
      </span>
    </span>
  );
}
