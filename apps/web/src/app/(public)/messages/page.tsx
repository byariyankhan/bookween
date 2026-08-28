import type { Metadata } from "next";
import { MessagesScreen } from "@/components/messages/messages-page";

export const metadata: Metadata = { title: "Chats" };

export default function MessagesPage() {
  return <MessagesScreen />;
}
