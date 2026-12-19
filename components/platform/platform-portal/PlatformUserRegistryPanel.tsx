"use client";

import { useEffect, useState } from "react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { formatPlatformDateTimeFull } from "@/lib/platform-presentation-quality";

export type PlatformUserRegistryLabels = {
  title: string;
  subtitle: string;
  searchPlaceholder: string;
  search: string;
  loading: string;
  error: string;
  retry: string;
  empty: string;
  total: string;
  unavailable: string;
  truncated: string;
  email: string;
  name: string;
  created: string;
  lastSignIn: string;
  confirmed: string;
  unconfirmed: string;
  memberships: string;
  noMembership: string;
  seller: string;
  previous: string;
  next: string;
};

type RegistryUser = {
  authUserId: string;
  email: string | null;
  fullName: string | null;
  createdAt: string | null;
  lastSignInAt: string | null;
  emailConfirmed: boolean;
  memberships: Array<{ companyId: string; companyName: string | null; role: string | null }>;
  sellerProfile: boolean;
};

type LoadState =
  | { kind: "loading" }
  | { kind: "error" }
  | {
      kind: "ready";
      users: RegistryUser[];
      page: number;
      pageCount: number;
      total: number | null;
      truncated: boolean;
      generatedAt: string;
    };

export function PlatformUserRegistryPanel({
  labels,
  locale,
}: {
  labels: PlatformUserRegistryLabels;
  locale: string;
}) {
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [page, setPage] = useState(1);
  const [state, setState] = useState<LoadState>({ kind: "loading" });

  async function load(nextPage: number, nextQuery: string) {
    setState({ kind: "loading" });
    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        q: nextQuery,
      });
      const response = await fetch(`/api/platform-portal/users?${params.toString()}`, {
        cache: "no-store",
      });
      if (!response.ok) {
        setState({ kind: "error" });
        return;
      }
      const body = (await response.json()) as {
        users?: RegistryUser[];
        page?: number;
        pageCount?: number;
        total?: number | null;
        truncated?: boolean;
        generatedAt?: string;
      };
      setState({
        kind: "ready",
        users: Array.isArray(body.users) ? body.users : [],
        page: typeof body.page === "number" ? body.page : 1,
        pageCount: typeof body.pageCount === "number" ? body.pageCount : 1,
        total: typeof body.total === "number" ? body.total : null,
        truncated: body.truncated === true,
        generatedAt: typeof body.generatedAt === "string" ? body.generatedAt : "",
      });
    } catch {
      setState({ kind: "error" });
    }
  }

  useEffect(() => {
    void load(page, submitted);
  }, [page, submitted]);

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-[color:var(--aipify-text)]">{labels.title}</h2>
        <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">{labels.subtitle}</p>
      </div>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setSubmitted(query);
        }}
      >
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={labels.searchPlaceholder}
          className="min-h-10 min-w-[16rem] flex-1 rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm"
        />
        <button
          type="submit"
          className="inline-flex min-h-10 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-medium text-white"
        >
          {labels.search}
        </button>
      </form>

      {state.kind === "loading" ? (
        <div className="flex min-h-[160px] items-center justify-center">
          <AipifyLoader centered />
          <span className="sr-only">{labels.loading}</span>
        </div>
      ) : null}

      {state.kind === "error" ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
          <p className="text-sm text-rose-900">{labels.error}</p>
          <button
            type="button"
            onClick={() => void load(page, submitted)}
            className="mt-3 rounded-lg bg-[#7C3AED] px-4 py-2 text-sm font-medium text-white"
          >
            {labels.retry}
          </button>
        </div>
      ) : null}

      {state.kind === "ready" ? (
        <div className="space-y-3">
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.total}: {state.total == null ? labels.unavailable : state.total}
            {state.truncated ? ` · ${labels.truncated}` : ""}
          </p>
          {state.users.length === 0 ? (
            <p className="rounded-2xl border border-[color:var(--aipify-border)] bg-white p-4 text-sm">
              {labels.empty}
            </p>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-[color:var(--aipify-border)] bg-white">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-[color:var(--aipify-border)] text-[color:var(--aipify-text-secondary)]">
                  <tr>
                    <th className="px-3 py-2 font-medium">{labels.name}</th>
                    <th className="px-3 py-2 font-medium">{labels.email}</th>
                    <th className="px-3 py-2 font-medium">{labels.confirmed}</th>
                    <th className="px-3 py-2 font-medium">{labels.memberships}</th>
                    <th className="px-3 py-2 font-medium">{labels.created}</th>
                    <th className="px-3 py-2 font-medium">{labels.lastSignIn}</th>
                  </tr>
                </thead>
                <tbody>
                  {state.users.map((user) => (
                    <tr key={user.authUserId} className="border-b border-[color:var(--aipify-border)] last:border-0">
                      <td className="px-3 py-2">{user.fullName ?? labels.unavailable}</td>
                      <td className="px-3 py-2">{user.email ?? labels.unavailable}</td>
                      <td className="px-3 py-2">
                        <AipifyStatusBadge
                          kind={user.emailConfirmed ? "verified" : "needs_attention"}
                          label={user.emailConfirmed ? labels.confirmed : labels.unconfirmed}
                        />
                        {user.sellerProfile ? (
                          <span className="ml-2 text-xs text-[color:var(--aipify-text-secondary)]">
                            {labels.seller}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2">
                        {user.memberships.length === 0
                          ? labels.noMembership
                          : user.memberships
                              .map((item) => item.companyName ?? labels.unavailable)
                              .join(", ")}
                      </td>
                      <td className="px-3 py-2">
                        {user.createdAt
                          ? formatPlatformDateTimeFull(user.createdAt, {
                              locale,
                              emptyFallback: labels.unavailable,
                              invalidFallback: labels.unavailable,
                            })
                          : labels.unavailable}
                      </td>
                      <td className="px-3 py-2">
                        {user.lastSignInAt
                          ? formatPlatformDateTimeFull(user.lastSignInAt, {
                              locale,
                              emptyFallback: labels.unavailable,
                              invalidFallback: labels.unavailable,
                            })
                          : labels.unavailable}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              disabled={state.page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm disabled:opacity-50"
            >
              {labels.previous}
            </button>
            <button
              type="button"
              disabled={state.page >= state.pageCount}
              onClick={() => setPage((current) => current + 1)}
              className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm disabled:opacity-50"
            >
              {labels.next}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
