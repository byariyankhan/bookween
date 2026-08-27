"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ConversationActionsSheet } from "@/components/messages/conversation-actions-sheet";
import { ConversationAvatar, ConversationRow } from "@/components/messages/conversation-row";
import { MessageComposer } from "@/components/messages/message-composer";
import { MessageRequestPanel } from "@/components/messages/message-request-panel";
import { MessageThread } from "@/components/messages/message-thread";
import { NewChatPicker } from "@/components/messages/new-chat-picker";
import { DotsIcon, PencilIcon, SearchIcon, XIcon } from "@/components/ui/icons";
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

// 07.01 Messages List — back / "Chats" / New chat, a search field, the
// All / Unread / Requests pills, then the rows.
export function MessagesListPage() {
  const router = useRouter();
  const { data: session, isPending } = useMountedSession();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [newChatOpen, setNewChatOpen] = useState(false);

  useEffect(() => {
    if (!session) return;
    fetch("/api/messages")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { conversations: ConversationSummary[] } | null) => {
        if (data) setConversations(data.conversations);
      });
  }, [session]);

  useEffect(() => {
    if (!isPending && !session) router.replace("/login");
  }, [isPending, router, session]);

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

  if (isPending || !session) return <main className="min-h-screen bg-canvas" />;

  return (
    <main className="fixed inset-0 overflow-y-auto bg-canvas md:hidden">
      <header className="sticky top-0 z-[100] flex h-14 items-center justify-between border-b border-border bg-chrome px-4 shadow-[0_1px_4px_rgb(0_0_0/0.3)]">
        <button
          type="button"
          aria-label="Back"
          onClick={() => router.back()}
          className="flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          <BackIcon />
        </button>
        <h1 className="text-xl font-bold text-text">Chats</h1>
        <button
          type="button"
          aria-label="New chat"
          onClick={() => setNewChatOpen(true)}
          className="flex size-8 items-center justify-center text-accent focus-visible:ring-2 focus-visible:ring-accent"
        >
          <PencilIcon className="size-[22px]" />
        </button>
      </header>

      <label className="mx-4 mt-3 flex h-10 items-center gap-2 rounded-control bg-message-input px-3 text-text-muted">
        <SearchIcon className="size-4" aria-hidden="true" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search messages"
          aria-label="Search messages"
          className="min-w-0 flex-1 bg-transparent text-sm text-text outline-none placeholder:text-text-muted"
        />
      </label>

      <div className="flex gap-2 px-4 pb-2 pt-3">
        {TABS.map((item) => (
          <button
            type="button"
            key={item}
            onClick={() => setTab(item)}
            className={`rounded-[14px] px-3.5 py-1.5 text-[13px] capitalize transition-colors ${
              tab === item
                ? "border border-accent/30 bg-accent/15 font-semibold text-accent"
                : "text-text-muted"
            }`}
          >
            {item}
            {item === "requests" && requestCount > 0 && (
              <span className="ml-1 font-semibold">({requestCount})</span>
            )}
          </button>
        ))}
      </div>

      <div>
        {filtered.length === 0 ? (
          <p className="px-4 py-12 text-center text-sm text-text-muted">
            {tab === "requests"
              ? "No message requests."
              : tab === "unread"
                ? "Nothing unread."
                : "No conversations yet."}
          </p>
        ) : (
          filtered.map((conversation) => (
            <ConversationRow
              key={conversation.id}
              conversation={conversation}
              onOpen={() => router.push(`/messages/${conversation.id}`)}
            />
          ))
        )}
      </div>

      <div className="h-[84px]" aria-hidden="true" />

      {newChatOpen && (
        <NewChatPicker
          currentUserId={session.user.id}
          onClose={() => setNewChatOpen(false)}
          onPicked={(_writer, conversationId) => router.push(`/messages/${conversationId}`)}
        />
      )}
    </main>
  );
}

// 07.02 Chat Conversation, 07.03 Message Request Conversation, and 07.04's
// sheet — one screen, because they are three states of the same thread,
// not three places.
export function MessagesChatPage({ conversationId }: { conversationId: string }) {
  const router = useRouter();
  const { data: session, isPending } = useMountedSession();
  const [conversation, setConversation] = useState<ConversationSummary | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [threadQuery, setThreadQuery] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!session) return;
    fetch("/api/messages")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { conversations: ConversationSummary[] } | null) =>
        setConversation(data?.conversations.find((item) => item.id === conversationId) ?? null),
      );
    fetch(`/api/messages/${conversationId}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { messages: ChatMessage[] } | null) => {
        if (data) setMessages(data.messages);
      });
    void fetch(`/api/messages/${conversationId}/read`, { method: "POST" });
  }, [conversationId, session]);

  useEffect(() => {
    if (!isPending && !session) router.replace("/login");
  }, [isPending, router, session]);

  async function send(text: string) {
    const optimistic: ChatMessage = {
      id: `pending-${Date.now()}`,
      from: "me",
      text,
      createdAt: new Date().toISOString(),
    };
    setMessages((current) => [...current, optimistic]);
    const response = await fetch(`/api/messages/${conversationId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (response.ok) {
      const data = (await response.json()) as { message?: ChatMessage };
      if (data.message) {
        // Swap in the server's real id and timestamp — the optimistic one
        // carried the sender's clock, which is not what anyone else sees.
        setMessages((current) =>
          current.map((message) => (message.id === optimistic.id ? data.message! : message)),
        );
      }
    }
  }

  async function respondToRequest(action: "accept" | "decline") {
    if (busy) return;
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
    setConversation((current) => (current ? { ...current, isRequest: false } : current));
    setBusy(false);
  }

  const visibleMessages = useMemo(() => {
    const query = threadQuery.trim().toLowerCase();
    if (!query) return messages;
    return messages.filter((message) => message.text.toLowerCase().includes(query));
  }, [messages, threadQuery]);

  if (isPending || !session || !conversation) return <main className="min-h-screen bg-canvas" />;

  return (
    <main className="fixed inset-0 z-[110] flex h-[100dvh] flex-col overflow-hidden bg-canvas md:hidden">
      <header className="flex h-[60px] shrink-0 items-center gap-2.5 bg-chrome px-3 shadow-[0_1px_4px_rgb(0_0_0/0.3)]">
        <button
          type="button"
          aria-label="Back to chats"
          onClick={() => router.push("/messages")}
          className="flex size-8 items-center justify-center text-text"
        >
          <BackIcon />
        </button>
        {conversation.profileHref ? (
          <Link
            href={conversation.profileHref}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-control focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ConversationAvatar conversation={conversation} size={36} />
            <ChatHeaderName conversation={conversation} />
          </Link>
        ) : (
          <span className="flex min-w-0 flex-1 items-center gap-2.5">
            <ConversationAvatar conversation={conversation} size={36} />
            <ChatHeaderName conversation={conversation} />
          </span>
        )}
        {!conversation.isRequest && (
          <button
            type="button"
            aria-label="Conversation actions"
            onClick={() => setActionsOpen(true)}
            className="flex size-8 items-center justify-center text-text-muted focus-visible:ring-2 focus-visible:ring-accent"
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
          {searchOpen && (
            <div className="flex shrink-0 items-center gap-2 border-b border-border bg-chrome px-3 py-2">
              <SearchIcon className="size-4 text-text-muted" aria-hidden="true" />
              <input
                autoFocus
                value={threadQuery}
                onChange={(event) => setThreadQuery(event.target.value)}
                placeholder="Search this conversation"
                aria-label="Search this conversation"
                className="min-w-0 flex-1 bg-transparent text-sm text-text outline-none placeholder:text-text-muted"
              />
              <button
                type="button"
                aria-label="Close search"
                onClick={() => {
                  setSearchOpen(false);
                  setThreadQuery("");
                }}
                className="flex size-7 items-center justify-center text-text-muted"
              >
                <XIcon className="size-4" />
              </button>
            </div>
          )}
          <MessageThread
            messages={visibleMessages}
            emptyMessage={
              threadQuery.trim() ? "No messages match that." : "No messages yet — say something."
            }
          />
          <MessageComposer onSend={send} />
        </>
      )}

      {actionsOpen && (
        <ConversationActionsSheet
          conversation={conversation}
          onClose={() => setActionsOpen(false)}
          onSearch={() => setSearchOpen(true)}
          onDeleted={() => router.push("/messages")}
          onBlocked={() => router.push("/messages")}
          onMuteChange={(muted) =>
            setConversation((current) => (current ? { ...current, muted } : current))
          }
        />
      )}
    </main>
  );
}

function ChatHeaderName({ conversation }: { conversation: ConversationSummary }) {
  return (
    <span className="flex min-w-0 flex-col text-left">
      <strong className="flex min-w-0 items-center gap-1.5 text-base font-semibold text-text">
        <span className="truncate">{conversation.name}</span>
        <WriterBadge slug={conversation.badgeSlug} className="size-3.5 shrink-0" />
      </strong>
      {/* Real presence, not an "Active now" that is always on: the same
          lastSeenAt the profile pages read. */}
      <span className={`text-[11px] ${conversation.online ? "text-online" : "text-text-muted"}`}>
        {conversation.online ? "Active now" : formatLastSeen(conversation.lastSeenAt)}
      </span>
    </span>
  );
}
