"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";

type Animal = {
  id: string;
  shelter_id: string;
  name: string;
  species: string;
  description: string;
  photo_url: string | null;
  adoption_status: "available" | "pending" | "adopted" | "unavailable";
  type: number; age: number; breed1: number; breed2: number; gender: number;
  color1: number; color2: number; color3: number; maturity_size: number;
  fur_length: number; vaccinated: number; dewormed: number; sterilized: number;
  health: number; quantity: number; fee: number; state: number;
  video_amt: number; photo_amt: number;
};

type Draft = Omit<Animal, "id" | "shelter_id">;

const blank: Draft = {
  name: "", species: "Dog", description: "", photo_url: "", adoption_status: "available",
  type: 1, age: 12, breed1: 0, breed2: 0, gender: 1, color1: 0, color2: 0,
  color3: 0, maturity_size: 0, fur_length: 0, vaccinated: 3, dewormed: 3,
  sterilized: 3, health: 1, quantity: 1, fee: 0, state: 0, video_amt: 0, photo_amt: 0,
};

const numericFields: { key: keyof Draft; label: string; min: number; max: number; help: string }[] = [
  { key: "type", label: "Type code", min: 1, max: 2, help: "1 dog · 2 cat" },
  { key: "age", label: "Age (months)", min: 0, max: 300, help: "Age in months" },
  { key: "breed1", label: "Primary breed code", min: 0, max: 5000, help: "0 if unknown" },
  { key: "breed2", label: "Secondary breed code", min: 0, max: 5000, help: "0 if none/unknown" },
  { key: "gender", label: "Gender code", min: 1, max: 3, help: "1 male · 2 female · 3 mixed" },
  { key: "color1", label: "Primary color code", min: 0, max: 7, help: "PetFinder color code" },
  { key: "color2", label: "Secondary color code", min: 0, max: 7, help: "0 if not applicable" },
  { key: "color3", label: "Third color code", min: 0, max: 7, help: "0 if not applicable" },
  { key: "maturity_size", label: "Maturity size", min: 0, max: 5, help: "0 unspecified · 1 small · 2 medium · 3 large · 4 XL" },
  { key: "fur_length", label: "Fur length", min: 0, max: 4, help: "0 unspecified · 1 short · 2 medium · 3 long" },
  { key: "vaccinated", label: "Vaccination", min: 0, max: 3, help: "1 yes · 2 no · 3 unsure" },
  { key: "dewormed", label: "Dewormed", min: 0, max: 3, help: "1 yes · 2 no · 3 unsure" },
  { key: "sterilized", label: "Sterilized", min: 0, max: 3, help: "1 yes · 2 no · 3 unsure" },
  { key: "health", label: "Health code", min: 0, max: 4, help: "1 healthy · 2 minor injury · 3 serious injury" },
  { key: "quantity", label: "Animals in listing", min: 1, max: 100, help: "Usually 1" },
  { key: "fee", label: "Adoption fee", min: 0, max: 100000, help: "Source dataset value" },
  { key: "state", label: "State code", min: 0, max: 100000, help: "PetFinder source code" },
  { key: "video_amt", label: "Video count", min: 0, max: 100, help: "Videos on listing" },
  { key: "photo_amt", label: "Photo count", min: 0, max: 1000, help: "Photos on listing" },
];

type Insight = {
  predicted_category: string;
  predicted_adoption_speed: number;
  class_probabilities: Record<string, number>;
  model_version: string;
  interpretation: string;
  limitations: string[];
};

export default function ShelterAnimalsPage() {
  const [token, setToken] = useState("");
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [draft, setDraft] = useState<Draft>(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [insights, setInsights] = useState<Record<string, Insight>>({});
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const api = useCallback(async <T,>(path: string, options: RequestInit = {}): Promise<T> => {
    const headers = new Headers(options.headers);
    headers.set("Content-Type", "application/json");
    headers.set("Authorization", `Bearer ${token}`);
    const response = await fetch(`/api/shelter/animals${path}`, { ...options, headers, cache: "no-store" });
    const body = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) throw new Error(body?.detail ?? "Request failed.");
    return body as T;
  }, [token]);

  const refresh = useCallback(async () => {
    const rows = await api<Animal[]>("");
    setAnimals(rows);
  }, [api]);

  useEffect(() => {
    const saved = window.localStorage.getItem("pawfund_shelter_token") ?? "";
    setToken(saved);
  }, []);

  useEffect(() => {
    if (!token) { setLoading(false); return; }
    refresh().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Unable to load profiles."))
      .finally(() => setLoading(false));
  }, [token, refresh]);

  function startCreate() {
    setEditing(null); setDraft(blank); setShowForm(true); setError(""); setNotice("");
  }

  function startEdit(animal: Animal) {
    const { id, shelter_id, ...values } = animal;
    setEditing(id); setDraft(values); setShowForm(true); setError(""); setNotice("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      await api<Animal>(editing ? `/${editing}` : "", {
        method: editing ? "PUT" : "POST",
        body: JSON.stringify({ ...draft, photo_url: draft.photo_url || null }),
      });
      await refresh(); setShowForm(false); setEditing(null); setDraft(blank);
      setNotice(editing ? "Animal profile updated." : "Animal profile created.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save profile.");
    } finally { setBusy(false); }
  }

  async function remove(animal: Animal) {
    if (!window.confirm(`Delete the profile for ${animal.name}?`)) return;
    try {
      await api<void>(`/${animal.id}`, { method: "DELETE" });
      setAnimals((current) => current.filter((item) => item.id !== animal.id));
      setInsights((current) => { const next = { ...current }; delete next[animal.id]; return next; });
      setNotice("Animal profile deleted.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to delete profile."); }
  }

  async function predict(animal: Animal) {
    setError("");
    try {
      const response = await fetch(`/api/shelter/animals/${animal.id}/adoption-speed`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.detail ?? "Unable to generate insight.");
      setInsights((current) => ({ ...current, [animal.id]: body as Insight }));
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to generate insight."); }
  }

  if (!token) return <main className="min-h-screen bg-[#f6f8f6] p-10 text-slate-700"><Link href="/shelter" className="text-emerald-700">← Shelter portal</Link><h1 className="mt-8 text-2xl font-semibold">Shelter sign-in required</h1><p className="mt-2 text-sm text-slate-500">Sign in with an approved shelter account to manage animal profiles.</p></main>;

  return (
    <main className="min-h-screen bg-[#f6f8f6] px-5 py-10 text-slate-900 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <Link href="/shelter" className="text-sm font-semibold text-emerald-700 hover:underline">← Shelter dashboard</Link>
        <header className="mt-8 flex flex-wrap items-end justify-between gap-4">
          <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">Shelter workspace</p><h1 className="mt-2 text-3xl font-semibold">Animal profiles</h1><p className="mt-2 text-sm text-slate-500">Maintain animal listing details and generate historical AdoptionSpeed insights from saved records.</p></div>
          <button onClick={startCreate} className="rounded-xl bg-[#176b50] px-5 py-3 text-sm font-semibold text-white">+ Add animal</button>
        </header>
        {notice && <p role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
        {error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {loading ? <p className="mt-10 text-sm text-slate-500">Loading animal profiles…</p> : animals.length === 0 ? <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center"><h2 className="font-semibold">No animal profiles yet</h2><p className="mt-2 text-sm text-slate-500">Create a profile to keep animal details and model inputs together.</p><button onClick={startCreate} className="mt-5 rounded-xl bg-[#176b50] px-5 py-3 text-sm font-semibold text-white">Create first profile</button></div> : (
          <div className="mt-8 grid gap-5 lg:grid-cols-2">
            {animals.map((animal) => {
              const insight = insights[animal.id];
              return <article key={animal.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex gap-4 p-5">
                  {animal.photo_url ? <img src={animal.photo_url} alt={animal.name} className="h-24 w-24 rounded-xl object-cover" /> : <div className="flex h-24 w-24 items-center justify-center rounded-xl bg-emerald-50 text-3xl">{animal.species.toLowerCase() === "cat" ? "🐈" : "🐾"}</div>}
                  <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold">{animal.name}</h2><span className="rounded-full bg-slate-100 px-2 py-1 text-xs capitalize text-slate-600">{animal.adoption_status}</span></div><p className="mt-1 text-sm text-slate-500">{animal.species} · {animal.age} months</p><p className="mt-2 line-clamp-2 text-sm text-slate-600">{animal.description || "No description added."}</p></div>
                </div>
                <div className="flex flex-wrap gap-2 border-t border-slate-100 px-5 py-3"><button onClick={() => startEdit(animal)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">Edit profile</button><button onClick={() => predict(animal)} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white">Generate AI insight</button><button onClick={() => remove(animal)} className="rounded-lg border border-red-100 px-3 py-2 text-xs font-semibold text-red-600">Delete</button></div>
                {insight && <div className="border-t border-emerald-100 bg-emerald-50/60 p-5"><p className="text-xs font-bold uppercase tracking-wide text-emerald-800">Historical AdoptionSpeed estimate</p><h3 className="mt-1 text-lg font-semibold text-slate-900">{insight.predicted_category}</h3><p className="mt-1 text-xs text-slate-500">Model {insight.model_version}</p><p className="mt-2 text-sm text-slate-600">{insight.interpretation}</p><div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">{["0","1","2","3","4"].map((key) => <div key={key} className="rounded-lg bg-white p-2 text-center"><p className="text-xs text-slate-500">Class {key}</p><p className="mt-1 text-sm font-semibold">{((insight.class_probabilities[key] ?? 0) * 100).toFixed(1)}%</p></div>)}</div><ul className="mt-3 list-disc space-y-1 pl-5 text-xs leading-5 text-slate-600">{insight.limitations.map((item) => <li key={item}>{item}</li>)}</ul></div>}
              </article>;
            })}
          </div>
        )}
      </div>
      {showForm && <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/40 p-4"><div role="dialog" aria-modal="true" className="mx-auto my-6 max-w-4xl rounded-2xl bg-white p-6 shadow-2xl sm:p-8">
        <div className="flex items-center justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-widest text-emerald-700">Animal details</p><h2 className="mt-1 text-2xl font-semibold">{editing ? "Edit profile" : "Create animal profile"}</h2></div><button onClick={() => setShowForm(false)} aria-label="Close" className="text-2xl text-slate-400">×</button></div>
        <form onSubmit={save} className="mt-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">Name<input required maxLength={120} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-3" /></label>
            <label className="text-sm font-medium">Species<select value={draft.species} onChange={(e) => setDraft({ ...draft, species: e.target.value, type: e.target.value === "Cat" ? 2 : 1 })} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-3"><option>Dog</option><option>Cat</option><option>Rabbit</option><option>Bird</option><option>Other</option></select></label>
            <label className="text-sm font-medium">Adoption status<select value={draft.adoption_status} onChange={(e) => setDraft({ ...draft, adoption_status: e.target.value as Draft["adoption_status"] })} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-3"><option value="available">Available</option><option value="pending">Pending</option><option value="adopted">Adopted</option><option value="unavailable">Unavailable</option></select></label>
            <label className="text-sm font-medium">Photo URL (optional)<input type="url" value={draft.photo_url ?? ""} onChange={(e) => setDraft({ ...draft, photo_url: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-3" placeholder="https://…" /></label>
            <label className="text-sm font-medium sm:col-span-2">Description<textarea rows={3} maxLength={5000} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-3" /></label>
          </div>
          <div className="mt-6 border-t border-slate-100 pt-5"><h3 className="font-semibold">AI listing attributes</h3><p className="mt-1 text-xs leading-5 text-slate-500">Enter numeric codes from the PetFinder dataset. Defaults are placeholders; verify the actual values before generating an estimate.</p><div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{numericFields.map((field) => <label key={field.key} className="text-sm font-medium">{field.label}<input type="number" required min={field.min} max={field.max} step={field.key === "photo_amt" ? 0.1 : 1} value={Number(draft[field.key])} onChange={(e) => setDraft({ ...draft, [field.key]: Number(e.target.value) })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5" /><span className="mt-1 block text-xs font-normal text-slate-500">{field.help}</span></label>)}</div></div>
          <div className="mt-6 flex justify-end gap-3 border-t border-slate-100 pt-5"><button type="button" onClick={() => setShowForm(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600">Cancel</button><button disabled={busy} className="rounded-xl bg-[#176b50] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{busy ? "Saving…" : editing ? "Save changes" : "Create profile"}</button></div>
        </form>
      </div></div>}
    </main>
  );
}
