"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

type Shelter = {
  id: string;
  name: string;
  email: string;
  location: string;
  application_status: string;
};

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
  is_demo: boolean;
  animal_id: string | null;
};

type AnimalOption = { id: string; name: string; species: string; adoption_status: string };

type ShelterDonation = {
  id: string;
  campaign_id: string;
  amount: string;
  currency: string;
  donor_name: string | null;
  is_anonymous: boolean;
  payment_status: "success" | "failed";
  payment_reference: string;
  created_at: string;
};

type CampaignDraft = {
  title: string;
  animal_name: string;
  species: string;
  story: string;
  goal_amount: string;
  currency: string;
  status: "active" | "paused" | "completed";
  animal_id: string;
};

const emptyDraft: CampaignDraft = {
  title: "",
  animal_name: "",
  species: "Dog",
  story: "",
  goal_amount: "",
  currency: "MYR",
  status: "paused",
  animal_id: "",
};

async function api<T>(
  path: string,
  token?: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(`/api/shelter/${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(payload?.detail ?? "Something went wrong. Please try again.");
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

function money(amount: number, currency: string) {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

function StatusPill({ status }: { status: string }) {
  const styles: Record<string, string> = {
    active: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    paused: "bg-amber-50 text-amber-700 ring-amber-600/20",
    completed: "bg-slate-100 text-slate-600 ring-slate-500/20",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${styles[status] ?? styles.paused}`}
    >
      <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}

export default function ShelterDashboardPage() {
  const [token, setToken] = useState("");
  const [shelter, setShelter] = useState<Shelter | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [animals, setAnimals] = useState<AnimalOption[]>([]);
  const [donations, setDonations] = useState<ShelterDonation[]>([]);
  const [screen, setScreen] = useState<"loading" | "login" | "register" | "dashboard">("loading");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [shelterName, setShelterName] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [draft, setDraft] = useState<CampaignDraft>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadDashboard = useCallback(async (accessToken: string) => {
    const [profile, ownedCampaigns, shelterDonations, shelterAnimals] = await Promise.all([
      api<Shelter>("me", accessToken),
      api<Campaign[]>("campaigns/mine", accessToken),
      api<ShelterDonation[]>("donations/mine", accessToken),
      api<AnimalOption[]>("animals", accessToken),
    ]);
    setShelter(profile);
    setCampaigns(ownedCampaigns);
    setDonations(shelterDonations);
    setAnimals(shelterAnimals);
    setScreen("dashboard");
  }, []);

  useEffect(() => {
    const savedToken = window.localStorage.getItem("pawfund_shelter_token");
    queueMicrotask(() => {
      if (!savedToken) {
        setScreen("login");
        return;
      }

      setToken(savedToken);
      loadDashboard(savedToken).catch(() => {
        window.localStorage.removeItem("pawfund_shelter_token");
        setToken("");
        setScreen("login");
      });
    });
  }, [loadDashboard]);

  const stats = useMemo(() => {
    const active = campaigns.filter((item) => item.status === "active").length;
    const myrCampaigns = campaigns.filter((item) => item.currency === "MYR");
    const raised = myrCampaigns.reduce((sum, item) => sum + item.raised_amount, 0);
    const goals = myrCampaigns.reduce((sum, item) => sum + item.goal_amount, 0);
    const successfulDonations = donations.filter((item) => item.payment_status === "success");
    const failedDonations = donations.filter((item) => item.payment_status === "failed");
    const donationCount = successfulDonations.length;
    const successfulAmount = successfulDonations
      .filter((item) => item.currency === "MYR")
      .reduce((sum, item) => sum + Number(item.amount), 0);
    return { total: campaigns.length, active, raised, goals, donationCount, successfulAmount, failedCount: failedDonations.length };
  }, [campaigns, donations]);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await api<{ access_token: string }>("login", undefined, {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      window.localStorage.setItem("pawfund_shelter_token", result.access_token);
      setToken(result.access_token);
      await loadDashboard(result.access_token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRegistration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api("register", undefined, {
        method: "POST",
        body: JSON.stringify({
          name: shelterName,
          email,
          password,
          location,
          description: description || null,
        }),
      });
      setNotice("Your application has been submitted. You can sign in after an administrator approves your shelter.");
      setScreen("login");
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to submit application.");
    } finally {
      setBusy(false);
    }
  }

  function startCreate() {
    setEditingId(null);
    setDraft(emptyDraft);
    setShowForm(true);
    setError("");
  }

  function startEdit(campaign: Campaign) {
    setEditingId(campaign.id);
    setDraft({
      title: campaign.title,
      animal_name: campaign.animal_name,
      species: campaign.species,
      story: campaign.story,
      goal_amount: String(campaign.goal_amount),
      currency: campaign.currency,
      status: campaign.status,
      animal_id: campaign.animal_id ?? "",
    });
    setShowForm(true);
    setError("");
  }

  async function saveCampaign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload = {
        title: draft.title,
        animal_name: draft.animal_name,
        species: draft.species,
        story: draft.story,
        goal_amount: Number(draft.goal_amount),
        currency: draft.currency,
        animal_id: draft.animal_id || null,
        ...(editingId ? { status: draft.status } : {}),
      };

      if (editingId) {
        await api<Campaign>(`campaigns/${editingId}`, token, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        setNotice("Campaign updated successfully.");
      } else {
        await api<Campaign>("campaigns", token, {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setNotice("Campaign created. It is paused until you are ready to publish it.");
      }

      await loadDashboard(token);
      setShowForm(false);
      setEditingId(null);
      setDraft(emptyDraft);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save campaign.");
    } finally {
      setBusy(false);
    }
  }

  async function removeCampaign(campaignId: string) {
    if (!window.confirm("Delete this campaign? This action cannot be undone.")) return;
    setError("");
    try {
      await api<void>(`campaigns/${campaignId}`, token, { method: "DELETE" });
      setCampaigns((current) => current.filter((item) => item.id !== campaignId));
      setNotice("Campaign deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete campaign.");
    }
  }

  async function changeStatus(campaign: Campaign, nextStatus: Campaign["status"]) {
    setError("");
    try {
      const updated = await api<Campaign>(`campaigns/${campaign.id}`, token, {
        method: "PUT",
        body: JSON.stringify({
          title: campaign.title,
          animal_name: campaign.animal_name,
          species: campaign.species,
          story: campaign.story,
          goal_amount: campaign.goal_amount,
          currency: campaign.currency,
          status: nextStatus,
          animal_id: campaign.animal_id,
        }),
      });
      setCampaigns((current) =>
        current.map((item) => (item.id === campaign.id ? updated : item)),
      );
      setNotice(`Campaign status changed to ${nextStatus}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update status.");
    }
  }

  function logout() {
    window.localStorage.removeItem("pawfund_shelter_token");
    setToken("");
    setShelter(null);
    setCampaigns([]);
    setDonations([]);
    setScreen("login");
    setNotice("");
    setError("");
  }

  if (screen === "loading") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f6f8f6]">
        <div className="text-sm font-medium text-slate-500">Loading your shelter workspace…</div>
      </main>
    );
  }

  if (screen === "login" || screen === "register") {
    const registering = screen === "register";
    return (
      <main className="grid min-h-screen bg-[#f6f8f6] lg:grid-cols-[1fr_0.9fr]">
        <section className="flex flex-col justify-between bg-[#123c32] px-8 py-10 text-white sm:px-14 lg:px-16">
          <Link href="/" className="text-lg font-bold tracking-tight">pawfund<span className="text-emerald-300">.</span></Link>
          <div className="max-w-xl py-16">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-emerald-300">Shelter partner portal</p>
            <h1 className="mt-5 text-4xl font-semibold leading-tight sm:text-5xl">More care.<br />More hope.<br /><span className="text-emerald-300">Together.</span></h1>
            <p className="mt-6 max-w-md text-base leading-7 text-emerald-50/75">Manage your rescue campaigns, share each animal’s story, and keep your supporters informed.</p>
          </div>
          <p className="text-xs text-emerald-100/50">PawFund AI · AI for Good</p>
        </section>

        <section className="flex items-center justify-center px-6 py-12 sm:px-12">
          <div className="w-full max-w-md">
            <p className="text-sm font-semibold text-emerald-700">WELCOME TO PAWFUND</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">{registering ? "Register your shelter" : "Welcome back"}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">{registering ? "Apply for a verified shelter partner account." : "Sign in to manage your rescue campaigns."}</p>

            {notice && <div role="status" className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}
            {error && <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

            <form onSubmit={registering ? handleRegistration : handleLogin} className="mt-8 space-y-4">
              {registering && (
                <>
                  <Field label="Shelter / organization name" value={shelterName} onChange={setShelterName} required />
                  <Field label="Location" value={location} onChange={setLocation} required placeholder="City, Country" />
                </>
              )}
              <Field label="Email address" type="email" value={email} onChange={setEmail} required />
              <Field label="Password" type="password" value={password} onChange={setPassword} required minLength={registering ? 10 : 1} />
              {registering && (
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium text-slate-700">About your shelter <span className="font-normal text-slate-400">(optional)</span></span>
                  <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} rows={3} className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" />
                </label>
              )}
              <button disabled={busy} className="w-full rounded-xl bg-[#176b50] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#12553f] disabled:cursor-not-allowed disabled:opacity-60">
                {busy ? "Please wait…" : registering ? "Submit application" : "Sign in"}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-500">
              {registering ? "Already approved?" : "New to PawFund?"}{" "}
              <button onClick={() => { setScreen(registering ? "login" : "register"); setError(""); setNotice(""); }} className="font-semibold text-emerald-700 hover:text-emerald-800">
                {registering ? "Sign in" : "Register your shelter"}
              </button>
            </p>
            <Link href="/" className="mt-8 block text-center text-xs text-slate-400 hover:text-slate-600">← Back to PawFund</Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f6f8f6] text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/" className="text-xl font-bold tracking-tight text-[#123c32]">pawfund<span className="text-emerald-500">.</span></Link>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold">{shelter?.name}</p>
              <p className="text-xs text-slate-500">{shelter?.location}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-800">{shelter?.name?.slice(0, 1).toUpperCase()}</div>
            <button onClick={logout} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">Sign out</button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-9 sm:px-8">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">Shelter workspace</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">Good to see you, {shelter?.name?.split(" ")[0]}.</h1>
            <p className="mt-2 text-sm text-slate-500">Here’s what’s happening with your fundraising campaigns.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/shelter/animals" className="inline-flex items-center justify-center rounded-xl border border-emerald-200 bg-white px-5 py-3 text-sm font-semibold text-emerald-800 shadow-sm transition hover:bg-emerald-50">Manage animals</Link>
            <Link href="/shelter/insights" className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-white px-5 py-3 text-sm font-semibold text-emerald-800 shadow-sm transition hover:bg-emerald-50">
              AI adoption insights
            </Link>
            <Link href="/shelter/fundraising-guidance" className="inline-flex items-center justify-center rounded-xl border border-emerald-200 bg-white px-5 py-3 text-sm font-semibold text-emerald-800 shadow-sm transition hover:bg-emerald-50">
              Fundraising guidance
            </Link>
            <button onClick={startCreate} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#176b50] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#12553f]">
              <span className="text-lg leading-none">+</span> Create campaign
            </button>
          </div>
        </div>

        {notice && <div role="status" className="mt-6 flex items-start justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Dismiss notice">×</button></div>}
        {error && <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

        <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total campaigns" value={String(stats.total)} detail="All your campaigns" icon="▤" />
          <StatCard label="Active campaigns" value={String(stats.active)} detail="Currently fundraising" icon="↗" />
          <StatCard label="Total raised (MYR)" value={money(stats.raised, "MYR")} detail="MYR campaigns only" icon="♡" />
          <StatCard label="Fundraising goals (MYR)" value={money(stats.goals, "MYR")} detail="MYR campaigns only" icon="◎" />
          <StatCard label="Successful donations" value={String(stats.donationCount)} detail={`${stats.failedCount} failed payment attempts`} icon="♡" />
          <StatCard label="Donations received" value={money(stats.successfulAmount, "MYR")} detail="Successful MYR donations only" icon="＋" />
        </section>

        <section className="mt-9 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:px-6">
            <div>
              <h2 className="text-lg font-semibold">Your campaigns</h2>
              <p className="mt-1 text-sm text-slate-500">Create, update, and manage your fundraising activity.</p>
            </div>
            <span className="text-xs font-medium text-slate-400">{campaigns.length} campaign{campaigns.length === 1 ? "" : "s"}</span>
          </div>

          {campaigns.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-2xl text-emerald-700">♡</div>
              <h3 className="mt-4 text-base font-semibold">Your first campaign starts here</h3>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">Share an animal’s story and set a fundraising goal to invite the community to help.</p>
              <button onClick={startCreate} className="mt-5 rounded-xl bg-[#176b50] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#12553f]">Create your first campaign</button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {campaigns.map((campaign) => {
                const progress = Math.min(100, Math.round((campaign.raised_amount / campaign.goal_amount) * 100));
                return (
                  <article key={campaign.id} className="px-5 py-5 sm:px-6">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold text-slate-900">{campaign.title}</h3>
                          <StatusPill status={campaign.status} />
                          {campaign.is_demo && <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Demo</span>}
                        </div>
                        <p className="mt-1 text-sm text-slate-500">{campaign.animal_name} · {campaign.species} · {campaign.location}</p>
                        <p className="mt-3 line-clamp-2 max-w-2xl text-sm leading-6 text-slate-500">{campaign.story}</p>
                      </div>
                      <div className="w-full lg:w-64">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-800">{money(campaign.raised_amount, campaign.currency)} raised</span>
                          <span className="text-slate-400">of {money(campaign.goal_amount, campaign.currency)}</span>
                        </div>
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${progress}%` }} /></div>
                        <p className="mt-1.5 text-right text-xs text-slate-400">{progress}% funded</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                        <select aria-label={`Change status for ${campaign.title}`} value={campaign.status} onChange={(event) => changeStatus(campaign, event.target.value as Campaign["status"])} className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 outline-none focus:border-emerald-600">
                          <option value="paused">Paused</option><option value="active">Active</option><option value="completed">Completed</option>
                        </select>
                        <button onClick={() => startEdit(campaign)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">Edit</button>
                        <button onClick={() => removeCampaign(campaign.id)} className="rounded-lg border border-red-100 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50">Delete</button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="mt-9 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-5 sm:px-6">
            <h2 className="text-lg font-semibold">Donation activity</h2>
            <p className="mt-1 text-sm text-slate-500">Payment attempts recorded for campaigns owned by your shelter.</p>
          </div>
          {donations.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-slate-500">No donations have been recorded yet. Publish an active campaign to start receiving support.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr><th className="px-5 py-3 font-semibold">Donor</th><th className="px-5 py-3 font-semibold">Campaign</th><th className="px-5 py-3 font-semibold">Amount</th><th className="px-5 py-3 font-semibold">Payment</th><th className="px-5 py-3 font-semibold">Date</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {donations.map((donation) => {
                    const campaign = campaigns.find((item) => item.id === donation.campaign_id);
                    return (
                      <tr key={donation.id}>
                        <td className="px-5 py-4 font-medium">{donation.is_anonymous ? "Anonymous" : donation.donor_name || "Guest"}</td>
                        <td className="px-5 py-4 text-slate-600">{campaign?.title ?? "Campaign"}</td>
                        <td className="px-5 py-4 font-semibold">{money(Number(donation.amount), donation.currency)}</td>
                        <td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${donation.payment_status === "success" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>{donation.payment_status}</span></td>
                        <td className="px-5 py-4 text-slate-500">{new Date(donation.created_at).toLocaleString()}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <p className="mt-5 text-xs leading-5 text-slate-400">Payment records are simulated for this competition demo. Only successful payments contribute to campaign fundraising totals.</p>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="campaign-form-title" className="my-8 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">Campaign details</p><h2 id="campaign-form-title" className="mt-1 text-2xl font-semibold">{editingId ? "Edit campaign" : "Create a campaign"}</h2><p className="mt-1 text-sm text-slate-500">Tell supporters who you’re helping and what the funds will support.</p></div>
              <button onClick={() => setShowForm(false)} aria-label="Close form" className="rounded-lg px-2 py-1 text-xl text-slate-400 hover:bg-slate-100">×</button>
            </div>
            <form onSubmit={saveCampaign} className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><Field label="Campaign title" value={draft.title} onChange={(value) => setDraft({ ...draft, title: value })} required minLength={5} maxLength={200} placeholder="Help rescued kittens recover" /></div>
              <Field label="Animal name / group" value={draft.animal_name} onChange={(value) => setDraft({ ...draft, animal_name: value })} required maxLength={120} placeholder="Milo or rescued puppies" />
              <label className="block"><span className="mb-1.5 block text-sm font-medium text-slate-700">Species</span><select value={draft.species} onChange={(event) => setDraft({ ...draft, species: event.target.value })} className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none focus:border-emerald-600"><option>Dog</option><option>Cat</option><option>Rabbit</option><option>Bird</option><option>Other</option></select></label>
              <label className="block sm:col-span-2"><span className="mb-1.5 block text-sm font-medium text-slate-700">Link animal profile (optional)</span><select value={draft.animal_id} onChange={(event) => { const selected = animals.find((animal) => animal.id === event.target.value); setDraft({ ...draft, animal_id: event.target.value, ...(selected ? { animal_name: selected.name, species: selected.species } : {}) }); }} className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none focus:border-emerald-600"><option value="">No linked profile</option>{animals.map((animal) => <option key={animal.id} value={animal.id}>{animal.name} · {animal.species} · {animal.adoption_status}</option>)}</select><span className="mt-1 block text-xs text-slate-500">Selecting a profile fills the animal name and species. The campaign remains linked to that shelter-owned record.</span></label>
              <div className="sm:col-span-2"><label className="block"><span className="mb-1.5 block text-sm font-medium text-slate-700">Campaign story</span><textarea required minLength={30} maxLength={5000} rows={5} value={draft.story} onChange={(event) => setDraft({ ...draft, story: event.target.value })} placeholder="Explain the animal’s situation and how donations will help…" className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm leading-6 outline-none focus:border-emerald-600" /><span className="mt-1 block text-right text-xs text-slate-400">{draft.story.length}/5000</span></label></div>
              <Field label="Fundraising goal" type="number" value={draft.goal_amount} onChange={(value) => setDraft({ ...draft, goal_amount: value })} required min="0.01" step="0.01" placeholder="1500" />
              <label className="block"><span className="mb-1.5 block text-sm font-medium text-slate-700">Currency</span><select value={draft.currency} onChange={(event) => setDraft({ ...draft, currency: event.target.value })} className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none focus:border-emerald-600"><option value="MYR">MYR · Malaysian Ringgit</option><option value="USD">USD · US Dollar</option><option value="PKR">PKR · Pakistani Rupee</option></select></label>
              {editingId && <label className="block sm:col-span-2"><span className="mb-1.5 block text-sm font-medium text-slate-700">Campaign status</span><select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as CampaignDraft["status"] })} className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none focus:border-emerald-600"><option value="paused">Paused</option><option value="active">Active</option><option value="completed">Completed</option></select></label>}
              <div className="mt-2 flex justify-end gap-3 border-t border-slate-100 pt-5 sm:col-span-2"><button type="button" onClick={() => setShowForm(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">Cancel</button><button disabled={busy} className="rounded-xl bg-[#176b50] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#12553f] disabled:opacity-60">{busy ? "Saving…" : editingId ? "Save changes" : "Create campaign"}</button></div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required = false,
  placeholder,
  minLength,
  maxLength,
  min,
  step,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
  placeholder?: string;
  minLength?: number;
  maxLength?: number;
  min?: string;
  step?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        placeholder={placeholder}
        minLength={minLength}
        maxLength={maxLength}
        min={min}
        step={step}
        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
      />
    </label>
  );
}

function StatCard({ label, value, detail, icon }: { label: string; value: string; detail: string; icon: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between"><p className="text-sm font-medium text-slate-500">{label}</p><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-lg text-emerald-700">{icon}</span></div>
      <p className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-slate-400">{detail}</p>
    </div>
  );
}
