"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

type Period = "daily" | "weekly" | "monthly";
type Analytics = {
  period: Period;
  total_payment_attempts: number;
  payment_status: { success: number; failed: number };
  currency_totals: Array<{ currency: string; successful_amount: number; successful_count: number; failed_count: number }>;
  trend: Array<{ period: string; currency: string; successful_amount: number; successful_count: number; failed_count: number }>;
  campaign_performance: Array<{ campaign_id: string; title: string; currency: string; goal_amount: number; successful_amount: number; successful_count: number; failed_count: number }>;
};

function money(amount: number, currency: string) {
  return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);
}

export default function ShelterAnalyticsPage() {
  const [period, setPeriod] = useState<Period>("daily");
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async (selected: Period) => {
    const token = window.localStorage.getItem("pawfund_shelter_token");
    if (!token) {
      window.location.assign("/shelter");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/shelter/analytics/mine?period=${selected}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Unable to load donation analytics.");
      setData((await response.json()) as Analytics);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load analytics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => { void load(period); });
  }, [load, period]);

  const maxTrendAmount = useMemo(
    () => Math.max(1, ...((data?.trend ?? []).map((item) => item.successful_amount))),
    [data],
  );

  async function exportCsv() {
    const token = window.localStorage.getItem("pawfund_shelter_token");
    if (!token) {
      window.location.assign("/shelter");
      return;
    }
    setExporting(true);
    setError("");
    try {
      const response = await fetch("/api/shelter/analytics/mine/export.csv", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Unable to export the donation report.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "pawfund-donations.csv";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to export report.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f6f8f6] text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/shelter" className="text-xl font-bold tracking-tight text-[#123c32]">pawfund<span className="text-emerald-500">.</span></Link>
          <Link href="/shelter" className="text-sm font-semibold text-emerald-700 hover:text-emerald-800">← Shelter dashboard</Link>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-5 py-9 sm:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">Fundraising insights</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">Donation analytics</h1>
            <p className="mt-2 text-sm text-slate-500">Review payment outcomes, fundraising trends, and campaign performance.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select aria-label="Trend grouping" value={period} onChange={(event) => setPeriod(event.target.value as Period)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium">
              <option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option>
            </select>
            <button onClick={exportCsv} disabled={exporting} className="rounded-xl bg-[#176b50] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#12553f] disabled:opacity-60">{exporting ? "Preparing…" : "Export CSV ↓"}</button>
          </div>
        </div>

        {error && <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        {loading ? <p className="mt-10 text-sm text-slate-500">Loading analytics…</p> : data && <>
          <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Metric label="Payment attempts" value={String(data.total_payment_attempts)} detail="Successful and failed" />
            <Metric label="Successful payments" value={String(data.payment_status.success)} detail="Counted toward funds raised" />
            <Metric label="Failed payments" value={String(data.payment_status.failed)} detail="Excluded from fundraising totals" />
          </section>

          <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-lg font-semibold">Successful donations by {({ daily: "day", weekly: "week", monthly: "month" }[period])}</h2>
            <p className="mt-1 text-sm text-slate-500">Each currency is shown independently; amounts are never converted or combined.</p>
            {data.trend.length === 0 ? <p className="py-12 text-center text-sm text-slate-400">No donation activity yet.</p> : (
              <div className="mt-6 space-y-4">
                {data.trend.map((item) => (
                  <div key={`${item.period}-${item.currency}`}>
                    <div className="mb-1.5 flex flex-wrap justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-700">{item.period} · {item.currency}</span>
                      <span className="text-slate-500">{money(item.successful_amount, item.currency)} · {item.successful_count} successful · {item.failed_count} failed</span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-600" style={{ width: `${(item.successful_amount / maxTrendAmount) * 100}%` }} /></div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold">Totals by currency</h2><p className="mt-1 text-xs text-slate-500">Successful donation value only</p></div>
              {data.currency_totals.length === 0 ? <p className="p-6 text-sm text-slate-400">No payment records yet.</p> : <div className="divide-y divide-slate-100">{data.currency_totals.map((item) => <div key={item.currency} className="flex items-center justify-between gap-4 px-5 py-4"><div><p className="font-semibold">{item.currency}</p><p className="mt-1 text-xs text-slate-500">{item.successful_count} successful · {item.failed_count} failed</p></div><p className="font-semibold text-emerald-700">{money(item.successful_amount, item.currency)}</p></div>)}</div>}
            </div>
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold">Campaign performance</h2><p className="mt-1 text-xs text-slate-500">Successful donations attributed to each campaign</p></div>
              {data.campaign_performance.length === 0 ? <p className="p-6 text-sm text-slate-400">No campaigns found.</p> : <div className="divide-y divide-slate-100">{data.campaign_performance.map((item) => <div key={item.campaign_id} className="px-5 py-4"><div className="flex items-start justify-between gap-3"><p className="font-semibold">{item.title}</p><p className="whitespace-nowrap text-sm font-semibold text-emerald-700">{money(item.successful_amount, item.currency)}</p></div><p className="mt-1 text-xs text-slate-500">Goal: {money(item.goal_amount, item.currency)} · {item.successful_count} successful · {item.failed_count} failed</p></div>)}</div>}
            </div>
          </section>
        </>}
        <p className="mt-6 text-xs leading-5 text-slate-400">Analytics are limited to your shelter’s campaigns. Only successful simulated payments contribute to fundraising totals. Different currencies are kept separate.</p>
      </div>
    </main>
  );
}

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm font-medium text-slate-500">{label}</p><p className="mt-3 text-3xl font-semibold tracking-tight">{value}</p><p className="mt-1 text-xs text-slate-400">{detail}</p></div>;
}
