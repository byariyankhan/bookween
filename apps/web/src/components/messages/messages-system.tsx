"use client";

import Link from "next/link";
import { type KeyboardEvent, useEffect, useMemo, useRef, useState, useCallback } from "react";
import { ConversationActionsSheet } from "@/components/messages/conversation-actions-sheet";
import { ConversationAvatar, ConversationRow } from "@/components/messages/conversation-row";
import { useDeviceId } from "@/lib/message-key-store";
import { usePreviewDecryption } from "@/lib/use-preview-decryption";
import { MessageComposer } from "@/components/messages/message-composer";
import { MessageRequestPanel } from "@/components/messages/message-request-panel";
import { MessageThread } from "@/components/messages/message-thread";
import { pingTyping, useConversationThread } from "@/lib/use-conversation-thread";
import { useMessageEncryption } from "@/lib/use-message-encryption";
import { NewChatPicker, type ComposeWriter } from "@/components/messages/new-chat-picker";
import {
  DotsIcon,
  EnvelopeIcon,
  PencilIcon,
  SearchIcon,
} from "@/components/ui/icons";
import type { ChatMessage } from "@/lib/messages";
import { WriterBadge } from "@/components/verification/writer-badge";
import { authClient } from "@/lib/auth-client";
import { formatLastSeen } from "@/lib/presence";
import type { ConversationSummary } from "@/server/messages";
import {
  announceNavPopoverOpen,
  formatBadgeCount,
  OPEN_CONVERSATION_EVENT,
  type OpenConversationDetail,
} from "@/lib/nav-popovers";
import { useCloseOnOtherNavPopover } from "@/lib/use-nav-popover";

const tabs = ["all", "unread", "requests"] as const;
type MessagesTab = (typeof tabs)[number];

// ConversationSummary comes from server/messages.ts as a TYPE-ONLY import,
// so nothing from that module (db included) reaches the browser bundle.
// It used to be hand-mirrored here, and the copy had already fallen a
// field behind the real one twice.

const EMPTY_CONVERSATIONS: ConversationSummary[] = [];

// A conversation opened from somewhere other than the list — the New chat
// picker, or a profile's Message button — before /api/messages has been
// re-fetched. One builder so both entry points file the same shape, and
// adding a field to ConversationSummary can't leave one of them behind.
function localConversation(
  base: Pick<
    ConversationSummary,
    "id" | "otherUserId" | "name" | "initials" | "color" | "image" | "profileHref"
  >,
): ConversationSummary {
  return {
    ...base,
    badgeSlug: null,
    online: false,
    lastSeenAt: null,
    time: "",
    preview: "",
    previewEncrypted: false,
    previewCiphertext: null,
    previewSenderDeviceId: null,
    previewWrappedKey: null,
    unread: false,
    isRequest: false,
    muted: false,
    lastMessageFromMe: false,
    kind: "person",
  };
}

// The navbar's messages surface: a dropdown of conversations and a
// floating chat window. It is a different SHELL from the full-page
// /messages screens the 07 frames draw — but every piece inside it is the
// same component those screens use: ConversationRow, MessageThread,
// MessageComposer, ConversationActionsSheet, NewChatPicker.
//
// It used to own private copies of all of them, and the copies had already
// drifted: this popup printed "You:" over the other person's words the
// moment you read a thread, stamped no time under any bubble, and offered
// two of 07.04's six actions. Sharing the pieces is what stops that
// happening again; keeping the two shells is what keeps a navbar popup
// from pretending to be a page.
export function MessagesSystem() {
  const { data: session } = authClient.useSession();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const closeDropdown = useCallback(() => setIsDropdownOpen(false), []);
  const [activeTab, setActiveTab] = useState<MessagesTab>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    null,
  );
  const [isMinimized, setIsMinimized] = useState(false);
  const [isChatMenuOpen, setIsChatMenuOpen] = useState(false);
  const [fetchedConversations, setFetchedConversations] = useState<ConversationSummary[]>([]);
  const encryption = useMessageEncryption(session?.user.id ?? null, activeConversationId);
  // The key store's id, not `encryption.deviceId` — see the note on the full
  // page. The encryption hook resolves a beat later, and the thread's first
  // page would go out asking for nobody's envelopes.
  const { deviceId, previousDeviceId } = useDeviceId(session?.user.id ?? null);
  const thread = useConversationThread(
    activeConversationId,
    Boolean(activeConversationId) && !isMinimized,
    encryption.open,
    deviceId,
    previousDeviceId,
  );
  const [isComposing, setIsComposing] = useState(false);

  const chatRef = useRef<HTMLDivElement>(null);

  // Derived, not stored — a logged-out visitor never has anything fetched to
  // show in the first place (see NotificationsSystem for the same pattern).
  const conversations = session ? fetchedConversations : EMPTY_CONVERSATIONS;
  // The list's own previews: the server cannot write one for an encrypted
  // message, so the browser decrypts them itself.
  const previews = usePreviewDecryption(session?.user.id ?? null, conversations);

  function loadConversations() {
    if (!session) return;
    // ?deviceId so each preview arrives with the envelope addressed to this
    // device. Without it the list is a column of blanks on every device but
    // the one that happened to send the last message.
    const query = new URLSearchParams();
    if (deviceId) query.set("deviceId", deviceId);
    if (previousDeviceId) query.set("formerDeviceId", previousDeviceId);
    fetch(`/api/messages${query.size > 0 ? `?${query}` : ""}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { conversations: ConversationSummary[] } | null) => {
        if (data) setFetchedConversations(data.conversations);
      });
  }

  // deviceId is a dependency on purpose: it resolves a moment after the session
  // does, and the first fetch without it returns previews this device cannot
  // open.
  useEffect(loadConversations, [session, deviceId, previousDeviceId]);

  const unreadCount = conversations.filter((conversation) => conversation.unread).length;

  const activeConversation = activeConversationId
    ? conversations.find((conversation) => conversation.id === activeConversationId)
    : undefined;

  const activeMessages = thread.messages;

  // Drop a conversation from the popup after delete/block and close the
  // open chat. Locally-started (not-yet-fetched) conversations just close.
  function removeActiveConversation() {
    const id = activeConversationId;
    setActiveConversationId(null);
    setIsChatMenuOpen(false);
    if (id) setFetchedConversations((current) => current.filter((c) => c.id !== id));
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

  useCloseOnOtherNavPopover("messages", closeDropdown);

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
          localConversation({
            id: detail.conversationId,
            otherUserId: detail.otherUserId,
            name: detail.name,
            initials: detail.initials,
            color: detail.color,
            image: detail.image,
            profileHref: detail.profileHref,
          }),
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

  // The thread itself — open, poll, load earlier — lives in
  // useConversationThread, shared with the full /messages page.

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

    if (conversation.unread) {
      setFetchedConversations((current) =>
        current.map((item) =>
          item.id === conversation.id ? { ...item, unread: false } : item,
        ),
      );
      void fetch(`/api/messages/${conversation.id}/read`, { method: "POST" });
    }
  }

  // The picker has already created the conversation through the real
  // POST /api/conversations; this only files it into the open popup.
  function handlePicked(writer: ComposeWriter, conversationId: string) {
    setIsComposing(false);
    setFetchedConversations((current) => {
      if (current.some((item) => item.id === conversationId)) return current;
      return [
        localConversation({
          id: conversationId,
          otherUserId: writer.id,
          name: writer.name,
          initials: writer.initials,
          color: writer.color,
          image: writer.image,
          profileHref: `/id/${writer.profileCode}`,
        }),
        ...current,
      ];
    });

    setActiveConversationId(conversationId);
    setIsMinimized(false);
    setIsDropdownOpen(false);
  }

  async function sendMessage(raw: string) {
    const text = raw.trim();
    if (!activeConversation || text.length === 0) {
      return;
    }

    const conversationId = activeConversation.id;
    // See the same guard on the full page: with a key ready, a failed
    // encryption abandons the send rather than quietly sending plain text.
    // Sealed for every device that may read it — see the same note on the full
    // page. A message sealed only for one key is unreadable on every other
    // device either person owns.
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

    const optimisticId = `pending-${Date.now()}`;
    // createdAt is real from the moment it is drawn: 07.02 prints a time
    // under every bubble, and the server's own timestamp swaps in when
    // the send resolves a moment later.
    thread.append({ id: optimisticId, from: "me", text, createdAt: new Date().toISOString() });

    fetch(`/api/messages/${conversationId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { message: ChatMessage } | null) => {
        if (data?.message) thread.replace(optimisticId, { ...data.message, text, encrypted: false });
      });

    setFetchedConversations((current) =>
      current.map((item) =>
        item.id === conversationId ? { ...item, preview: text, time: "now" } : item,
      ),
    );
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
          <EnvelopeIcon className="size-6" aria-hidden="true" />
          {unreadCount > 0 && (
            <span className="absolute right-1.5 top-1.5 flex size-4 items-center justify-center rounded-full bg-accent-bright text-[10px] font-bold leading-none text-canvas">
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
              className="fixed bottom-0 left-0 right-0 top-nav z-[80] md:absolute md:bottom-auto md:left-auto md:right-0 md:top-[calc(100%+14px)] md:h-auto md:max-h-[min(520px,calc(100dvh-var(--size-nav-height)-20px))] md:w-[400px] md:max-w-[calc(100vw-2rem)]"
            >
              <span className="absolute -top-2 right-[14px] hidden size-0 border-x-8 border-b-8 border-x-transparent border-b-popup md:block" />
              <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-popup shadow-[0_8px_32px_rgb(0_0_0/0.5)] md:rounded-card">
                <header className="px-5 pt-[18px] md:pt-5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[22px] font-bold leading-7 text-text md:text-[18px] md:leading-6">Chats</h2>
                    <button
                      type="button"
                      aria-label="New chat"
                      className="flex size-[30px] items-center justify-center rounded-full bg-message-input text-accent transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
                      onClick={() => setIsComposing(true)}
                    >
                      <PencilIcon className="size-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="relative mt-3">
                    <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 size-3.5 -translate-y-1/2 text-text-muted" />
                    <input
                      type="search"
                      aria-label="Search messages"
                      placeholder="Search messages"
                      className="h-9 w-full rounded-pill bg-message-input pl-[34px] pr-4 text-[13px] text-text outline-none placeholder:text-text-muted/50 focus:ring-1 focus:ring-accent"
                      value={searchTerm}
                      onChange={(event) => setSearchTerm(event.target.value)}
                    />
                  </div>

                  <div className="mt-3 flex gap-1.5">
                    {tabs.map((tab) => {
                      const isActive = tab === activeTab;
                      return (
                        <button
                          key={tab}
                          type="button"
                          className={`h-7 rounded-control px-2.5 text-xs capitalize transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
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
                </header>

                <div className="mt-3 min-h-0 flex-1 overflow-y-auto pb-2">
                  {visibleConversations.map((conversation) => (
                    <div key={conversation.id}>
                      <ConversationRow
                        conversation={conversation}
                        size="popup"
                        decryptedPreview={previews[conversation.id]}
                        onOpen={() => openConversation(conversation)}
                      />
                      {activeTab === "requests" && conversation.isRequest && (
                        <div className="flex gap-2 px-5 pb-3 pt-1 md:px-4">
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

                <div className="px-5 pb-3 pt-2 text-center md:pb-4">
                  <Link
                    href="/messages"
                    onClick={() => setIsDropdownOpen(false)}
                    className="text-[13px] font-semibold text-accent transition-colors hover:text-accent-hover focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    See all in Messages
                  </Link>
                </div>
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
          className={`fixed bottom-0 right-0 z-[90] flex w-full flex-col overflow-hidden bg-popup shadow-[0_4px_24px_rgb(0_0_0/0.5)] md:right-10 md:w-[380px] md:rounded-t-card ${
            isMinimized ? "h-[52px] md:h-[56px]" : "h-[100dvh] md:h-[520px]"
          }`}
          onKeyDown={handleChatKeyDown}
        >
          <header className="flex h-[52px] shrink-0 items-center gap-2.5 rounded-t-card bg-accent px-2.5 md:h-[56px] md:gap-3 md:px-3.5">
            <ConversationAvatar
              conversation={activeConversation}
              size={36}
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
                {activeConversation.isRequest
                  ? "Message request"
                  : formatLastSeen(activeConversation.lastSeenAt)}
              </p>
            </div>
            {!activeConversation.isRequest && (
            <button
              type="button"
              aria-label="Conversation options"
              className="relative flex size-7 items-center justify-center rounded-full text-text/70 transition-colors hover:bg-text/10 hover:text-text focus-visible:ring-2 focus-visible:ring-text"
              onClick={() => setIsChatMenuOpen(true)}
            >
              <DotsIcon className="size-4" />
            </button>
            )}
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
              <span aria-hidden="true" className="text-base leading-none md:text-xl">
                x
              </span>
            </button>
          </header>

          {!isMinimized && activeConversation.isRequest && (
            <div className="min-h-0 flex-1 overflow-y-auto">
              <MessageRequestPanel
                conversation={activeConversation}
                messages={activeMessages}
                busy={false}
                onAccept={() => void respondToRequest(activeConversation.id, "accept")}
                onDelete={() => {
                  void respondToRequest(activeConversation.id, "decline");
                  setActiveConversationId(null);
                }}
              />
            </div>
          )}

          {!isMinimized && !activeConversation.isRequest && (
            <>
              <MessageThread
                messages={activeMessages}
                emptyMessage="No messages yet — say something."
                hasEarlier={thread.hasEarlier}
                loadingEarlier={thread.loadingEarlier}
                onLoadEarlier={() => void thread.loadEarlier()}
                otherTyping={thread.otherTyping}
                otherLastReadAt={thread.otherLastReadAt}
                encryptionStatus={encryption.status}
              />
              <MessageComposer
                onSend={sendMessage}
                onTyping={
                  activeConversationId ? () => pingTyping(activeConversationId) : undefined
                }
                placeholder="Write a message..."
                className="h-[52px] bg-input px-3 md:gap-3 md:px-4"
              />
            </>
          )}

          {isChatMenuOpen && (
            <ConversationActionsSheet
              variant="anchored"
              conversation={activeConversation}
              onClose={() => setIsChatMenuOpen(false)}
              onDeleted={removeActiveConversation}
              onBlocked={removeActiveConversation}
              onMuteChange={(muted) =>
                setFetchedConversations((current) =>
                  current.map((item) =>
                    item.id === activeConversation.id ? { ...item, muted } : item,
                  ),
                )
              }
            />
          )}
        </section>
      )}

      {isComposing && session && (
        <NewChatPicker
          currentUserId={session.user.id}
          onClose={() => setIsComposing(false)}
          onPicked={handlePicked}
        />
      )}

    </>
  );
}
