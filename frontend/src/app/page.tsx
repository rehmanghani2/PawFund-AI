import Link from "next/link";

// export const dynamic = "force-dynamic";

type BackendHealth = {
  status: string;
  service: string;
};

async function getBackendHealth(): Promise<BackendHealth | null> {
  const baseUrl = process.env.API_BASE_URL;

  if (!baseUrl) {
    return null;
  }

  try {
    const response = await fetch(`${baseUrl}/api/v1/health`, {
      cache: "no-store",
    });

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as BackendHealth;
  } catch {
    return null;
  }
}

export default async function Home() {
  const backend = await getBackendHealth();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-6 py-16 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50">
      <div className="w-full max-w-2xl">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-700 dark:text-emerald-400">
          AI for Good
        </p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">
          PawFund AI
        </h1>
        <p className="mt-4 max-w-xl text-lg text-zinc-600 dark:text-zinc-400">
          An AI-powered fundraising platform supporting animal rescue and
          shelter campaigns.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/campaigns"
            className="inline-flex items-center rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800"
          >
            Browse campaigns <span className="ml-2">→</span>
          </Link>
          <Link
            href="/shelter"
            className="inline-flex items-center rounded-xl border border-zinc-300 px-5 py-3 text-sm font-semibold transition hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
          >
            Shelter partner portal <span className="ml-2">→</span>
          </Link>
        </div>

        <section
          aria-labelledby="backend-status"
          className="mt-10 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="flex items-center justify-between gap-4">
            <h2 id="backend-status" className="text-lg font-semibold">
              Backend connection
            </h2>
            <span
              className={`rounded-full px-3 py-1 text-sm font-medium ${
                backend
                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                  : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
              }`}
            >
              {backend ? "Connected" : "Unavailable"}
            </span>
          </div>

          {backend ? (
            <dl className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-zinc-500 dark:text-zinc-400">
                  Status
                </dt>
                <dd className="mt-1 font-medium">{backend.status}</dd>
              </div>
              <div>
                <dt className="text-sm text-zinc-500 dark:text-zinc-400">
                  Service
                </dt>
                <dd className="mt-1 font-medium">{backend.service}</dd>
              </div>
            </dl>
          ) : (
            <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400">
              The backend health endpoint could not be reached. Start the
              FastAPI server and check API_BASE_URL in your frontend
              environment.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
