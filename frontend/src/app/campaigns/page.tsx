"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Campaign = {
  id: string;
  title: string;
  animal_name: string;
  species: string;
  shelter_name: string;
  location: string;
  story: string;
  goal_amount: number;
  raised_amount: number;
  currency: string;
  status: "active" | "paused" | "completed";
  animal_id: string | null;
  animal_photo_url: string | null;
  animal_description: string | null;
  animal_adoption_status: string | null;
};

function money(amount: number, currency: string) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/public/campaigns")
      .then(async (response) => {
        if (!response.ok) throw new Error("Campaigns could not be loaded.");
        return (await response.json()) as Campaign[];
      })
      .then(setCampaigns)
      .catch((reason: unknown) =>
        setError(reason instanceof Error ? reason.message : "Something went wrong."),
      )
      .finally(() => setLoading(false));
  }, []);

  const activeCampaigns = campaigns.filter((campaign) => campaign.status === "active");

  return (
    <main className="min-h-screen bg-zinc-50 px-5 py-12 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <Link href="/" className="text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-400">
          ← PawFund AI
        </Link>
        <div className="mt-8 max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-700 dark:text-emerald-400">
            Make a difference
          </p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight">Support an animal rescue</h1>
          <p className="mt-4 text-zinc-600 dark:text-zinc-400">
            Discover active shelter campaigns and help fund food, rescue, and everyday care.
          </p>
        </div>

        {loading && <p className="mt-10 text-sm text-zinc-500">Loading campaigns…</p>}
        {error && <p role="alert" className="mt-10 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
        {!loading && !error && activeCampaigns.length === 0 && (
          <p className="mt-10 rounded-2xl border border-dashed border-zinc-300 p-8 text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
            No active campaigns are available right now. Please check back soon.
          </p>
        )}

        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {activeCampaigns.map((campaign) => {
            const progress = Math.min(100, (campaign.raised_amount / campaign.goal_amount) * 100);
            return (
              <article key={campaign.id} className="flex flex-col rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                {campaign.animal_photo_url && <img src={campaign.animal_photo_url} alt={campaign.animal_name} className="mb-4 h-44 w-full rounded-xl object-cover" />}\n                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                  {campaign.species} · {campaign.location}
                </p>
                <h2 className="mt-3 text-xl font-bold">{campaign.title}</h2>
                <p className="mt-1 text-sm text-zinc-500">For {campaign.animal_name} · {campaign.shelter_name}</p>
                <p className="mt-4 line-clamp-3 flex-1 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{campaign.story}</p>
                <div className="mt-6">
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="font-semibold">{money(campaign.raised_amount, campaign.currency)} raised</span>
                    <span className="text-zinc-500">{Math.round(progress)}%</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <div className="h-full rounded-full bg-emerald-600" style={{ width: `${progress}%` }} />
                  </div>
                  <p className="mt-2 text-xs text-zinc-500">Goal: {money(campaign.goal_amount, campaign.currency)}</p>
                </div>
                <Link href={`/campaigns/${campaign.id}`} className="mt-6 inline-flex justify-center rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800">
                  View campaign & donate
                </Link>
              </article>
            );
          })}
        </div>
      </div>
    </main>
  );
}
