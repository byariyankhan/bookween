import type { Metadata } from "next";
import { MessagesScreen } from "@/components/messages/messages-page";

export const metadata: Metadata = { title: "Chat" };

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const { conversationId } = await params;
  return <MessagesScreen conversationId={conversationId} />;
}
