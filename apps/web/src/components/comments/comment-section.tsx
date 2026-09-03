"use client";

import Link from "next/link";
import type { FormEvent, KeyboardEvent, ReactNode } from "react";
import { useState } from "react";
import { UserAvatar } from "@/components/ui/user-avatar";
import { WriterBadge } from "@/components/verification/writer-badge";
import { ArticleEngagementIcon } from "@/components/article/engagement-icons";
import { ReportArticleSheet } from "@/components/article/report-article-sheet";
import type { CommentItem, CommentUser } from "@/lib/comments";
import { COMMENTS_FIRST_PAGE, COMMENTS_PAGE_SIZE } from "@/lib/comments";

type SortValue = "recent" | "liked" | "oldest";

const SORT_OPTIONS: Array<{ value: SortValue; label: string }> = [
  { value: "recent", label: "Most Recent" },
  { value: "liked", label: "Most Liked" },
  { value: "oldest", label: "Oldest First" },
];

function ChevronDownIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-1 w-2 text-text-muted"
      viewBox="0 0 8 4"
      fill="none"
    >
      <path
        d="M 0 0 L 4 4 L 8 0"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
      />
    </svg>
  );
}

function CommentBubbleIcon() {
  return (
    <svg
      aria-hidden="true"
      className="size-10 text-text-muted"
      viewBox="0 0 40 40"
      fill="none"
    >
      <path
        d="M11 10h18c2.2 0 4 1.8 4 4v10c0 2.2-1.8 4-4 4h-8l-7 5v-5h-3c-2.2 0-4-1.8-4-4V14c0-2.2 1.8-4 4-4Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
      />
      <path d="M14 17h12M14 22h8" stroke="currentColor" strokeLinecap="round" strokeWidth={2} />
    </svg>
  );
}

function renderInlineMarkdown(text: string) {
  const parts: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text))) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${token}-${match.index}`;

    if (token.startsWith("**")) {
      parts.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("*")) {
      parts.push(<em key={key}>{token.slice(1, -1)}</em>);
    } else {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      const href = linkMatch?.[2] ?? "#";
      const isSafeHref =
        href.startsWith("https://") ||
        href.startsWith("http://") ||
        href.startsWith("mailto:");

      parts.push(
        <a
          key={key}
          href={isSafeHref ? href : "#"}
          className="text-accent underline-offset-4 hover:underline"
          target={isSafeHref ? "_blank" : undefined}
          rel={isSafeHref ? "noreferrer" : undefined}
        >
          {linkMatch?.[1] ?? token}
        </a>,
      );
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

// 963:37 sets the comment body at the article's own reading size, not below
// it — this used to SHRINK from 14px on a phone to 13px on a laptop, which is
// backwards for the wider screen.
function MarkdownText({ text }: { text: string }) {
  return (
    <p className="whitespace-pre-wrap text-[14px] leading-5 text-body md:text-[15px] md:leading-[22px]">
      {renderInlineMarkdown(text)}
    </p>
  );
}

function CommentInput({
  user,
  placeholder = "Write a comment...",
  size = "parent",
  variant = "default",
  autoFocus = false,
  onSubmit,
  onCancel,
}: {
  user: CommentUser;
  placeholder?: string;
  size?: "parent" | "reply";
  variant?: "default" | "mobile";
  autoFocus?: boolean;
  onSubmit: (body: string) => void;
  onCancel?: () => void;
}) {
  const [body, setBody] = useState("");
  const trimmedBody = body.trim();
  const avatarClassName = size === "reply" ? "size-8 text-xs" : "size-9 text-sm";

  function submit() {
    if (!trimmedBody) {
      return;
    }

    onSubmit(trimmedBody);
    setBody("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submit();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  }

  if (variant === "mobile") {
    return (
      <form
        onSubmit={handleSubmit}
        className="fixed inset-x-0 bottom-0 z-[110] flex items-center gap-2 border-t border-border bg-chrome px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-2.5 md:hidden"
      >
        <UserAvatar
          name={user.name}
          image={user.image}
          initials={user.initials}
          color={user.color}
          className="size-8 shrink-0 text-xs"
        />
        <input
          value={body}
          onChange={(event) => setBody(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="h-8 min-w-0 flex-1 rounded-pill bg-surface px-4 text-xs text-text outline-none placeholder:text-text-muted focus-visible:ring-2 focus-visible:ring-accent"
        />
        <button
          type="submit"
          aria-label="Post comment"
          disabled={!trimmedBody}
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-accent-contrast transition-colors disabled:cursor-not-allowed disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArticleEngagementIcon name="send" className="size-4" />
        </button>
      </form>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`flex items-start gap-3 ${size === "reply" ? "mt-3" : ""}`}
    >
      <UserAvatar
        name={user.name}
        image={user.image}
        initials={user.initials}
        color={user.color}
        className={avatarClassName}
      />
      <div className="flex-1 rounded-lg border border-transparent bg-message-input px-3.5 py-3 transition-colors focus-within:border-accent">
        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoFocus={autoFocus}
          rows={size === "reply" ? 2 : 3}
          className="min-h-12 w-full resize-none bg-transparent text-sm leading-5 text-text placeholder:text-text-muted outline-none"
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="text-[11px] leading-4 text-text-faint">
            Markdown supported
          </span>
          <div className="flex items-center gap-2">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="rounded-control px-3 py-1.5 text-xs font-semibold text-text-muted transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={!trimmedBody}
              className="rounded-md bg-accent px-4 py-2 text-xs font-semibold text-accent-contrast transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-accent"
            >
              Post
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}

function updateCommentTree(
  comments: CommentItem[],
  updater: (comment: CommentItem) => CommentItem,
): CommentItem[] {
  return comments.map((comment) => {
    const nextComment = updater(comment);

    return {
      ...nextComment,
      replies: updateCommentTree(nextComment.replies, updater),
    };
  });
}

function deleteFromCommentTree(comments: CommentItem[], id: string): CommentItem[] {
  return comments
    .filter((comment) => comment.id !== id)
    .map((comment) => ({
      ...comment,
      replies: deleteFromCommentTree(comment.replies, id),
    }));
}

function findComment(comments: CommentItem[], id: string): CommentItem | undefined {
  for (const comment of comments) {
    if (comment.id === id) return comment;
    const found = findComment(comment.replies, id);
    if (found) return found;
  }
  return undefined;
}

function CommentMenu({
  onEdit,
  onDelete,
}: {
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover/comment:opacity-100">
      <button
        type="button"
        aria-label="Comment options"
        className="rounded-control px-2 text-lg leading-none text-text-muted transition-colors hover:bg-surface hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
        onClick={() => setIsOpen((current) => !current)}
      >
        ...
      </button>
      {isOpen && (
        <div className="absolute right-0 top-full z-20 mt-1 w-28 rounded-control border border-border bg-surface p-1 shadow-card">
          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              onEdit();
            }}
            className="block w-full rounded-md px-3 py-2 text-left text-xs text-body transition-colors hover:bg-surface-hover"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              onDelete();
            }}
            className="block w-full rounded-md px-3 py-2 text-left text-xs text-error transition-colors hover:bg-surface-hover"
          >
            Delete
          </button>
        </div>
      )}
    </div>
  );
}

function CommentRow({
  comment,
  level = 0,
  threadId,
  editingCommentId,
  editBody,
  onEditBodyChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onDelete,
  onReply,
  onLike,
  onReport,
}: {
  comment: CommentItem;
  level?: 0 | 1;
  threadId: string;
  editingCommentId: string | null;
  editBody: string;
  onEditBodyChange: (value: string) => void;
  onStartEdit: (comment: CommentItem) => void;
  onCancelEdit: () => void;
  onSaveEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onReply: (threadId: string) => void;
  onLike: (id: string) => void;
  onReport: (commentId: string) => void;
}) {
  const isReply = level === 1;
  const isEditing = editingCommentId === comment.id;

  return (
    <div>
      <div className="group/comment flex items-start gap-3 md:gap-3.5">
        {comment.user.profileHref ? (
          <Link href={comment.user.profileHref} aria-label={`${comment.user.name}'s profile`} className="shrink-0">
            <UserAvatar
              name={comment.user.name}
              image={comment.user.image}
              initials={comment.user.initials}
              color={comment.user.color}
              className={isReply ? "size-8 text-xs md:size-[34px]" : "size-10 text-sm md:size-[42px]"}
            />
          </Link>
        ) : (
          <UserAvatar
            name={comment.user.name}
            image={comment.user.image}
            initials={comment.user.initials}
            color={comment.user.color}
            className={isReply ? "size-8 text-xs md:size-[34px]" : "size-10 text-sm md:size-[42px]"}
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                {comment.user.profileHref ? (
                  <Link
                    href={comment.user.profileHref}
                    className="inline-flex items-center gap-1 text-sm font-bold leading-5 text-text hover:underline"
                  >
                    {comment.user.name}
                    <WriterBadge slug={comment.user.badgeSlug} className="size-3.5" />
                  </Link>
                ) : (
                  <p className="inline-flex items-center gap-1 text-sm font-bold leading-5 text-text">
                    {comment.user.name}
                    <WriterBadge slug={comment.user.badgeSlug} className="size-3.5" />
                  </p>
                )}
                <span className="flex items-center gap-2 text-xs leading-5 text-text-muted">
                  <span aria-hidden="true">·</span>
                  <time>{comment.timestamp}</time>
                </span>
              </div>
              {isEditing ? (
                <div className="mt-2 rounded-lg border border-accent bg-message-input p-3">
                  <textarea
                    value={editBody}
                    onChange={(event) => onEditBodyChange(event.target.value)}
                    rows={3}
                    className="w-full resize-none bg-transparent text-[13px] leading-5 text-text outline-none"
                  />
                  <div className="mt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={onCancelEdit}
                      className="rounded-control px-3 py-1.5 text-xs font-semibold text-text-muted transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => onSaveEdit(comment.id)}
                      disabled={!editBody.trim()}
                      className="rounded-control bg-accent px-3 py-1.5 text-xs font-semibold text-accent-contrast transition-colors hover:bg-accent-hover disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-1">
                  <MarkdownText text={comment.body} />
                </div>
              )}
            </div>
            {comment.isOwn && !isEditing && (
              <CommentMenu
                onEdit={() => onStartEdit(comment)}
                onDelete={() => onDelete(comment.id)}
              />
            )}
          </div>

          {!isEditing && (
            <div className="mt-2 flex items-center gap-4">
              <button
                type="button"
                aria-pressed={comment.isLiked}
                className="inline-flex items-center gap-1 text-xs font-medium leading-4 text-text-muted transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
                onClick={() => onLike(comment.id)}
              >
                <ArticleEngagementIcon
                  name="like"
                  className={`size-3.5 ${comment.isLiked ? "text-accent" : "text-text-muted"}`}
                />
                <span>{comment.likeCount}</span>
              </button>
              <button
                type="button"
                className="text-xs font-semibold leading-4 text-text-muted transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
                onClick={() => onReply(threadId)}
              >
                Reply
              </button>
              <button
                type="button"
                className="text-xs font-medium leading-4 text-text-muted transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
                onClick={() => onReport(comment.id)}
              >
                Report
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

export function CommentSection({
  articleId,
  initialComments,
  initialTotalCount,
  initialThreadCount,
  currentUser,
}: {
  articleId: string;
  // The FIRST PAGE only (COMMENTS_FIRST_PAGE threads, newest first) — the
  // rest comes from GET /api/articles/{id}/comments on "Load more". The
  // two counts are the post's real totals so the heading and the button
  // are right before any further page is fetched.
  initialComments: CommentItem[];
  initialTotalCount: number;
  initialThreadCount: number;
  currentUser: CommentUser | null;
}) {
  const [comments, setComments] = useState<CommentItem[]>(initialComments);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [threadCount, setThreadCount] = useState(initialThreadCount);
  const [sort, setSortState] = useState<SortValue>("recent");
  const [isSortOpen, setIsSortOpen] = useState(false);
  const [isLoadingPage, setIsLoadingPage] = useState(false);
  const [activeReplyThreadId, setActiveReplyThreadId] = useState<string | null>(null);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState("");
  const [reportCommentId, setReportCommentId] = useState<string | null>(null);

  // Sorting is the server's job now that the thread is paged — a client
  // sort over one loaded page would only reorder that page. Changing the
  // sort refetches page one in the new order.
  async function fetchPage(nextSort: SortValue, offset: number, limit = COMMENTS_PAGE_SIZE) {
    const params = new URLSearchParams({
      sort: nextSort,
      offset: String(offset),
      limit: String(limit),
    });
    const response = await fetch(`/api/articles/${articleId}/comments?${params}`);
    if (!response.ok) return null;
    return (await response.json()) as {
      comments: CommentItem[];
      totalCount: number;
      threadCount: number;
    };
  }

  async function setSort(nextSort: SortValue) {
    if (nextSort === sort || isLoadingPage) return;
    setSortState(nextSort);
    setIsLoadingPage(true);
    try {
      // Re-sorting keeps the thread the size the reader has already opened
      // it to — three until they asked for more, never a jump to ten.
      const page = await fetchPage(
        nextSort,
        0,
        Math.min(COMMENTS_PAGE_SIZE, Math.max(COMMENTS_FIRST_PAGE, comments.length)),
      );
      if (!page) return;
      setComments(page.comments);
      setTotalCount(page.totalCount);
      setThreadCount(page.threadCount);
    } finally {
      setIsLoadingPage(false);
    }
  }

  async function loadMore() {
    if (isLoadingPage) return;
    setIsLoadingPage(true);
    try {
      const page = await fetchPage(sort, comments.length);
      if (!page) return;
      const seen = new Set(comments.map((comment) => comment.id));
      setComments((current) => [...current, ...page.comments.filter((c) => !seen.has(c.id))]);
      setTotalCount(page.totalCount);
      setThreadCount(page.threadCount);
    } finally {
      setIsLoadingPage(false);
    }
  }

  const visibleComments = comments;
  const hasMore = comments.length < threadCount;
  const currentSortLabel =
    SORT_OPTIONS.find((option) => option.value === sort)?.label ?? "Most Recent";
  const displayedCount = totalCount;

  async function handlePostComment(body: string) {
    const response = await fetch(`/api/articles/${articleId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body }),
    });
    if (!response.ok) return;
    const comment = (await response.json()) as CommentItem;
    setComments((currentComments) => [comment, ...currentComments]);
    setTotalCount((count) => count + 1);
    setThreadCount((count) => count + 1);
  }

  async function handlePostReply(threadId: string, body: string) {
    const response = await fetch(`/api/articles/${articleId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body, parentId: threadId }),
    });
    if (!response.ok) return;
    const reply = (await response.json()) as CommentItem;
    setComments((currentComments) =>
      currentComments.map((comment) =>
        comment.id === threadId
          ? { ...comment, replies: [...comment.replies, reply] }
          : comment,
      ),
    );
    setTotalCount((count) => count + 1);
    setActiveReplyThreadId(null);
  }

  async function handleLike(id: string) {
    const target = findComment(comments, id);
    if (!target) return;
    const nextLiked = !target.isLiked;

    setComments((currentComments) =>
      updateCommentTree(currentComments, (comment) =>
        comment.id === id
          ? { ...comment, isLiked: nextLiked, likeCount: comment.likeCount + (nextLiked ? 1 : -1) }
          : comment,
      ),
    );

    const response = await fetch(`/api/comments/${id}/like`, {
      method: nextLiked ? "POST" : "DELETE",
    });

    if (!response.ok) {
      setComments((currentComments) =>
        updateCommentTree(currentComments, (comment) =>
          comment.id === id
            ? { ...comment, isLiked: !nextLiked, likeCount: comment.likeCount + (nextLiked ? -1 : 1) }
            : comment,
        ),
      );
    }
  }

  function handleStartEdit(comment: CommentItem) {
    setEditingCommentId(comment.id);
    setEditBody(comment.body);
  }

  async function handleSaveEdit(id: string) {
    const nextBody = editBody.trim();

    if (!nextBody) {
      return;
    }

    const response = await fetch(`/api/comments/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: nextBody }),
    });
    if (!response.ok) return;

    setComments((currentComments) =>
      updateCommentTree(currentComments, (comment) =>
        comment.id === id ? { ...comment, body: nextBody } : comment,
      ),
    );
    setEditingCommentId(null);
    setEditBody("");
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Are you sure?")) {
      return;
    }

    const response = await fetch(`/api/comments/${id}`, { method: "DELETE" });
    if (!response.ok) return;

    const target = findComment(comments, id);
    const removed = target ? 1 + target.replies.length : 1;
    setComments((currentComments) => deleteFromCommentTree(currentComments, id));
    setTotalCount((count) => Math.max(0, count - removed));
    if (target && target.parentId === null) setThreadCount((count) => Math.max(0, count - 1));
  }

  return (
    <section
      id="comments"
      aria-labelledby="comments-heading"
      // No bottom padding on a phone. The 80px here was clearance for the
      // fixed composer bar — but Related Articles renders BELOW this section,
      // so the clearance sat in the middle of the page as dead space (the
      // founder's screenshot) while the real bottom of the document cleared
      // the bar again. The page's last element owns that job now.
      className="mx-auto mt-0 w-full max-w-none border-0 pt-0 md:mt-10 md:border-t md:border-border md:pt-8"
    >
      <div className="hidden items-center justify-between gap-4 md:flex">
        <h2 id="comments-heading" className="text-xl font-bold text-text">
          Comments ({displayedCount})
        </h2>

        <div className="relative">
          <button
            type="button"
            aria-expanded={isSortOpen}
            className="inline-flex items-center gap-2 rounded-md bg-surface px-3 py-2 text-xs font-medium text-text-muted transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
            onClick={() => setIsSortOpen((current) => !current)}
          >
            <span>{currentSortLabel}</span>
            <ChevronDownIcon />
          </button>

          {isSortOpen && (
            <div className="absolute right-0 top-full z-20 mt-2 w-36 rounded-control border border-border bg-surface p-1 shadow-card">
              {SORT_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    void setSort(option.value);
                    setIsSortOpen(false);
                  }}
                  className={`block w-full rounded-md px-3 py-2 text-left text-xs transition-colors hover:bg-surface-hover ${
                    sort === option.value ? "text-accent" : "text-text-muted"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="mt-6 hidden h-px bg-border md:block" />

      {currentUser ? (
        <CommentInput
          user={currentUser}
          variant="mobile"
          placeholder="Write a comment..."
          onSubmit={handlePostComment}
        />
      ) : (
        <Link
          href="/login"
          className="fixed inset-x-0 bottom-0 z-[110] flex h-14 items-center justify-center border-t border-border bg-chrome text-sm font-medium text-accent md:hidden"
        >
          Log in to comment
        </Link>
      )}

      {visibleComments.length > 0 ? (
        <div>
          {visibleComments.map((comment) => (
            <article key={comment.id} className="px-4 py-5 md:border-b md:border-border md:px-0 md:py-6">
              <CommentRow
                comment={comment}
                threadId={comment.id}
                editingCommentId={editingCommentId}
                editBody={editBody}
                onEditBodyChange={setEditBody}
                onStartEdit={handleStartEdit}
                onCancelEdit={() => {
                  setEditingCommentId(null);
                  setEditBody("");
                }}
                onSaveEdit={handleSaveEdit}
                onDelete={handleDelete}
                onReply={(threadId) =>
                  setActiveReplyThreadId((currentId) =>
                    currentId === threadId ? null : threadId,
                  )
                }
                onLike={handleLike}
                onReport={setReportCommentId}
              />

              {comment.replies.length > 0 && (
                <div className="ml-4 mt-5 space-y-5 border-l-[1.5px] border-surface-hover pl-3 md:ml-14 md:mt-6 md:space-y-6 md:border-l-2 md:pl-[18px]">
                  {comment.replies.map((reply) => (
                    <CommentRow
                      key={reply.id}
                      comment={reply}
                      level={1}
                      threadId={comment.id}
                      editingCommentId={editingCommentId}
                      editBody={editBody}
                      onEditBodyChange={setEditBody}
                      onStartEdit={handleStartEdit}
                      onCancelEdit={() => {
                        setEditingCommentId(null);
                        setEditBody("");
                      }}
                      onSaveEdit={handleSaveEdit}
                      onDelete={handleDelete}
                      onReply={(threadId) =>
                        setActiveReplyThreadId((currentId) =>
                          currentId === threadId ? null : threadId,
                        )
                      }
                      onLike={handleLike}
                onReport={setReportCommentId}
                    />
                  ))}
                </div>
              )}

              {activeReplyThreadId === comment.id && (
                <div className="mt-4 ml-10 sm:ml-12">
                  {currentUser ? (
                    <CommentInput
                      user={currentUser}
                      size="reply"
                      placeholder="Write a reply..."
                      autoFocus
                      onCancel={() => setActiveReplyThreadId(null)}
                      onSubmit={(body) => handlePostReply(comment.id, body)}
                    />
                  ) : (
                    <p className="text-[13px] text-text-muted">
                      <Link href="/login" className="text-accent hover:underline">
                        Log in
                      </Link>{" "}
                      to reply.
                    </p>
                  )}
                </div>
              )}
            </article>
          ))}

          {hasMore && (
            // Both widths: a phone starts with the same three threads and
            // needs the same way to the rest.
            <div className="px-4 pt-2 pb-6 text-center md:px-0 md:pt-6 md:pb-0">
              <button
                type="button"
                onClick={() => void loadMore()}
                disabled={isLoadingPage}
                className="text-[13px] font-medium text-accent transition-colors hover:text-accent-hover focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60"
              >
                {isLoadingPage
                  ? "Loading…"
                  : `Load more comments (${threadCount - comments.length} more)`}
              </button>
            </div>
          )}
        </div>
      ) : (
        // No min-height. It used to reserve 240px, so an article with no
        // comments yet opened a hole most of a phone screen tall between the
        // thread and Related Articles — the founder's screenshot. An empty
        // state should take the room its own words need.
        <div className="flex flex-col items-center justify-center border-b border-border px-4 py-10 text-center">
          <CommentBubbleIcon />
          <p className="mt-4 text-base font-medium text-text">No comments yet</p>
          <p className="mt-1 text-[13px] text-text-muted">
            Be the first to share your thoughts
          </p>
        </div>
      )}

      {/* 963:75: the composer closes the list rather than opening it — the
          same place the phone's fixed bar sits relative to the thread. */}
      <div className="hidden pt-6 md:block">
        {currentUser ? (
          <CommentInput user={currentUser} onSubmit={handlePostComment} />
        ) : (
          <p className="text-[13px] text-text-muted">
            <Link href="/login" className="text-accent hover:underline">
              Log in
            </Link>{" "}
            to leave a comment.
          </p>
        )}
      </div>

      {reportCommentId && (
        <ReportArticleSheet
          targetType="comment"
          targetId={reportCommentId}
          onClose={() => setReportCommentId(null)}
        />
      )}
    </section>
  );
}
