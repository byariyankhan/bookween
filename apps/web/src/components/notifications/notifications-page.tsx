"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { NotificationItem } from "@/lib/fixtures/notifications";
import { notificationSectionLabels } from "@/lib/fixtures/notifications";
import { useMountedSession } from "@/lib/use-mounted-session";
import { NotificationRow, orderedSections } from "./notifications-system";

const tabs = [
  { id: "all", label: "All" },
  { id: "follow", label: "Follows" },
  { id: "comment", label: "Comments" },
  { id: "like", label: "Likes" },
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
    <main className="min-h-screen bg-canvas pb-0 md:hidden">
      <header className="fixed inset-x-0 top-0 z-[100] flex h-14 items-center justify-between bg-chrome px-4 shadow-[0_1px_4px_rgb(0_0_0/0.3)]">
        <button
          type="button"
          aria-label="Back"
          onClick={() => router.back()}
          className="flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          <BackIcon />
        </button>
        <h1 className="text-xl font-bold text-text">Notifications</h1>
        <button
          type="button"
          onClick={markAllRead}
          className="text-[11px] font-medium text-accent focus-visible:ring-2 focus-visible:ring-accent"
        >
          Mark all read
        </button>
      </header>

      <div className="pt-14">
        <div className="flex gap-1.5 px-4 pb-2 pt-3">
          {tabs.map((tab) => {
            const isActive = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`h-7 rounded-pill px-2.5 text-xs transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
                  isActive
                    ? "bg-accent/12 font-semibold text-accent"
                    : "font-medium text-text-muted hover:text-text"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {groupedNotifications.length > 0 ? (
          groupedNotifications.map((group) => (
            <section key={group.section}>
              <h2 className="px-5 pb-2 pt-2 text-xs font-semibold text-text-muted">
                {notificationSectionLabels[group.section]}
              </h2>
              {group.items.map((notification) => (
                <NotificationRow
                  key={notification.id}
                  notification={notification}
                  isRead={notification.isRead}
                  onOpen={openNotification}
                />
              ))}
            </section>
          ))
        ) : (
          <p className="px-5 py-16 text-center text-sm text-text-muted">No notifications yet</p>
        )}

        <div className="h-[84px]" aria-hidden="true" />
      </div>
    </main>
  );
}
