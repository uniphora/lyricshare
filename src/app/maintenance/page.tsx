import Link from "next/link";

export default async function MaintenancePage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const { reason } = await searchParams;
  const blocked = reason === "blocked";

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-5 text-center">
      <p className="text-4xl" aria-hidden>
        {blocked ? "🚫" : "🛠️"}
      </p>
      <h1 className="mt-4 font-[family-name:var(--font-display)] text-2xl font-semibold">
        {blocked ? "Access denied" : "Under maintenance"}
      </h1>
      <p className="mt-2 text-sm text-[var(--color-muted)]">
        {blocked
          ? "Your IP address has been blocked from this site."
          : "LShare is temporarily unavailable. Please check back soon."}
      </p>
      {!blocked && (
        <Link
          href="/gate"
          className="mt-8 text-sm text-[var(--color-muted)] no-underline hover:text-[var(--color-ink)]"
        >
          Have a site password?
        </Link>
      )}
    </main>
  );
}
