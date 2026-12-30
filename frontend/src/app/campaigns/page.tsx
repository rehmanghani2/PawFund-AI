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

type DiscoveryInsight = {
  campaign: Campaign;
  predicted_adoption_speed: number;
  predicted_category: string;
  long_stay_probability: number;
  model_version: string;
  discovery_reason: string;
  limitations: string[];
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
  const [discovery, setDiscovery] = useState<Record<string, DiscoveryInsight>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [insightNotice, setInsightNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/public/campaigns", { cache: "no-store" });
        if (!response.ok) throw new Error("Campaigns could not be loaded.");
        const rows = (await response.json()) as Campaign[];
        if (!cancelled) setCampaigns(rows);

        const insightResponse = await fetch("/api/public/campaigns/ai-discovery", { cache: "no-store" });
        if (!insightResponse.ok) {
          if (!cancelled) setInsightNotice("AI discovery is temporarily unavailable. All active campaigns remain available below.");
          return;
        }
        const insights = (await insightResponse.json()) as DiscoveryInsight[];
        if (!cancelled) {
          setDiscovery(Object.fromEntries(insights.map((item) => [item.campaign.id, item])));
        }
      } catch (reason) {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "Something went wrong.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, []);

  const activeCampaigns = campaigns.filter((campaign) => campaign.status === "active");
  const recommendedIds = Object.keys(discovery);
  const orderedCampaigns = [
    ...recommendedIds.map((id) => activeCampaigns.find((campaign) => campaign.id === id)).filter((item): item is Campaign => Boolean(item)),
    ...activeCampaigns.filter((campaign) => !discovery[campaign.id]),
  ];

  return (
    <main className="min-h-screen bg-zinc-50 px-5 py-12 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <Link href="/" className="text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-400">
          ← PawFund AI
        </Link>
        <div className="mt-8 max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-700 dark:text-emerald-400">
            Make a difference
          </p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight">Support an animal rescue</h1>
          <p className="mt-4 text-zinc-600 dark:text-zinc-400">
            Discover active shelter campaigns and help fund food, rescue, and everyday care.
            AI discovery uses historical adoption patterns to help surface linked animal campaigns.
          </p>
        </div>

        <section className="mt-8 rounded-2xl border border-emerald-100 bg-emerald-50/70 p-5 dark:border-emerald-900 dark:bg-emerald-950/30">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-emerald-950 dark:text-emerald-100">AI-assisted campaign discovery</h2>
              <p className="mt-1 max-w-3xl text-sm leading-6 text-emerald-900/75 dark:text-emerald-200/75">
                The historical AdoptionSpeed model estimates adoption-category probabilities from saved animal attributes.
                Campaigns with a higher probability for the longest historical category are surfaced first; remaining funding gap breaks ties.
              </p>
            </div>
            <span className="rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-zinc-900 dark:text-emerald-200">
              Model-assisted
            </span>
          </div>
          <p className="mt-3 text-xs leading-5 text-emerald-900/70 dark:text-emerald-200/70">
            This is not a medical assessment, rescue-urgency score, donation-likelihood estimate, or guarantee of adoption. It is available only for active campaigns linked to an animal profile.
          </p>
        </section>

        {loading && <p className="mt-10 text-sm text-zinc-500">Loading campaigns…</p>}
        {error && <p role="alert" className="mt-10 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
        {insightNotice && <p role="status" className="mt-5 text-sm text-amber-700 dark:text-amber-300">{insightNotice}</p>}
        {!loading && !error && activeCampaigns.length === 0 && (
          <p className="mt-10 rounded-2xl border border-dashed border-zinc-300 p-8 text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
            No active campaigns are available right now. Please check back soon.
          </p>
        )}

        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {orderedCampaigns.map((campaign) => {
            const progress = Math.min(100, (campaign.raised_amount / campaign.goal_amount) * 100);
            const insight = discovery[campaign.id];
            return (
              <article key={campaign.id} className="flex flex-col rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                {campaign.animal_photo_url && <img src={campaign.animal_photo_url} alt={campaign.animal_name} className="mb-4 h-44 w-full rounded-xl object-cover" />}
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                  {campaign.species} · {campaign.location}
                </p>
                <h2 className="mt-3 text-xl font-bold">{campaign.title}</h2>
                <p className="mt-1 text-sm text-zinc-500">For {campaign.animal_name} · {campaign.shelter_name}</p>
                <p className="mt-4 line-clamp-3 flex-1 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{campaign.story}</p>

                {insight && (
                  <div className="mt-5 rounded-xl border border-emerald-100 bg-emerald-50/70 p-3 dark:border-emerald-900 dark:bg-emerald-950/30">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">Historical AI insight</p>
                    <p className="mt-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">{insight.predicted_category}</p>
                    <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                      {Math.round(insight.long_stay_probability * 100)}% model probability for the longest historical category
                    </p>
                    <p className="mt-2 text-xs leading-5 text-zinc-600 dark:text-zinc-400">{insight.discovery_reason}</p>
                    <p className="mt-2 text-[10px] text-zinc-500">Model {insight.model_version}</p>
                  </div>
                )}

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
