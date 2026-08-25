"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeftIcon, ChevronDownIcon } from "@/components/ui/icons";
import { OnboardingDesktopShell } from "./onboarding-desktop-shell";

const locations = ["Dhaka", "Chattogram", "Rajshahi", "Khulna", "Sylhet"] as const;
const countries = ["Bangladesh"] as const;

export function LocationForm() {
  const router = useRouter();
  const [location, setLocation] = useState<(typeof locations)[number]>("Dhaka");
  const [country, setCountry] = useState<(typeof countries)[number]>("Bangladesh");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/user/profile")
      .then((response) => (response.ok ? (response.json() as Promise<{ location?: string }>) : null))
      .then((profile) => {
        if (cancelled || !profile?.location) return;
        const [savedCity, savedCountry] = profile.location.split(",").map((part) => part.trim());
        if ((locations as readonly string[]).includes(savedCity)) {
          setLocation(savedCity as (typeof locations)[number]);
        }
        if ((countries as readonly string[]).includes(savedCountry)) {
          setCountry(savedCountry as (typeof countries)[number]);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  async function finish() {
    setIsSaving(true);
    const response = await fetch("/api/user/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ location: `${location}, ${country}` }),
    });
    setIsSaving(false);

    if (response.status === 401) {
      router.push("/login");
      return;
    }
    router.push("/");
  }

  const desktop = (
    <OnboardingDesktopShell
      step={3}
      kicker="ROOTED IN PLACE"
      headline="Where you are shapes what you discover."
      body="Your location helps Bookween surface writing, people, and perspectives that are more relevant to where you live, without limiting you to your region."
      bullets={["Discover voices from your region", "Find locally relevant writing", "Stay connected to the wider world"]}
      footer="Local context. Global perspective."
      title="Set Your Location"
      subtitle="Choose your location to make local discovery more relevant."
    >
      <div className="flex flex-col gap-5">
        <label className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold text-text/60">Country</span>
          <span className="relative">
            <select
              value={country}
              onChange={(event) => setCountry(event.target.value as (typeof countries)[number])}
              className="h-12 w-full appearance-none rounded-3xl border border-accent bg-[#0e1424] px-5 pr-10 text-[15px] text-text outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {countries.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
            <ChevronDownIcon aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-text-muted" />
          </span>
        </label>
        <label className="flex flex-col gap-2">
          <span className="flex items-baseline justify-between">
            <span className="text-[13px] font-semibold text-text/60">City / State / Region</span>
            <span className="text-[11px] text-text/40">Choose one only</span>
          </span>
          <span className="relative">
            <select
              value={location}
              onChange={(event) => setLocation(event.target.value as (typeof locations)[number])}
              className="h-12 w-full appearance-none rounded-3xl border border-text/[0.12] bg-[#0e1424] px-5 pr-10 text-[15px] text-text outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {locations.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
            <ChevronDownIcon aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-text-muted" />
          </span>
        </label>
      </div>
      <button
        type="button"
        disabled={isSaving}
        onClick={finish}
        className="btn-primary flex h-12 w-full items-center justify-center rounded-3xl text-[15px] font-semibold text-accent-contrast focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSaving ? "Saving…" : "Done"}
      </button>
    </OnboardingDesktopShell>
  );

  return (
    <>
    {desktop}
    <main className="flex min-h-screen items-center justify-center bg-[#050912] px-0 text-text sm:px-6 md:hidden">
      <section className="relative min-h-screen w-full max-w-[375px] overflow-hidden rounded-[32px] bg-canvas px-6 py-5 sm:min-h-[812px] sm:shadow-card">
        <Link
          href="/onboarding/language"
          aria-label="Back to languages"
          className="relative z-10 flex size-7 items-center justify-center rounded-full text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeftIcon className="size-5" />
        </Link>

        <div className="mt-[183px]">
          <h1 className="text-[24px] font-bold leading-7 text-text">Where are you based?</h1>
          <p className="mt-3 text-sm leading-5 text-text-muted">
            This helps us show you relevant articles and connect you with nearby readers.
          </p>

          <label className="mt-7 block text-xs font-semibold uppercase leading-4 text-text-muted" htmlFor="onboarding-location">
            City / State / Region
          </label>
          <p className="mt-1 text-[11px] leading-4 text-text-muted/60">You can choose only one from these three.</p>
          <div className="relative mt-1">
            <select
              id="onboarding-location"
              value={location}
              className="h-12 w-full appearance-none rounded-control border border-border bg-input px-4 pr-11 text-sm text-text outline-none transition-colors focus:border-accent focus:ring-1 focus:ring-accent"
              onChange={(event) => setLocation(event.target.value as (typeof locations)[number])}
            >
              {locations.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
            <ChevronDownIcon className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-text-muted" />
          </div>

          <label className="mt-5 block text-xs font-semibold uppercase leading-4 text-text-muted" htmlFor="onboarding-country">
            Country
          </label>
          <div className="relative mt-2">
            <select
              id="onboarding-country"
              value={country}
              className="h-12 w-full appearance-none rounded-control border border-border bg-input px-4 pr-11 text-sm text-text outline-none transition-colors focus:border-accent focus:ring-1 focus:ring-accent"
              onChange={(event) => setCountry(event.target.value as (typeof countries)[number])}
            >
              {countries.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
            <ChevronDownIcon className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-text-muted" />
          </div>

          <button
            type="button"
            disabled={isSaving}
            className="btn-primary mt-7 flex h-12 w-full items-center justify-center rounded-pill text-sm font-semibold text-accent-contrast focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
            onClick={finish}
          >
            {isSaving ? "Saving…" : "Done"}
          </button>
        </div>
      </section>
    </main>
    </>
  );
}
