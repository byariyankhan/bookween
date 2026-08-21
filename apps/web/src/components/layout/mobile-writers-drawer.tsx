"use client";

import Link from "next/link";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useFollowedWriters } from "@/lib/use-followed-writers";

export function MobileWritersDrawer({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const writers = useFollowedWriters();

  return (
    <>
      <button type="button" aria-label="Close writers sidebar" onClick={onClose} className={`fixed inset-0 z-[110] bg-canvas/50 transition-opacity duration-300 md:hidden ${isOpen ? "visible opacity-100" : "invisible opacity-0"}`} />
      <aside aria-label="Writers you follow" className={`fixed inset-y-0 left-0 z-[120] w-[min(300px,80vw)] overflow-y-auto bg-chrome px-4 py-5 shadow-[4px_0_20px_rgb(0_0_0/0.5)] transition-transform duration-300 ease-in-out md:hidden ${isOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-10 items-center justify-between border-b border-border px-3 pb-3">
          <h2 className="text-sm font-semibold text-text">Writers you follow</h2>
          <button type="button" aria-label="Close writers sidebar" onClick={onClose} className="flex size-8 items-center justify-center rounded-control text-xl leading-none text-text-muted transition-colors hover:bg-surface-hover hover:text-text focus-visible:ring-2 focus-visible:ring-accent"><span aria-hidden="true">&times;</span></button>
        </div>
        {writers.length === 0 ? (
          <p className="px-3 py-3 text-sm text-text-muted">Writers you follow will show up here.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {writers.map((writer) => {
              const row = (
                <div aria-label={`${writer.name}${writer.unreadPosts > 0 ? `, ${writer.unreadPosts} new posts` : ""}${writer.isOnline ? ", online" : ""}`} className="writer-row flex min-h-[52px] items-center gap-3 rounded-control px-3 py-2 text-sm font-medium text-text">
                  <span className="relative inline-flex size-9 shrink-0 overflow-visible">
                    <UserAvatar name={writer.name} image={writer.image} initials={writer.initials} color={writer.color} className="size-9 text-xs" />
                    {writer.unreadPosts > 0 && <span aria-hidden="true" className="posts-badge absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-accent text-[9px] font-bold leading-none text-text">{writer.unreadPosts > 99 ? "99+" : writer.unreadPosts}</span>}
                    {writer.isOnline && <span aria-hidden="true" className="active-dot absolute -bottom-0.5 -right-0.5 flex size-3 items-center justify-center rounded-full bg-canvas"><span className="size-2 rounded-full bg-online" /></span>}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{writer.name}</span>
                </div>
              );

              return <li key={writer.id}>{writer.profileHref ? <Link href={writer.profileHref} onClick={onClose}>{row}</Link> : row}</li>;
            })}
          </ul>
        )}
      </aside>
    </>
  );
}
