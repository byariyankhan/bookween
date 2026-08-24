import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LegalPage } from "@/components/legal/legal-page";
import { getPolicyBySlug, policyDocuments, policyRoutes } from "@/components/legal/policy-content";

type PageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return Object.values(policyRoutes)
    .filter((route) => route.startsWith("/policies/"))
    .map((route) => ({ slug: route.replace("/policies/", "") }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const key = getPolicyBySlug((await params).slug);
  if (!key) return {};
  const document = policyDocuments[key];
  return {
    title: { absolute: `${document.title} | Bookween` },
    description: document.description,
    alternates: { canonical: policyRoutes[key] },
  };
}

export default async function PolicyRoute({ params }: PageProps) {
  const key = getPolicyBySlug((await params).slug);
  if (!key) notFound();
  return <LegalPage policyKey={key} />;
}
