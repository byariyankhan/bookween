import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { VerifyAuthorApplication } from "@/components/verification/verify-author-application";
import { auth } from "@/server/auth";

export const metadata: Metadata = {
  title: "Apply for Verification",
  description: "Apply to become a verified Bookween author.",
};

export const dynamic = "force-dynamic";

// Signed-out visitors cannot apply: an application is reviewed against a
// real account, and the submit endpoint requires a session anyway. Without
// this the form rendered for anyone, accepted a category, a document and a
// note, and only failed at the very end — asking a stranger to prepare an
// application for an account that does not exist.
export default async function VerifyAuthorPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  return <VerifyAuthorApplication />;
}
