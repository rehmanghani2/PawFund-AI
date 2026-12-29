"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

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

type Donation = {
  amount: string;
  currency: string;
  donor_name: string;
  created_at: string;
};

function money(amount: number | string, currency: string) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number(amount));
}

export default function CampaignDetail({ campaignId }: { campaignId: string }) {
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [amount, setAmount] = useState("20");
  const [donorName, setDonorName] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [outcome, setOutcome] = useState<"success" | "failed">("success");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadCampaign() {
    const [campaignResponse, donationResponse] = await Promise.all([
      fetch(`/api/public/campaigns/${campaignId}`, { cache: "no-store" }),
      fetch(`/api/public/campaigns/${campaignId}/donations`, { cache: "no-store" }),
    ]);
    if (!campaignResponse.ok) throw new Error("This campaign could not be found.");
    const campaignData = (await campaignResponse.json()) as Campaign;
    const donationData = donationResponse.ok ? ((await donationResponse.json()) as Donation[]) : [];
    setCampaign(campaignData);
    setDonations(donationData);
  }

  useEffect(() => {
    queueMicrotask(() => {
      loadCampaign()
        .catch((reason: unknown) =>
          setError(reason instanceof Error ? reason.message : "Something went wrong."),
        )
        .finally(() => setLoading(false));
    });
    // Load once for the selected campaign.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaignId]);

  async function handleDonate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSubmitting(true);

    try {
      const response = await fetch("/api/public/donations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaign_id: campaignId,
          amount,
          donor_name: donorName.trim() || null,
          is_anonymous: anonymous,
          idempotency_key: crypto.randomUUID(),
          simulated_outcome: outcome,
        }),
      });
      const result = (await response.json()) as {
        detail?: string;
        payment_status?: "success" | "failed";
        payment_reference?: string;
      };
      if (!response.ok) throw new Error(result.detail ?? "Donation could not be processed.");

      if (result.payment_status === "success") {
        setMessage(`Simulated payment successful. Reference: ${result.payment_reference}`);
        await loadCampaign();
      } else {
        setMessage("The simulated payment was declined. No funds were added to the campaign.");
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <main className="min-h-screen bg-zinc-50 p-8 dark:bg-zinc-950">Loading campaign…</main>;
  }
  if (!campaign) {
    return (
      <main className="min-h-screen bg-zinc-50 p-8 dark:bg-zinc-950">
        <p role="alert" className="text-red-700">{error || "Campaign not found."}</p>
        <Link href="/campaigns" className="mt-4 inline-block text-emerald-700 hover:underline">Browse campaigns</Link>
      </main>
    );
  }

  const progress = Math.min(100, (campaign.raised_amount / campaign.goal_amount) * 100);

  return (
    <main className="min-h-screen bg-zinc-50 px-5 py-12 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50 sm:px-8">
      <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[1.3fr_0.7fr]">
        <section>
          <Link href="/campaigns" className="text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-400">← All campaigns</Link>
          {campaign.animal_photo_url && <img src={campaign.animal_photo_url} alt={campaign.animal_name} className="mt-6 max-h-[420px] w-full rounded-2xl object-cover" />}\n          <p className="mt-8 text-sm font-semibold uppercase tracking-[0.2em] text-emerald-700 dark:text-emerald-400">{campaign.species} · {campaign.location}</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight">{campaign.title}</h1>
          <p className="mt-2 text-zinc-500">Helping {campaign.animal_name} · {campaign.shelter_name}</p>
          <div className="mt-8 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="text-lg font-semibold">The story</h2>\n            {campaign.animal_description && <p className="mt-3 text-sm leading-6 text-zinc-500 dark:text-zinc-400">{campaign.animal_description}</p>}
            <p className="mt-4 whitespace-pre-wrap leading-7 text-zinc-600 dark:text-zinc-300">{campaign.story}</p>
            <div className="mt-8">
              <div className="flex justify-between gap-4 text-sm">
                <span className="font-semibold">{money(campaign.raised_amount, campaign.currency)} raised</span>
                <span className="text-zinc-500">Goal {money(campaign.goal_amount, campaign.currency)}</span>
              </div>
              <div className="mt-3 h-3 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                <div className="h-full rounded-full bg-emerald-600" style={{ width: `${progress}%` }} />
              </div>
              <p className="mt-2 text-sm text-zinc-500">{Math.round(progress)}% funded</p>
            </div>
          </div>

          <div className="mt-8">
            <h2 className="text-xl font-bold">Recent supporters</h2>
            {donations.length === 0 ? (
              <p className="mt-3 text-sm text-zinc-500">Be the first to support this campaign.</p>
            ) : (
              <ul className="mt-4 divide-y divide-zinc-200 rounded-2xl border border-zinc-200 bg-white px-5 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
                {donations.map((donation, index) => (
                  <li key={`${donation.created_at}-${index}`} className="flex justify-between gap-4 py-4 text-sm">
                    <span>{donation.donor_name}</span>
                    <span className="font-semibold">{money(donation.amount, donation.currency)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <aside className="h-fit rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-xl font-bold">Make a donation</h2>
          <p className="mt-2 text-sm text-zinc-500">Choose an amount to support {campaign.animal_name}.</p>
          {campaign.status !== "active" ? (
            <p className="mt-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">This campaign is not currently accepting donations.</p>
          ) : (
            <form onSubmit={handleDonate} className="mt-6 space-y-4">
              <label className="block text-sm font-medium">
                Donation amount ({campaign.currency})
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-base outline-none focus:border-emerald-600 dark:border-zinc-700 dark:bg-zinc-950"
                />
              </label>
              <label className="block text-sm font-medium">
                Your name (optional)
                <input
                  value={donorName}
                  onChange={(event) => setDonorName(event.target.value)}
                  disabled={anonymous}
                  maxLength={120}
                  placeholder="Enter your name"
                  className="mt-2 w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-base outline-none focus:border-emerald-600 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-950"
                />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={anonymous} onChange={(event) => setAnonymous(event.target.checked)} className="size-4 accent-emerald-700" />
                Show my donation as anonymous
              </label>
              <label className="block text-sm font-medium">
                Simulate payment result
                <select
                  value={outcome}
                  onChange={(event) => setOutcome(event.target.value as "success" | "failed")}
                  className="mt-2 w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-base dark:border-zinc-700 dark:bg-zinc-950"
                >
                  <option value="success">Successful payment</option>
                  <option value="failed">Declined payment</option>
                </select>
              </label>
              <p className="rounded-xl bg-sky-50 p-3 text-xs leading-5 text-sky-800">
                Demo checkout only. No real payment is collected or charged.
              </p>
              {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
              {message && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-emerald-700 px-4 py-3 font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? "Processing…" : `Donate ${money(amount || 0, campaign.currency)}`}
              </button>
            </form>
          )}
        </aside>
      </div>
    </main>
  );
}
