"use client";

import Link from "next/link";
import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  DotsIcon,
  EnvelopeIcon,
  PencilIcon,
  SearchIcon,
} from "@/components/ui/icons";
import type { ChatMessage } from "@/lib/fixtures/messages";
import { WriterBadge } from "@/components/verification/writer-badge";
import { authClient } from "@/lib/auth-client";
import { avatarHexForId } from "@/lib/feed-format";
import { formatLastSeen } from "@/lib/presence";
import {
  announceNavPopoverOpen,
  formatBadgeCount,
  isOtherNavPopoverEvent,
  NAV_POPOVER_OPEN_EVENT,
  OPEN_CONVERSATION_EVENT,
  type OpenConversationDetail,
} from "@/lib/nav-popovers";

const tabs = ["all", "unread", "requests"] as const;
type MessagesTab = (typeof tabs)[number];

// Mirrors src/server/messages.ts's ConversationSummary — kept as a local
// client-safe type since that module imports `db` and can't be imported here.
type ConversationSummary = {
  id: string;
  name: string;
  initials: string;
  color: string;
  image: string | null;
  profileHref: string | null;
  badgeSlug?: string | null;
  otherUserId?: string;
  online: boolean;
  lastSeenAt: string | null;
  time: string;
  preview: string;
  unread: boolean;
  // Message requests (0036): true while this viewer hasn't accepted a
  // stranger's first contact. Optional — locally-started conversations
  // (startConversationWith) are always the viewer's own, never requests.
  isRequest?: boolean;
  kind: "person" | "group";
};

type ComposeWriter = {
  id: string;
  name: string;
  initials: string;
  color: string;
  image: string | null;
  // Real profile code (search API's `username` field) — used to build the
  // new conversation's `profileHref` without a second round trip.
  profileCode: string;
};

const EMPTY_CONVERSATIONS: ConversationSummary[] = [];
const POLL_INTERVAL_MS = 4000;

function AvatarBadge({
  conversation,
  size,
  dotBorder,
  showOnline = true,
}: {
  conversation: Pick<ConversationSummary, "initials" | "color" | "image" | "online">;
  size: "sm" | "md" | "lg";
  dotBorder: string;
  showOnline?: boolean;
}) {
  const sizeClass = {
    sm: "size-6 text-[9px]",
    md: "size-[34px] text-xs",
    lg: "size-[46px] text-[15px]",
  }[size];

  const dotClass = {
    sm: "size-2.5 border-2",
    md: "size-2.5 border-2",
    lg: "size-3 border-[2.5px]",
  }[size];

  return (
    <span className="relative inline-flex shrink-0">
      <span
        className={`inline-flex items-center justify-center overflow-hidden rounded-full font-semibold text-text ${sizeClass}`}
        style={conversation.image ? undefined : { backgroundColor: conversation.color }}
      >
        {conversation.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- external R2 URL
          <img src={conversation.image} alt="" className="size-full object-cover" />
        ) : size === "sm" ? (
          conversation.initials.slice(0, 1)
        ) : (
          conversation.initials
        )}
      </span>
      {showOnline && conversation.online && (
        <span
          aria-label="Online"
          className={`absolute bottom-0 right-0 rounded-full bg-online ${dotClass} ${dotBorder}`}
        />
      )}
    </span>
  );
}

function ConversationRow({
  conversation,
  isSelected,
  onSelect,
}: {
  conversation: ConversationSummary;
  isSelected: boolean;
  onSelect: (conversation: ConversationSummary) => void;
}) {
  return (
    <button
      type="button"
      className={`flex h-[66px] w-full items-center gap-3 px-4 text-left transition-colors hover:bg-text/3 focus-visible:ring-2 focus-visible:ring-accent ${
        isSelected ? "bg-accent/6" : ""
      }`}
      onClick={() => onSelect(conversation)}
    >
      <AvatarBadge conversation={conversation} size="lg" dotBorder="border-popup" />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-1">
          <span
            className={`truncate text-sm text-text ${
              conversation.unread ? "font-bold" : "font-medium"
            }`}
          >
            {conversation.name}
          </span>
          <WriterBadge slug={conversation.badgeSlug} className="size-3.5 shrink-0" />
          <span
            className={`shrink-0 text-[11px] ${
              conversation.unread ? "text-accent" : "text-text-muted"
            }`}
          >
            &middot; {conversation.time}
          </span>
        </span>
        <span
          className={`mt-1 block truncate text-xs ${
            conversation.unread ? "text-body" : "text-text-muted"
          }`}
        >
          {conversation.unread ? conversation.preview : `You: ${conversation.preview}`}
        </span>
      </span>
      {conversation.unread && (
        <span className="size-2.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
      )}
    </button>
  );
}

function ChatBubble({
  conversation,
  message,
}: {
  conversation: ConversationSummary;
  message: ChatMessage;
}) {
  if (message.from === "me") {
    return (
      <div className="flex justify-end">
        <p className="max-w-[250px] rounded-[16px] rounded-br bg-accent px-3 py-2 text-[13px] leading-[19px] text-text">
          {message.text}
        </p>
      </div>
    );
  }

  return (
    <div className="flex items-end gap-2">
      <AvatarBadge
        conversation={conversation}
        size="sm"
        dotBorder="border-popup"
        showOnline={false}
      />
      <p className="max-w-[250px] rounded-[16px] rounded-bl bg-surface px-3 py-2 text-[13px] leading-[19px] text-body">
        {message.text}
      </p>
    </div>
  );
}

function SendArrowIcon() {
  return (
    <svg
      aria-hidden="true"
      className="size-5"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 18 16"
      fill="none"
    >
      <path
        d="M4 8h10M10 4l5 4-5 4"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
      />
    </svg>
  );
}

export function MessagesSystem() {
  const { data: session } = authClient.useSession();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<MessagesTab>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    null,
  );
  const [isMinimized, setIsMinimized] = useState(false);
  const [isChatMenuOpen, setIsChatMenuOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [fetchedConversations, setFetchedConversations] = useState<ConversationSummary[]>([]);
  const [messagesByConversation, setMessagesByConversation] = useState<
    Record<string, ChatMessage[]>
  >({});
  const [isComposing, setIsComposing] = useState(false);
  const [composeQuery, setComposeQuery] = useState("");
  const [composeResults, setComposeResults] = useState<ComposeWriter[]>([]);

  const chatRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Derived, not stored — a logged-out visitor never has anything fetched to
  // show in the first place (see NotificationsSystem for the same pattern).
  const conversations = session ? fetchedConversations : EMPTY_CONVERSATIONS;

  function loadConversations() {
    if (!session) return;
    fetch("/api/messages")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { conversations: ConversationSummary[] } | null) => {
        if (data) setFetchedConversations(data.conversations);
      });
  }

  useEffect(loadConversations, [session]);

  const unreadCount = conversations.filter((conversation) => conversation.unread).length;

  const activeConversation = activeConversationId
    ? conversations.find((conversation) => conversation.id === activeConversationId)
    : undefined;

  // Drop a conversation from the popup after delete/block and close the
  // open chat. Locally-started (not-yet-fetched) conversations just close.
  function removeActiveConversation() {
    const id = activeConversationId;
    setActiveConversationId(null);
    setIsChatMenuOpen(false);
    if (id) setFetchedConversations((current) => current.filter((c) => c.id !== id));
  }

  async function deleteActiveConversation() {
    if (!activeConversation) return;
    if (!window.confirm("Delete this conversation? This removes it for both people.")) return;
    await fetch(`/api/messages/${activeConversation.id}`, { method: "DELETE" });
    removeActiveConversation();
  }

  async function blockActiveUser() {
    if (!activeConversation) return;
    if (!window.confirm(`Block ${activeConversation.name}? This deletes the conversation and stops all contact.`)) return;
    await fetch(`/api/users/${activeConversation.otherUserId}/block`, { method: "POST" });
    removeActiveConversation();
  }

  const visibleConversations = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    return conversations.filter((conversation) => {
      if (activeTab === "unread" && !conversation.unread) {
        return false;
      }

      // Real message requests (0036): a stranger's first contact stays in
      // this tab until accepted (or answered); All/Unread show accepted
      // conversations only.
      if (activeTab === "requests") {
        if (!conversation.isRequest) return false;
      } else if (conversation.isRequest) {
        return false;
      }

      if (!normalizedSearch) {
        return true;
      }

      return (
        conversation.name.toLowerCase().includes(normalizedSearch) ||
        conversation.preview.toLowerCase().includes(normalizedSearch)
      );
    });
  }, [activeTab, conversations, searchTerm]);

  useEffect(() => {
    const restoreTimer = window.setTimeout(() => {
      const storedConversationId = window.sessionStorage.getItem(
        "bookween-active-chat",
      );

      if (storedConversationId) {
        setActiveConversationId(storedConversationId);
        setIsMinimized(
          window.sessionStorage.getItem("bookween-chat-minimized") === "true",
        );
      }
    }, 0);

    return () => window.clearTimeout(restoreTimer);
  }, []);

  useEffect(() => {
    if (activeConversationId) {
      window.sessionStorage.setItem("bookween-active-chat", activeConversationId);
    } else {
      window.sessionStorage.removeItem("bookween-active-chat");
    }
  }, [activeConversationId]);

  useEffect(() => {
    window.sessionStorage.setItem(
      "bookween-chat-minimized",
      isMinimized ? "true" : "false",
    );
  }, [isMinimized]);

  useEffect(() => {
    function handleEscape(event: globalThis.KeyboardEvent) {
      if (event.key !== "Escape") {
        return;
      }

      if (isDropdownOpen) {
        setIsDropdownOpen(false);
      }

      if (activeConversationId) {
        setActiveConversationId(null);
      }
    }

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [activeConversationId, isDropdownOpen]);

  useEffect(() => {
    function handleNavPopoverOpen(event: Event) {
      if (isOtherNavPopoverEvent(event, "messages")) {
        setIsDropdownOpen(false);
      }
    }

    window.addEventListener(NAV_POPOVER_OPEN_EVENT, handleNavPopoverOpen);
    return () =>
      window.removeEventListener(NAV_POPOVER_OPEN_EVENT, handleNavPopoverOpen);
  }, []);

  // Lets a "Message" button on another page (e.g. a profile) open a real
  // conversation here instead of navigating anywhere — this popup is the
  // one place with a real, working chat UI, on both desktop and mobile.
  useEffect(() => {
    function handleOpenConversation(event: Event) {
      const detail = (event as CustomEvent<OpenConversationDetail>).detail;

      setFetchedConversations((current) => {
        if (current.some((item) => item.id === detail.conversationId)) {
          return current;
        }
        return [
          {
            id: detail.conversationId,
            otherUserId: detail.otherUserId,
            name: detail.name,
            initials: detail.initials,
            color: detail.color,
            image: detail.image,
            profileHref: detail.profileHref,
            online: false,
            lastSeenAt: null,
            time: "",
            preview: "",
            unread: false,
            kind: "person",
          },
          ...current,
        ];
      });

      setActiveConversationId(detail.conversationId);
      setIsMinimized(false);
      setIsDropdownOpen(false);
    }

    window.addEventListener(OPEN_CONVERSATION_EVENT, handleOpenConversation);
    return () =>
      window.removeEventListener(OPEN_CONVERSATION_EVENT, handleOpenConversation);
  }, []);

  useEffect(() => {
    if (activeConversation && !isMinimized) {
      inputRef.current?.focus();
      messagesEndRef.current?.scrollIntoView({ block: "end" });
    }
  }, [activeConversation, isMinimized, messagesByConversation]);

  // Loads a conversation's thread on open, then polls while it stays open
  // and un-minimized — the closest approximation of live delivery without
  // standing up a WebSocket server for a message volume this low.
  useEffect(() => {
    if (!activeConversationId || isMinimized) return;
    const conversationId = activeConversationId;

    let cancelled = false;
    function fetchMessages() {
      fetch(`/api/messages/${conversationId}`)
        .then((response) => (response.ok ? response.json() : null))
        .then((data: { messages: ChatMessage[] } | null) => {
          if (!cancelled && data) {
            setMessagesByConversation((current) => ({
              ...current,
              [conversationId]: data.messages,
            }));
          }
        });
    }

    fetchMessages();
    const interval = window.setInterval(fetchMessages, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [activeConversationId, isMinimized]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!isComposing) return;
      const trimmed = composeQuery.trim();
      fetch(`/api/search?q=${encodeURIComponent(trimmed)}`)
        .then((response) => (response.ok ? response.json() : null))
        .then(
          (
            data: {
              writers: { id: string; name: string; initials: string; username: string; image?: string | null }[];
            } | null,
          ) => {
            if (data) {
              setComposeResults(
                data.writers
                  .filter((writer) => writer.id !== session?.user.id)
                  .map((writer) => ({
                    id: writer.id,
                    name: writer.name,
                    initials: writer.initials,
                    // The search API's `color` is the 1-12 Tailwind-class enum
                    // (see AvatarColor), not the literal hex this inline style
                    // needs — recomputed from the same id via the hex variant.
                    color: avatarHexForId(writer.id),
                    image: writer.image ?? null,
                    profileCode: writer.username,
                  })),
              );
            }
          },
        );
    }, 250);

    return () => window.clearTimeout(timer);
  }, [composeQuery, isComposing, session?.user.id]);

  // Accept keeps the thread (moves it to All); Delete removes the whole
  // conversation server-side (declined strangers keep no thread).
  async function respondToRequest(conversationId: string, action: "accept" | "decline") {
    const response = await fetch(`/api/messages/${conversationId}/request`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (!response.ok) return;
    setFetchedConversations((current) =>
      action === "accept"
        ? current.map((conversation) =>
            conversation.id === conversationId ? { ...conversation, isRequest: false } : conversation,
          )
        : current.filter((conversation) => conversation.id !== conversationId),
    );
  }

  function openConversation(conversation: ConversationSummary) {
    setActiveConversationId(conversation.id);
    setIsMinimized(false);
    setIsDropdownOpen(false);
    setIsComposing(false);
    setDraft("");

    if (conversation.unread) {
      setFetchedConversations((current) =>
        current.map((item) =>
          item.id === conversation.id ? { ...item, unread: false } : item,
        ),
      );
      void fetch(`/api/messages/${conversation.id}/read`, { method: "POST" });
    }
  }

  function startComposing() {
    setIsComposing(true);
    setComposeQuery("");
    setComposeResults([]);
  }

  async function startConversationWith(writer: ComposeWriter) {
    const response = await fetch("/api/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: writer.id }),
    });
    if (!response.ok) return;

    const data: { conversationId: string } = await response.json();
    setIsComposing(false);

    setFetchedConversations((current) => {
      if (current.some((item) => item.id === data.conversationId)) return current;
      return [
        {
          id: data.conversationId,
          otherUserId: writer.id,
          name: writer.name,
          initials: writer.initials,
          color: writer.color,
          image: writer.image,
          profileHref: `/id/${writer.profileCode}`,
          online: false,
          lastSeenAt: null,
          time: "",
          preview: "",
          unread: false,
          kind: "person",
        },
        ...current,
      ];
    });

    setActiveConversationId(data.conversationId);
    setIsMinimized(false);
    setIsDropdownOpen(false);
    setDraft("");
  }

  function sendMessage() {
    if (!activeConversation || draft.trim().length === 0) {
      return;
    }

    const text = draft.trim();
    const conversationId = activeConversation.id;
    const optimisticId = `pending-${Date.now()}`;
    setMessagesByConversation((current) => ({
      ...current,
      [conversationId]: [
        ...(current[conversationId] ?? []),
        { id: optimisticId, from: "me", text },
      ],
    }));
    setDraft("");

    fetch(`/api/messages/${conversationId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { message: ChatMessage } | null) => {
        setMessagesByConversation((current) => ({
          ...current,
          [conversationId]: (current[conversationId] ?? []).map((message) =>
            message.id === optimisticId ? (data?.message ?? message) : message,
          ),
        }));
      });

    setFetchedConversations((current) =>
      current.map((item) =>
        item.id === conversationId ? { ...item, preview: text, time: "now" } : item,
      ),
    );
  }

  function handleDraftKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      sendMessage();
    }
  }

  function handleChatKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab" || !chatRef.current) {
      return;
    }

    const focusable = Array.from(
      chatRef.current.querySelectorAll<HTMLElement>(
        'button, [href], input, textarea, select, [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((element) => !element.hasAttribute("disabled"));

    if (focusable.length === 0) {
      return;
    }

    const firstElement = focusable[0];
    const lastElement = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === firstElement) {
      event.preventDefault();
      lastElement.focus();
      return;
    }

    if (!event.shiftKey && document.activeElement === lastElement) {
      event.preventDefault();
      firstElement.focus();
    }
  }

  function toggleDropdown() {
    if (!isDropdownOpen) {
      announceNavPopoverOpen("messages");
      loadConversations();
    } else {
      setIsComposing(false);
    }

    setIsDropdownOpen((current) => !current);
  }

  return (
    <>
      <div className="relative">
        <button
          type="button"
          aria-label="Messages"
          aria-expanded={isDropdownOpen}
          className="relative inline-flex size-11 items-center justify-center rounded-control text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
          onClick={toggleDropdown}
        >
          <EnvelopeIcon className="size-[19px]" aria-hidden="true" />
          {unreadCount > 0 && (
            <span className="absolute right-1.5 top-1.5 flex size-4 items-center justify-center rounded-full bg-accent text-[10px] font-bold leading-none text-text">
              {formatBadgeCount(unreadCount)}
            </span>
          )}
        </button>

        {isDropdownOpen && (
          <>
            <button
              type="button"
              aria-label="Close messages"
              className="fixed inset-0 z-overlay cursor-default bg-black/25"
              onClick={() => setIsDropdownOpen(false)}
            />

            <section
              aria-label="Messages"
              className="fixed bottom-0 left-0 right-0 top-nav z-[80] md:absolute md:bottom-auto md:left-1/2 md:right-auto md:top-[calc(100%+14px)] md:h-[620px] md:w-[380px] md:-translate-x-1/2"
            >
              <span className="absolute -top-2 left-1/2 hidden size-0 -translate-x-1/2 border-x-8 border-b-8 border-x-transparent border-b-popup md:block" />
              <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-popup shadow-[0_8px_32px_rgb(0_0_0/0.5)] md:rounded-card">
                <header className="px-5 pt-[18px]">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[22px] font-bold leading-7 text-text">
                      {isComposing ? "New message" : "Chats"}
                    </h2>
                    <button
                      type="button"
                      aria-label={isComposing ? "Cancel new message" : "Compose message"}
                      className="flex size-[30px] items-center justify-center rounded-full bg-message-input text-accent transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
                      onClick={() => (isComposing ? setIsComposing(false) : startComposing())}
                    >
                      {isComposing ? (
                        <span aria-hidden="true" className="text-sm leading-none">
                          x
                        </span>
                      ) : (
                        <PencilIcon className="size-3" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  <div className="relative mt-3">
                    <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 size-3.5 -translate-y-1/2 text-text-muted" />
                    <input
                      type="search"
                      aria-label={isComposing ? "Search writers" : "Search messages"}
                      placeholder={isComposing ? "Search writers" : "Search messages"}
                      className="h-9 w-full rounded-pill bg-message-input pl-[34px] pr-4 text-[13px] text-text outline-none placeholder:text-text-muted/50 focus:ring-1 focus:ring-accent"
                      value={isComposing ? composeQuery : searchTerm}
                      onChange={(event) =>
                        isComposing
                          ? setComposeQuery(event.target.value)
                          : setSearchTerm(event.target.value)
                      }
                    />
                  </div>

                  {!isComposing && (
                    <div className="mt-3 flex gap-1.5">
                      {tabs.map((tab) => {
                        const isActive = tab === activeTab;
                        return (
                          <button
                            key={tab}
                            type="button"
                            className={`h-7 rounded-pill px-2.5 text-xs capitalize transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
                              isActive
                                ? "bg-accent/12 font-semibold text-accent"
                                : "font-medium text-text-muted hover:text-text"
                            }`}
                            onClick={() => setActiveTab(tab)}
                          >
                            {tab}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </header>

                {isComposing ? (
                  <div className="mt-3 min-h-0 flex-1 overflow-y-auto pb-2">
                    {composeResults.map((writer) => (
                      <button
                        key={writer.id}
                        type="button"
                        className="flex h-[58px] w-full items-center gap-3 px-4 text-left transition-colors hover:bg-text/3 focus-visible:ring-2 focus-visible:ring-accent"
                        onClick={() => void startConversationWith(writer)}
                      >
                        <span
                          className="inline-flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-semibold text-text"
                          style={writer.image ? undefined : { backgroundColor: writer.color }}
                        >
                          {writer.image ? (
                            // eslint-disable-next-line @next/next/no-img-element -- external R2 URL
                            <img src={writer.image} alt="" className="size-full object-cover" />
                          ) : (
                            writer.initials
                          )}
                        </span>
                        <span className="truncate text-sm font-medium text-text">
                          {writer.name}
                        </span>
                      </button>
                    ))}
                    {composeResults.length === 0 && (
                      <p className="px-5 py-10 text-center text-sm text-text-muted">
                        {composeQuery.trim()
                          ? "No writers found."
                          : "Search for a writer to message."}
                      </p>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="mt-3 min-h-0 flex-1 overflow-y-auto pb-2">
                      {visibleConversations.map((conversation) => (
                        <div key={conversation.id}>
                          <ConversationRow
                            conversation={conversation}
                            isSelected={conversation.id === activeConversationId}
                            onSelect={openConversation}
                          />
                          {activeTab === "requests" && conversation.isRequest && (
                            <div className="flex gap-2 px-5 pb-3 pt-1">
                              <button
                                type="button"
                                onClick={() => void respondToRequest(conversation.id, "accept")}
                                className="btn-primary h-7 flex-1 rounded-pill text-[11px] font-semibold text-accent-contrast"
                              >
                                Accept
                              </button>
                              <button
                                type="button"
                                onClick={() => void respondToRequest(conversation.id, "decline")}
                                className="h-7 flex-1 rounded-pill border border-border text-[11px] font-semibold text-text transition-colors hover:bg-surface-hover"
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                      {visibleConversations.length === 0 && (
                        <p className="px-5 py-10 text-center text-sm text-text-muted">
                          {activeTab === "requests"
                            ? "No message requests yet."
                            : "No conversations found."}
                        </p>
                      )}
                    </div>

                    <div className="px-5 pb-3 pt-2 text-center">
                      <button
                        type="button"
                        className="text-[13px] font-semibold text-accent transition-colors hover:text-accent-hover focus-visible:ring-2 focus-visible:ring-accent"
                        onClick={() => setActiveTab("all")}
                      >
                        See all in Messages
                      </button>
                    </div>
                  </>
                )}
              </div>
            </section>
          </>
        )}
      </div>

      {activeConversation && (
        <section
          ref={chatRef}
          role="dialog"
          aria-modal="false"
          aria-label={`Chat with ${activeConversation.name}`}
          className={`fixed bottom-0 right-0 z-[90] flex w-full flex-col overflow-hidden bg-popup shadow-[0_4px_24px_rgb(0_0_0/0.5)] md:right-[30px] md:w-[350px] md:rounded-t-card ${
            isMinimized ? "h-[52px]" : "h-[100dvh] md:h-[480px]"
          }`}
          onKeyDown={handleChatKeyDown}
        >
          <header className="flex h-[52px] shrink-0 items-center gap-2.5 rounded-t-card bg-accent px-2.5">
            <AvatarBadge
              conversation={activeConversation}
              size="md"
              dotBorder="border-accent"
            />
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-sm font-semibold leading-5 text-text">
                {activeConversation.profileHref ? (
                  <Link href={activeConversation.profileHref} className="inline-flex items-center gap-1.5 hover:underline">
                    {activeConversation.name}
                    <WriterBadge slug={activeConversation.badgeSlug} className="size-3.5" />
                  </Link>
                ) : (
                  <span className="inline-flex items-center gap-1.5">{activeConversation.name}<WriterBadge slug={activeConversation.badgeSlug} className="size-3.5" /></span>
                )}
              </h2>
              <p className="text-[11px] leading-4 text-text/70">
                {formatLastSeen(activeConversation.lastSeenAt)}
              </p>
            </div>
            <div className="relative">
              <button
                type="button"
                aria-label="Conversation options"
                aria-expanded={isChatMenuOpen}
                className="flex size-7 items-center justify-center rounded-full text-text/70 transition-colors hover:bg-text/10 hover:text-text focus-visible:ring-2 focus-visible:ring-text"
                onClick={() => setIsChatMenuOpen((v) => !v)}
              >
                <DotsIcon className="size-4" />
              </button>
              {isChatMenuOpen && (
                <>
                  <button type="button" aria-label="Close menu" onClick={() => setIsChatMenuOpen(false)} className="fixed inset-0 z-[90] cursor-default" />
                  <div role="menu" className="absolute right-0 top-[calc(100%+6px)] z-[95] w-48 overflow-hidden rounded-card border border-border bg-surface py-1 shadow-[0_8px_24px_rgb(0_0_0/0.4)]">
                    <button type="button" onClick={() => { setIsChatMenuOpen(false); void deleteActiveConversation(); }} className="flex w-full items-center px-4 py-2.5 text-left text-sm text-text transition-colors hover:bg-surface-hover">Delete conversation</button>
                    <button type="button" onClick={() => { setIsChatMenuOpen(false); void blockActiveUser(); }} className="flex w-full items-center px-4 py-2.5 text-left text-sm text-error transition-colors hover:bg-error/10">Block {activeConversation.name.split(" ")[0]}</button>
                  </div>
                </>
              )}
            </div>
            <button
              type="button"
              aria-label={isMinimized ? "Expand chat" : "Minimize chat"}
              className="flex size-7 items-center justify-center rounded-full text-xl font-bold leading-none text-text/70 transition-colors hover:bg-text/10 hover:text-text focus-visible:ring-2 focus-visible:ring-text"
              onClick={() => setIsMinimized((current) => !current)}
            >
              -
            </button>
            <button
              type="button"
              aria-label="Close chat"
              className="flex size-7 items-center justify-center rounded-full text-text/70 transition-colors hover:bg-text/10 hover:text-text focus-visible:ring-2 focus-visible:ring-text"
              onClick={() => setActiveConversationId(null)}
            >
              <span aria-hidden="true" className="text-base leading-none">
                x
              </span>
            </button>
          </header>

          {!isMinimized && (
            <>
              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-2.5 py-2.5">
                {(messagesByConversation[activeConversation.id] ?? []).map(
                  (message) => (
                    <ChatBubble
                      key={message.id}
                      conversation={activeConversation}
                      message={message}
                    />
                  ),
                )}
                <div ref={messagesEndRef} />
              </div>

              <div className="flex h-[52px] shrink-0 items-center gap-2 bg-input px-3">
                <input
                  ref={inputRef}
                  type="text"
                  aria-label="Write a message"
                  placeholder="Write a message..."
                  className="h-9 min-w-0 flex-1 rounded-pill bg-message-input px-4 text-sm text-text outline-none placeholder:text-text-muted/40 focus:ring-1 focus:ring-accent"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={handleDraftKeyDown}
                />
                <button
                  type="button"
                  aria-label="Send message"
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-text transition-colors hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={draft.trim().length === 0}
                  onClick={sendMessage}
                >
                  <SendArrowIcon />
                </button>
              </div>
            </>
          )}
        </section>
      )}
    </>
  );
}
