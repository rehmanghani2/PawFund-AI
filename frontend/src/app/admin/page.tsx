"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";

type ShelterApplication = {
  id: string;
  name: string;
  email: string;
  location: string;
  description: string | null;
  application_status: "pending" | "approved" | "rejected";
  created_at: string;
};

async function readError(response: Response): Promise<string> {
  const payload = await response.json().catch(() => null);
  return typeof payload?.detail === "string"
    ? payload.detail
    : "The request could not be completed.";
}

export default function AdminShelterReviewPage() {
  const [adminKey, setAdminKey] = useState("");
  const [applications, setApplications] = useState<ShelterApplication[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [unlocked, setUnlocked] = useState(false);

  async function loadApplications(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setLoading(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/admin/shelters", {
        headers: { "X-Admin-API-Key": adminKey },
        cache: "no-store",
      });
      if (!response.ok) throw new Error(await readError(response));
      const data = (await response.json()) as ShelterApplication[];
      setApplications(data);
      setUnlocked(true);
    } catch (reason) {
      setUnlocked(false);
      setApplications([]);
      setError(reason instanceof Error ? reason.message : "Unable to load applications.");
    } finally {
      setLoading(false);
    }
  }

  async function reviewApplication(
    shelterId: string,
    applicationStatus: "approved" | "rejected",
  ) {
    setActiveId(shelterId);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `/api/admin/shelters/${encodeURIComponent(shelterId)}/review`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "X-Admin-API-Key": adminKey,
          },
          body: JSON.stringify({ application_status: applicationStatus }),
        },
      );
      if (!response.ok) throw new Error(await readError(response));

      const reviewed = (await response.json()) as ShelterApplication;
      setApplications((current) =>
        current.filter((application) => application.id !== reviewed.id),
      );
      setNotice(
        `${reviewed.name}'s application was ${applicationStatus}.`,
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Review action failed.");
    } finally {
      setActiveId(null);
    }
  }

  function lockPortal() {
    setAdminKey("");
    setApplications([]);
    setUnlocked(false);
    setError("");
    setNotice("");
  }

  return (
    <main className="min-h-screen bg-zinc-50 px-5 py-10 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/"
          className="text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
        >
          ← PawFund AI
        </Link>

        <header className="mt-8">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-700 dark:text-emerald-400">
            Platform administration
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            Shelter applications
          </h1>
          <p className="mt-3 max-w-2xl text-zinc-600 dark:text-zinc-400">
            Review shelter partner applications before they can sign in and
            manage fundraising campaigns.
          </p>
        </header>

        <section className="mt-8 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">Admin access</h2>
              <p className="mt-1 text-sm text-zinc-500">
                Enter the ADMIN_API_KEY configured on the backend.
              </p>
            </div>
            {unlocked && (
              <button
                type="button"
                onClick={lockPortal}
                className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
              >
                Lock portal
              </button>
            )}
          </div>

          {!unlocked && (
            <form onSubmit={loadApplications} className="mt-5 flex flex-col gap-3 sm:flex-row">
              <label className="sr-only" htmlFor="admin-key">Admin API key</label>
              <input
                id="admin-key"
                type="password"
                autoComplete="off"
                required
                value={adminKey}
                onChange={(event) => setAdminKey(event.target.value)}
                placeholder="Enter admin API key"
                className="min-w-0 flex-1 rounded-xl border border-zinc-300 bg-white px-4 py-3 text-sm outline-none focus:border-emerald-600 dark:border-zinc-700 dark:bg-zinc-950"
              />
              <button
                type="submit"
                disabled={loading || !adminKey.trim()}
                className="rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? "Loading…" : "Open review queue"}
              </button>
            </form>
          )}
          <p className="mt-3 text-xs leading-5 text-zinc-500">
            The key is held in page memory and sent only to this app's server
            route. It is not saved in local storage.
          </p>
        </section>

        {error && (
          <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            {notice}
          </p>
        )}

        {unlocked && (
          <section className="mt-8">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold">Pending applications</h2>
                <p className="mt-1 text-sm text-zinc-500">
                  {applications.length} awaiting review
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadApplications()}
                disabled={loading || activeId !== null}
                className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-white disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
              >
                Refresh
              </button>
            </div>

            {applications.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center dark:border-zinc-700 dark:bg-zinc-900">
                <h3 className="font-semibold">No pending applications</h3>
                <p className="mt-2 text-sm text-zinc-500">
                  New shelter registrations will appear here.
                </p>
              </div>
            ) : (
              <div className="mt-5 grid gap-4">
                {applications.map((application) => (
                  <article
                    key={application.id}
                    className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-6"
                  >
                    <div className="flex flex-col justify-between gap-4 sm:flex-row">
                      <div className="min-w-0">
                        <h3 className="text-lg font-bold">{application.name}</h3>
                        <p className="mt-1 break-all text-sm text-zinc-600 dark:text-zinc-400">
                          {application.email}
                        </p>
                        <p className="mt-1 text-sm text-zinc-500">{application.location}</p>
                        {application.description && (
                          <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                            {application.description}
                          </p>
                        )}
                        <p className="mt-4 text-xs text-zinc-500">
                          Submitted {new Date(application.created_at).toLocaleString()}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-start gap-2">
                        <button
                          type="button"
                          disabled={activeId !== null}
                          onClick={() => void reviewApplication(application.id, "approved")}
                          className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                        >
                          {activeId === application.id ? "Saving…" : "Approve"}
                        </button>
                        <button
                          type="button"
                          disabled={activeId !== null}
                          onClick={() => void reviewApplication(application.id, "rejected")}
                          className="rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
