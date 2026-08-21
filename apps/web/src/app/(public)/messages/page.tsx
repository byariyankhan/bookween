import type { Metadata } from "next";
import { MessagesListPage } from "@/components/messages/messages-page";

export const metadata: Metadata = { title: "Chats" };

export default function MessagesPage() {
  return <MessagesListPage />;
}