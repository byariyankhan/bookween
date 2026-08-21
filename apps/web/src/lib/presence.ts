const ONLINE_THRESHOLD_MS = 2 * 60 * 1000;

export function isOnline(lastSeenAt: Date | string | null): boolean {
  if (!lastSeenAt) return false;
  const date = typeof lastSeenAt === "string" ? new Date(lastSeenAt) : lastSeenAt;
  return Date.now() - date.getTime() < ONLINE_THRESHOLD_MS;
}

export function formatLastSeen(lastSeenAt: Date | string | null): string {
  if (!lastSeenAt) return "Offline";
  if (isOnline(lastSeenAt)) return "Online";

  const date = typeof lastSeenAt === "string" ? new Date(lastSeenAt) : lastSeenAt;
  const minutes = Math.floor((Date.now() - date.getTime()) / 60000);
  if (minutes < 60) return `Active ${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Active ${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `Active ${days}d ago`;
}
