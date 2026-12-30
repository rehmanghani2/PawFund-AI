"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

type FormValues = {
  type: number;
  age: number;
  breed1: number;
  breed2: number;
  gender: number;
  color1: number;
  color2: number;
  color3: number;
  maturity_size: number;
  fur_length: number;
  vaccinated: number;
  dewormed: number;
  sterilized: number;
  health: number;
  quantity: number;
  fee: number;
  state: number;
  video_amt: number;
  photo_amt: number;
};

type Insight = {
  predicted_adoption_speed: number;
  predicted_category: string;
  class_probabilities: Record<string, number>;
  model_version: string;
  interpretation: string;
  limitations: string[];
};

const initialValues: FormValues = {
  type: 1,
  age: 12,
  breed1: 0,
  breed2: 0,
  gender: 1,
  color1: 1,
  color2: 0,
  color3: 0,
  maturity_size: 2,
  fur_length: 1,
  vaccinated: 2,
  dewormed: 2,
  sterilized: 2,
  health: 1,
  quantity: 1,
  fee: 0,
  state: 0,
  video_amt: 0,
  photo_amt: 1,
};

const fields: {
  key: keyof FormValues;
  label: string;
  help: string;
  min: number;
  max: number;
  step?: number;
}[] = [
  { key: "type", label: "Animal type code", help: "1 = Dog, 2 = Cat", min: 1, max: 2 },
  { key: "age", label: "Age (months)", help: "Animal age in months", min: 0, max: 300 },
  { key: "breed1", label: "Primary breed code", help: "Use PetFinder dataset breed code; 0 = unknown", min: 0, max: 5000 },
  { key: "breed2", label: "Secondary breed code", help: "Use 0 if not mixed / unknown", min: 0, max: 5000 },
  { key: "gender", label: "Gender code", help: "1 = Male, 2 = Female, 3 = Mixed", min: 1, max: 3 },
  { key: "color1", label: "Primary color code", help: "PetFinder dataset color code", min: 0, max: 7 },
  { key: "color2", label: "Secondary color code", help: "Use 0 if not applicable", min: 0, max: 7 },
  { key: "color3", label: "Third color code", help: "Use 0 if not applicable", min: 0, max: 7 },
  { key: "maturity_size", label: "Maturity size code", help: "0 = Not specified; 1 = Small; 2 = Medium; 3 = Large; 4 = Extra Large", min: 0, max: 5 },
  { key: "fur_length", label: "Fur length code", help: "0 = Not specified; 1 = Short; 2 = Medium; 3 = Long", min: 0, max: 4 },
  { key: "vaccinated", label: "Vaccination code", help: "1 = Yes; 2 = No; 3 = Not sure", min: 0, max: 3 },
  { key: "dewormed", label: "Deworming code", help: "1 = Yes; 2 = No; 3 = Not sure", min: 0, max: 3 },
  { key: "sterilized", label: "Sterilization code", help: "1 = Yes; 2 = No; 3 = Not sure", min: 0, max: 3 },
  { key: "health", label: "Health code", help: "1 = Healthy; 2 = Minor injury; 3 = Serious injury", min: 0, max: 4 },
  { key: "quantity", label: "Number of animals", help: "Number represented by this listing", min: 1, max: 100 },
  { key: "fee", label: "Adoption fee", help: "Fee value in the source dataset", min: 0, max: 100000 },
  { key: "state", label: "State code", help: "PetFinder source dataset state code", min: 0, max: 100000 },
  { key: "video_amt", label: "Number of videos", help: "Videos attached to the listing", min: 0, max: 100 },
  { key: "photo_amt", label: "Number of photos", help: "Photos attached to the listing", min: 0, max: 1000, step: 0.1 },
];

const categories = [
  { id: "0", label: "Same day" },
  { id: "1", label: "Within 1–7 days" },
  { id: "2", label: "Within 8–30 days" },
  { id: "3", label: "Within 31–90 days" },
  { id: "4", label: "Not adopted within 100 days" },
];

export default function ShelterInsightsPage() {
  const [token, setToken] = useState("");
  const [values, setValues] = useState<FormValues>(initialValues);
  const [insight, setInsight] = useState<Insight | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem("pawfund_shelter_token") ?? "";
    queueMicrotask(() => {
      setToken(saved);
      setAuthReady(true);
    });
  }, []);

  async function getInsight(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setInsight(null);
    try {
      const response = await fetch("/api/shelter/insights/adoption-speed", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(values),
        cache: "no-store",
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.detail ?? "The adoption insight could not be generated.");
      }
      setInsight(payload as Insight);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  if (!authReady) {
    return <main className="min-h-screen bg-[#f6f8f6] p-8 text-sm text-slate-500">Loading shelter session…</main>;
  }

  if (!token) {
    return (
      <main className="min-h-screen bg-[#f6f8f6] px-5 py-16 text-slate-900">
        <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <h1 className="text-2xl font-semibold">Shelter sign-in required</h1>
          <p className="mt-3 text-sm text-slate-500">Sign in to your approved shelter account to access AI adoption insights.</p>
          <Link href="/shelter" className="mt-6 inline-flex rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white">Go to shelter portal</Link>
        </div>
      </main>
    );
  }

  const predictedLabel = insight
    ? categories.find((category) => category.id === String(insight.predicted_adoption_speed))?.label ?? insight.predicted_category
    : "";

  return (
    <main className="min-h-screen bg-[#f6f8f6] px-5 py-10 text-slate-900 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <Link href="/shelter" className="text-sm font-semibold text-emerald-700 hover:underline">← Shelter dashboard</Link>
        <header className="mt-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">PawFund AI · Decision support</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Adoption speed insights</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
            Estimate the historical PetFinder AdoptionSpeed category from an animal listing. Enter the source dataset's numeric codes for breed, color, and state.
          </p>
        </header>

        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
          This is a historical category estimate, not a guaranteed adoption timeline. It does not measure medical urgency, rescue priority, or donation likelihood.
        </div>

        <form onSubmit={getInsight} className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Animal listing details</h2>
              <p className="mt-1 text-sm text-slate-500">All 19 fields required by the trained model.</p>
            </div>
            <button
              type="button"
              onClick={() => { setValues(initialValues); setInsight(null); setError(""); }}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Reset fields
            </button>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {fields.map((field) => (
              <label key={field.key} className="block">
                <span className="block text-sm font-semibold text-slate-700">{field.label}</span>
                <input
                  type="number"
                  required
                  min={field.min}
                  max={field.max}
                  step={field.step ?? 1}
                  value={values[field.key]}
                  onChange={(event) =>
                    setValues((current) => ({
                      ...current,
                      [field.key]: field.step ? Number(event.target.value) : Number.parseInt(event.target.value || "0", 10),
                    }))
                  }
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                />
                <span className="mt-1.5 block text-xs leading-5 text-slate-500">{field.help}</span>
              </label>
            ))}
          </div>

          {error && <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}

          <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-6">
            <p className="max-w-xl text-xs leading-5 text-slate-500">The model uses the historical PetFinder dataset's coded values. Do not guess breed, color, or state codes if you need a reliable input.</p>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-[#176b50] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#12553f] disabled:cursor-wait disabled:opacity-60"
            >
              {busy ? "Generating insight…" : "Generate adoption insight"}
            </button>
          </div>
        </form>

        {insight && (
          <section aria-live="polite" className="mt-8 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">Model estimate</p>
            <h2 className="mt-2 text-2xl font-semibold">{predictedLabel}</h2>
            <p className="mt-2 text-sm text-slate-600">{insight.interpretation}</p>
            <p className="mt-3 text-xs text-slate-400">Model version: {insight.model_version}</p>

            <div className="mt-7">
              <h3 className="font-semibold">Class probabilities</h3>
              <div className="mt-4 space-y-4">
                {categories.map((category) => {
                  const probability = insight.class_probabilities[category.id] ?? 0;
                  return (
                    <div key={category.id}>
                      <div className="mb-1.5 flex justify-between gap-4 text-sm">
                        <span className="text-slate-700">{category.label}</span>
                        <span className="font-semibold tabular-nums">{(probability * 100).toFixed(1)}%</span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-emerald-600" style={{ width: `${Math.max(0, Math.min(100, probability * 100))}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-7 rounded-xl bg-slate-50 p-4">
              <h3 className="text-sm font-semibold">Important limitations</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-slate-600">
                {insight.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}
              </ul>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
