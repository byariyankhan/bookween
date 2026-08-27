// One message in a thread, as the API returns it.
//
// This type used to live in `lib/fixtures/messages.ts` beside a hardcoded
// "Sarah Ahmed" conversation. Messaging has been real for a long time and
// nothing imported that fixture any more — it was deleted with this move,
// so there is no longer a set of invented names one wrong import away
// from a real screen.
export type ChatMessage = {
  id: string;
  from: "me" | "them";
  text: string;
  // ISO string. 07.02 prints a time under every bubble; before this the
  // column was selected only to ORDER BY and never returned, so the UI
  // rendered a hardcoded "10:32 AM" under every single message.
  createdAt: string;
};

// The bubble timestamp under each message (07.02: "10:23 AM").
export function formatMessageTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

// The divider above the first message of each day, so a long thread does
// not read as one endless afternoon.
export function formatMessageDay(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (sameDay(date, today)) return "Today";
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (sameDay(date, yesterday)) return "Yesterday";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
