"use client";

import { useRouter } from "next/navigation";
import { MobileBottomNav } from "@/components/navigation/mobile-bottom-nav";
import { Navbar } from "@/components/navigation/navbar";
import { FilterPill } from "@/components/ui/filter-pill";
import { useEffect, useMemo, useState } from "react";
import type { NotificationItem } from "@/lib/fixtures/notifications";
import { notificationSectionLabels } from "@/lib/fixtures/notifications";
import { useMountedSession } from "@/lib/use-mounted-session";
import { NotificationRow, orderedSections } from "./notifications-system";

const tabs = [
  { id: "all", label: "All" },
  { id: "like", label: "Likes" },
  { id: "comment", label: "Comments" },
  { id: "follow", label: "Follows" },
] as const;

type NotificationTab = (typeof tabs)[number]["id"];

function BackIcon() {
  return (
    <svg aria-hidden="true" className="size-3" viewBox="0 0 10 20" fill="none">
      <path d="M8 2 2 10l6 8" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
    </svg>
  );
}

export function NotificationsPage() {
  const router = useRouter();
  const { data: session, isPending } = useMountedSession();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [activeTab, setActiveTab] = useState<NotificationTab>("all");

  useEffect(() => {
    if (!session) return;
    fetch("/api/notifications")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { notifications: NotificationItem[] } | null) => {
        if (data) setNotifications(data.notifications);
      });
  }, [session]);

  useEffect(() => {
    if (!isPending && !session) router.replace("/login");
  }, [isPending, router, session]);

  const visibleNotifications = useMemo(() => {
    if (activeTab === "all") return notifications;
    return notifications.filter((notification) => notification.type === activeTab);
  }, [activeTab, notifications]);

  const groupedNotifications = useMemo(
    () =>
      orderedSections
        .map((section) => ({
          section,
          items: visibleNotifications.filter((notification) => notification.section === section),
        }))
        .filter((group) => group.items.length > 0),
    [visibleNotifications],
  );

  function markAllRead() {
    setNotifications((current) => current.map((notification) => ({ ...notification, isRead: true })));
    void fetch("/api/notifications/read-all", { method: "POST" });
  }

  function openNotification(id: string) {
    setNotifications((current) =>
      current.map((notification) =>
        notification.id === id ? { ...notification, isRead: true } : notification,
      ),
    );
    void fetch(`/api/notifications/${id}/read`, { method: "POST" });
  }

  if (isPending || !session) return <main className="min-h-screen bg-canvas" />;

  return (
    <>
      <div className="hidden md:block">
        <Navbar />
      </div>
      <main className="fixed inset-0 overflow-y-auto bg-canvas pb-0 md:static md:mx-auto md:w-full md:max-w-[720px] md:overflow-visible md:px-6 md:pb-16">
      <header className="sticky top-0 z-[100] flex h-14 items-center justify-between border-b border-border bg-chrome px-4 shadow-[0_1px_4px_rgb(0_0_0/0.3)] md:static md:h-auto md:border-0 md:bg-transparent md:px-0 md:pb-2 md:pt-8 md:shadow-none">
        <button
          type="button"
          aria-label="Back"
          onClick={() => router.back()}
          className="tap-target flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent md:hidden"
        >
          <BackIcon />
        </button>
        <h1 className="text-xl font-bold leading-none text-text md:text-[26px]">Notifications</h1>
        <button
          type="button"
          onClick={markAllRead}
          className="text-[11px] font-medium text-accent focus-visible:ring-2 focus-visible:ring-accent md:text-[13px]"
        >
          Mark all read
        </button>
      </header>

      <div>
        <div className="flex gap-2 border-b border-border px-4 py-3.5 md:px-0">
          {tabs.map((tab) => {
            const isActive = tab.id === activeTab;
            return (
              <FilterPill key={tab.id} isActive={isActive} onClick={() => setActiveTab(tab.id)}>
                {tab.label}
              </FilterPill>
            );
          })}
        </div>

        {groupedNotifications.length > 0 ? (
          groupedNotifications.map((group) => (
            <section key={group.section}>
              <h2 className="px-4 pb-2 pt-4 text-xs font-semibold tracking-[0.04em] text-text-muted md:px-0">
                {notificationSectionLabels[group.section]}
              </h2>
              {group.items.map((notification) => (
                <NotificationRow
                  key={notification.id}
                  notification={notification}
                  isRead={notification.isRead}
                  onOpen={openNotification}
                  variant="mobile"
                />
              ))}
            </section>
          ))
        ) : (
          <p className="px-5 py-16 text-center text-sm text-text-muted">No notifications yet</p>
        )}

        <div className="h-[84px] md:hidden" aria-hidden="true" />
      </div>
    </main>
      {/* Every other destination on a phone keeps the tab bar — this one
          dropped it, so the only way out of a full-screen notifications
          list was the back arrow. */}
      <MobileBottomNav />
    </>
  );
}