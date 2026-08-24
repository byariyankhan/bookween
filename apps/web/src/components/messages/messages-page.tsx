"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { DotsIcon, PencilIcon, SearchIcon } from "@/components/ui/icons";
import { WriterBadge } from "@/components/verification/writer-badge";
import { useMountedSession } from "@/lib/use-mounted-session";

type Conversation = {
  id: string;
  name: string;
  badgeSlug?: string | null;
  otherUserId?: string;
  profileHref?: string | null;
  initials: string;
  color: string;
  image: string | null;
  online: boolean;
  time: string;
  preview: string;
  unread: boolean;
  isRequest?: boolean;
  kind: "person";
};

type Message = { id: string; from: "me" | "them"; text: string };

const tabs = ["all", "unread", "requests"] as const;
type Tab = (typeof tabs)[number];

function BackIcon() {
  return <svg aria-hidden="true" className="size-3" viewBox="0 0 10 20" fill="none"><path d="M8 2 2 10l6 8" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" /></svg>;
}

function Avatar({ conversation, size = "md" }: { conversation: Pick<Conversation, "initials" | "color" | "image" | "online">; size?: "sm" | "md" }) {
  const sizeClass = size === "sm" ? "size-9 text-[14px]" : "size-11 text-base";
  return (
    <span className="relative inline-flex shrink-0">
      <span
        className={`inline-flex items-center justify-center overflow-hidden rounded-full font-semibold text-text ${sizeClass}`}
        style={{ backgroundColor: conversation.color }}
      >
        {conversation.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- external avatar URL
          <img src={conversation.image} alt="" className="size-full object-cover" />
        ) : (
          conversation.initials
        )}
      </span>
      {conversation.online && (
        <span className={`absolute bottom-0 right-0 rounded-full border-2 border-canvas bg-online ${size === "sm" ? "size-2.5" : "size-3"}`} />
      )}
    </span>
  );
}

function MessageTopBar({ title, onBack, onNew }: { title: string; onBack: () => void; onNew?: () => void }) {
  return <header className="sticky top-0 z-[100] flex h-14 items-center justify-between border-b border-border bg-chrome px-4 shadow-[0_1px_4px_rgb(0_0_0/0.3)]"><button type="button" aria-label="Back" onClick={onBack} className="flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"><BackIcon /></button><h1 className="text-xl font-bold text-text">{title}</h1>{onNew ? <button type="button" aria-label="New chat" onClick={onNew} className="flex size-8 items-center justify-center text-accent focus-visible:ring-2 focus-visible:ring-accent"><PencilIcon className="size-[22px]" /></button> : <span className="size-8" />}</header>;
}

function BottomSafeArea() {
  return <div className="h-[84px] md:hidden" aria-hidden="true" />;
}

export function MessagesListPage() {
  const router = useRouter();
  const { data: session, isPending } = useMountedSession();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [newChatOpen, setNewChatOpen] = useState(false);

  useEffect(() => {
    if (!session) return;
    fetch("/api/messages").then((response) => response.ok ? response.json() : null).then((data: { conversations: Conversation[] } | null) => { if (data) setConversations(data.conversations); });
  }, [session]);

  useEffect(() => { if (!isPending && !session) router.replace("/login"); }, [isPending, router, session]);

  const filtered = useMemo(() => conversations.filter((conversation) => {
    const matchesSearch = `${conversation.name} ${conversation.preview}`.toLowerCase().includes(search.toLowerCase());
    // Requests live only in their own tab; All/Unread show accepted
    // conversations.
    const matchesTab =
      tab === "requests"
        ? Boolean(conversation.isRequest)
        : tab === "unread"
          ? conversation.unread && !conversation.isRequest
          : !conversation.isRequest;
    return matchesSearch && matchesTab;
  }), [conversations, search, tab]);

  // Accept keeps the thread (moves it to All); Delete removes the whole
  // conversation server-side (declined strangers keep no thread).
  async function respondToRequest(conversationId: string, action: "accept" | "decline") {
    const response = await fetch(`/api/messages/${conversationId}/request`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (!response.ok) return;
    setConversations((current) =>
      action === "accept"
        ? current.map((c) => (c.id === conversationId ? { ...c, isRequest: false } : c))
        : current.filter((c) => c.id !== conversationId),
    );
  }

  if (isPending || !session) return <main className="min-h-screen bg-canvas" />;

  return <main className="fixed inset-0 overflow-y-auto bg-canvas pb-0 md:hidden"><MessageTopBar title="Chats" onBack={() => router.back()} onNew={() => setNewChatOpen(true)} /><div><label className="mx-4 mt-3 flex h-10 items-center gap-2 rounded-control bg-message-input px-3 text-text-muted"><SearchIcon className="size-4" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search messages" className="min-w-0 flex-1 bg-transparent text-sm text-text outline-none placeholder:text-text-muted" /></label><div className="flex gap-2 px-4 pb-2 pt-3">{tabs.map((item) => <button type="button" key={item} onClick={() => setTab(item)} className={`rounded-[14px] px-3.5 py-1.5 text-[13px] capitalize ${tab === item ? "border border-accent/30 bg-accent/15 font-semibold text-accent" : "text-text-muted"}`}>{item}</button>)}</div><div>{filtered.map((conversation) => <div key={conversation.id}><button type="button" onClick={() => router.push(`/messages/${conversation.id}`)} className="flex h-[72px] w-full items-center gap-3 border-b border-border px-4 text-left transition-colors active:bg-white/[0.03] focus-visible:ring-2 focus-visible:ring-accent"><Avatar conversation={conversation} /><span className="min-w-0 flex-1"><span className="flex items-baseline gap-1"><span className={`truncate text-[15px] text-text ${conversation.unread ? "font-bold" : "font-medium"}`}>{conversation.name}</span><WriterBadge slug={conversation.badgeSlug} className="size-3.5 shrink-0" /><span className={`shrink-0 text-xs ${conversation.unread ? "text-accent" : "text-text-muted"}`}>&middot; {conversation.time}</span></span><span className={`mt-1 block truncate text-[13px] ${conversation.unread ? "text-body" : "text-text-muted"}`}>{conversation.unread ? conversation.preview : `You: ${conversation.preview}`}</span></span>{conversation.unread && <span className="size-2 shrink-0 rounded-full bg-accent" />}</button>{tab === "requests" && <div className="flex gap-2 border-b border-border px-4 pb-3 pt-1"><button type="button" onClick={() => void respondToRequest(conversation.id, "accept")} className="btn-primary h-8 flex-1 rounded-pill text-xs font-semibold text-accent-contrast">Accept</button><button type="button" onClick={() => void respondToRequest(conversation.id, "decline")} className="h-8 flex-1 rounded-pill border border-border text-xs font-semibold text-text">Delete</button></div>}</div>)}</div><BottomSafeArea /></div>{newChatOpen && <NewChatModal onClose={() => setNewChatOpen(false)} />}</main>;
}

function NewChatModal({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState("");
  return <div className="fixed inset-0 z-[130] flex items-end bg-black/50 md:hidden"><div className="w-full rounded-t-card bg-surface p-5"><div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold text-text">New chat</h2><button type="button" onClick={onClose} className="text-text-muted">&times;</button></div><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search writers" className="h-10 w-full rounded-control bg-message-input px-3 text-sm text-text outline-none" /><p className="mt-4 text-sm text-text-muted">Search results will appear here.</p></div></div>;
}

export function MessagesChatPage({ conversationId }: { conversationId: string }) {
  const router = useRouter();
  const { data: session, isPending } = useMountedSession();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  async function deleteConversation() {
    if (busy) return;
    if (!window.confirm("Delete this conversation? This removes it for both people.")) return;
    setBusy(true);
    await fetch(`/api/messages/${conversationId}`, { method: "DELETE" });
    router.push("/messages");
  }

  async function blockUser() {
    if (busy || !conversation?.otherUserId) return;
    if (!window.confirm(`Block ${conversation.name}? This deletes the conversation and stops all contact.`)) return;
    setBusy(true);
    await fetch(`/api/users/${conversation.otherUserId}/block`, { method: "POST" });
    router.push("/messages");
  }

  useEffect(() => { if (!session) return; fetch("/api/messages").then((response) => response.ok ? response.json() : null).then((data: { conversations: Conversation[] } | null) => setConversation(data?.conversations.find((item) => item.id === conversationId) ?? null)); fetch(`/api/messages/${conversationId}`).then((response) => response.ok ? response.json() : null).then((data: { messages: Message[] } | null) => { if (data) setMessages(data.messages); }); void fetch(`/api/messages/${conversationId}/read`, { method: "POST" }); }, [conversationId, session]);

  useEffect(() => { if (!isPending && !session) router.replace("/login"); }, [isPending, router, session]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  async function send(event: FormEvent) { event.preventDefault(); const text = draft.trim(); if (!text) return; setDraft(""); setMessages((current) => [...current, { id: `pending-${Date.now()}`, from: "me", text }]); await fetch(`/api/messages/${conversationId}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) }); }

  if (isPending || !session || !conversation) return <main className="min-h-screen bg-canvas" />;
  return (
    <main className="fixed inset-0 z-[110] flex h-[100dvh] flex-col overflow-hidden bg-canvas md:hidden">
      <header className="flex h-[60px] shrink-0 items-center gap-2.5 bg-chrome px-3 shadow-[0_1px_4px_rgb(0_0_0/0.3)]">
        <button type="button" aria-label="Back to chats" onClick={() => router.push("/messages")} className="flex size-8 items-center justify-center text-text">
          <BackIcon />
        </button>
        {conversation.profileHref ? (
          <Link href={conversation.profileHref} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-control focus-visible:ring-2 focus-visible:ring-accent">
            <Avatar conversation={conversation} size="sm" />
            <span className="flex min-w-0 flex-col text-left">
              <strong className="flex min-w-0 items-center gap-1.5 truncate text-base font-semibold text-text"><span className="truncate">{conversation.name}</span><WriterBadge slug={conversation.badgeSlug} className="size-3.5" /></strong>
              <span className="text-[11px] text-online">{conversation.online ? "Active now" : "Offline"}</span>
            </span>
          </Link>
        ) : (
          <span className="flex min-w-0 flex-1 items-center gap-2.5">
            <Avatar conversation={conversation} size="sm" />
            <span className="flex min-w-0 flex-col">
              <strong className="flex min-w-0 items-center gap-1.5 truncate text-base font-semibold text-text"><span className="truncate">{conversation.name}</span><WriterBadge slug={conversation.badgeSlug} className="size-3.5" /></strong>
              <span className="text-[11px] text-online">{conversation.online ? "Active now" : "Offline"}</span>
            </span>
          </span>
        )}
        <div className="relative">
          <button type="button" aria-label="More options" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)} className="flex size-8 items-center justify-center text-text-muted focus-visible:ring-2 focus-visible:ring-accent"><DotsIcon className="size-5" /></button>
          {menuOpen && (
            <>
              <button type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)} className="fixed inset-0 z-[135] cursor-default" />
              <div role="menu" className="absolute right-0 top-[calc(100%+6px)] z-[140] w-48 overflow-hidden rounded-card border border-border bg-surface py-1 shadow-[0_8px_24px_rgb(0_0_0/0.4)]">
                <button type="button" disabled={busy} onClick={() => { setMenuOpen(false); void deleteConversation(); }} className="flex w-full items-center px-4 py-2.5 text-left text-sm text-text transition-colors hover:bg-surface-hover disabled:opacity-60">Delete conversation</button>
                <button type="button" disabled={busy} onClick={() => { setMenuOpen(false); void blockUser(); }} className="flex w-full items-center px-4 py-2.5 text-left text-sm text-error transition-colors hover:bg-error/10 disabled:opacity-60">Block {conversation.name.split(" ")[0]}</button>
              </div>
            </>
          )}
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        <div className="flex min-h-full flex-col justify-end gap-2">
          {messages.map((message) => (
            <div key={message.id} className={`flex flex-col gap-0.5 ${message.from === "me" ? "items-end" : "items-start"}`}>
              <p className={`max-w-[75%] rounded-[16px] px-3.5 py-2.5 text-sm leading-[1.45] ${message.from === "me" ? "rounded-br bg-accent/25 text-text" : "rounded-bl bg-surface text-body"}`}>{message.text}</p>
              <span className="text-[10px] text-text-muted">10:32 AM</span>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
      </div>

      <form onSubmit={send} className="flex shrink-0 items-center gap-2 bg-chrome px-3 pb-[calc(10px+env(safe-area-inset-bottom))] pt-2 shadow-[0_-1px_4px_rgb(0_0_0/0.2)]">
        <button type="button" aria-label="Attach file" className="px-1 text-lg text-text-muted">&#x1F4CE;</button>
        <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Type a message..." className="h-10 min-w-0 flex-1 rounded-full bg-message-input px-4 text-sm text-text outline-none placeholder:text-text-muted" />
        <button type="submit" aria-label="Send message" disabled={!draft.trim()} className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-text disabled:opacity-40">&rarr;</button>
      </form>
    </main>
  );
}
