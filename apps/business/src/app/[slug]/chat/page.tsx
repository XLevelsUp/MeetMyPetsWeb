import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { BusinessChat } from "@/components/business-chat";
import { CHAT_MESSAGE_MAX, CHAT_TYPES, cutText, type ChatAbout } from "@/config/business";
import { isMissing, movedTo, queryOf } from "@/lib/public-directory";

export const metadata: Metadata = { title: "Chat", robots: { index: false, follow: false } };

// Where enquiry buttons land until the MeetMyPets app opens chats itself: the message, the app, and WhatsApp as the fallback.
export default async function ChatPage({ params, searchParams }: PageProps<"/[slug]/chat">) {
  const { slug } = await params;
  const query = await searchParams;
  const { m, type, name } = query;
  const kind = CHAT_TYPES.find((t) => t === type);
  const about: ChatAbout | undefined = kind ? { type: kind, name: typeof name === "string" ? name : undefined } : undefined;
  if (await isMissing(slug)) {
    const current = await movedTo(slug);
    if (current) redirect(`/${encodeURIComponent(current)}/chat${queryOf(query)}`);
    notFound();
  }
  return <BusinessChat slug={slug} message={typeof m === "string" ? cutText(m, CHAT_MESSAGE_MAX) : ""} about={about} />;
}
