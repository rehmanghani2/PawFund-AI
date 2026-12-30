"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Recommendation = {
  priority: "high" | "medium" | "low";
  title: string;
  evidence: string;
  action: string;
};

type CampaignGuidance = {
  campaign_id: string;
  title: string;
  currency: string;
  status: string;
  goal_amount: number;
  raised_amount: number;
  remaining_amount: number;
  progress_percent: number;
  successful_donation_count: number;
  failed_payment_count: number;
  recommendations: Recommendation[];
};

type GuidanceResponse = {
  campaign_count: number;
  active_campaign_count: number;
  campaigns: CampaignGuidance[];
  limitations: string[];
};

function money(value: number, currency: string) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(value);
}

const priorityStyles: Record<Recommendation["priority"], string> = {
  high: "bg-rose-50 text-rose-700 ring-rose-600/20",
  medium: "bg-amber-50 text-amber-700 ring-amber-600/20",
  low: "bg-slate-100 text-slate-600 ring-slate-500/20",
};

export default function FundraisingGuidancePage() {
  const [data, setData] = useState<GuidanceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      const token = window.localStorage.getItem("pawfund_shelter_token");
      if (!token) {
        window.location.assign("/shelter");
        return;
      }

      try {
        const response = await fetch("/api/shelter/insights/fundraising-guidance", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const payload = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(payload?.detail ?? "Unable to load fundraising guidance.");
        }
        setData(payload as GuidanceResponse);
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Unable to load fundraising guidance.");
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, []);

  return (
    <main className="min-h-screen bg-[#f6f8f6] text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/shelter" className="text-xl font-bold tracking-tight text-[#123c32]">pawfund<span className="text-emerald-500">.</span></Link>
          <Link href="/shelter" className="text-sm font-semibold text-emerald-700 hover:underline">← Shelter dashboard</Link>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 py-9 sm:px-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">PawFund AI · Shelter decision support</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Fundraising guidance</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
          Practical next steps based on your campaign goals, recorded fundraising progress, payment outcomes, and profile completeness.
        </p>

        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
          These are transparent, rule-based recommendations—not predictions of donations or guarantees of fundraising results. Payment records are simulated in this competition demo.
        </div>

        {loading && <p className="mt-8 text-sm text-slate-500">Preparing your campaign guidance…</p>}
        {error && <p role="alert" className="mt-8 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}

        {data && (
          <>
            <section className="mt-8 grid gap-4 sm:grid-cols-2">
              <Metric label="Your campaigns" value={String(data.campaign_count)} detail="All campaign statuses" />
              <Metric label="Active campaigns" value={String(data.active_campaign_count)} detail="Currently open for fundraising" />
            </section>

            {data.campaigns.length === 0 ? (
              <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-8 text-center">
                <h2 className="text-lg font-semibold">No campaigns to review yet</h2>
                <p className="mt-2 text-sm text-slate-500">Create a campaign to receive practical fundraising recommendations.</p>
                <Link href="/shelter" className="mt-5 inline-flex rounded-xl bg-[#176b50] px-5 py-3 text-sm font-semibold text-white hover:bg-[#12553f]">Go to shelter dashboard</Link>
              </section>
            ) : (
              <section className="mt-8 space-y-5">
                {data.campaigns.map((campaign) => (
                  <article key={campaign.campaign_id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-lg font-semibold">{campaign.title}</h2>
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize text-slate-600">{campaign.status}</span>
                        </div>
                        <p className="mt-2 text-sm text-slate-500">
                          {money(campaign.raised_amount, campaign.currency)} raised of {money(campaign.goal_amount, campaign.currency)}
                        </p>
                      </div>
                      <div className="sm:text-right">
                        <p className="text-2xl font-semibold tabular-nums">{campaign.progress_percent.toFixed(1)}%</p>
                        <p className="text-xs text-slate-500">funding progress</p>
                      </div>
                    </div>

                    <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-emerald-600" style={{ width: `${campaign.progress_percent}%` }} />
                    </div>
                    <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-slate-500">
                      <span>{money(campaign.remaining_amount, campaign.currency)} remaining</span>
                      <span>{campaign.successful_donation_count} successful · {campaign.failed_payment_count} failed attempts</span>
                    </div>

                    <div className="mt-6 border-t border-slate-100 pt-5">
                      <h3 className="font-semibold">Recommended next steps</h3>
                      <div className="mt-4 space-y-3">
                        {campaign.recommendations.map((item, index) => (
                          <div key={`${campaign.campaign_id}-${index}`} className="rounded-xl border border-slate-200 p-4">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="text-sm font-semibold">{item.title}</h4>
                              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ring-inset ${priorityStyles[item.priority]}`}>{item.priority} priority</span>
                            </div>
                            <p className="mt-2 text-xs leading-5 text-slate-500"><strong>Based on:</strong> {item.evidence}</p>
                            <p className="mt-2 text-sm leading-6 text-slate-700"><strong>Suggested action:</strong> {item.action}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </article>
                ))}
              </section>
            )}

            <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="font-semibold">How to interpret these recommendations</h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-slate-600">
                {data.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}
              </ul>
            </section>
          </>
        )}
      </div>
    </main>
  );
}

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-3 text-3xl font-semibold tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-slate-400">{detail}</p>
    </div>
  );
}
