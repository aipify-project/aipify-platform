"use client";

import { useCallback, useEffect, useState } from "react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import {
  formatLedgerMoneyMinor,
  ledgerNumericText,
} from "@/lib/sales-partner-commercial-product/ledger-numeric-display";

type EventRow = {
  id: string;
  currency: string | null;
  commissionMinor: number | null;
  netEligibleMinor: number | null;
  status: string | null;
  occurredAt: string | null;
};

type SettlementRow = {
  id: string;
  currency: string | null;
  amountMinor: number | null;
  status: string | null;
  createdAt: string | null;
};

type Props = {
  locale: string;
  labels: {
    title: string;
    emptyTitle: string;
    emptyBody: string;
    unavailable: string;
    retry: string;
    unverified: string;
    settlementsTitle: string;
  };
};

export function SalesPartnerSellerCommissionLedgerPanel({ locale, labels }: Props) {
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [events, setEvents] = useState<EventRow[]>([]);
  const [settlements, setSettlements] = useState<SettlementRow[]>([]);

  const load = useCallback(async () => {
    setPhase("loading");
    try {
      const res = await fetch("/api/app/sales-partner/ledger?surface=commissions", {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!res.ok) {
        setPhase("error");
        return;
      }
      const payload = (await res.json().catch(() => null)) as {
        sellerOverview?: { events?: EventRow[]; settlements?: SettlementRow[] };
      } | null;
      setEvents(Array.isArray(payload?.sellerOverview?.events) ? payload.sellerOverview.events : []);
      setSettlements(
        Array.isArray(payload?.sellerOverview?.settlements)
          ? payload.sellerOverview.settlements
          : [],
      );
      setPhase("ready");
    } catch {
      setPhase("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (phase === "loading") {
    return <AipifyLoader centered />;
  }

  if (phase === "error") {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
        <p>{labels.unavailable}</p>
        <button
          type="button"
          className="mt-3 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-sm"
          onClick={() => void load()}
        >
          {labels.retry}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-gray-900">{labels.title}</h1>
      {events.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white px-4 py-5">
          <p className="font-medium text-gray-900">{labels.emptyTitle}</p>
          <p className="mt-2 text-sm text-gray-600">{labels.emptyBody}</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {events.map((row) => (
            <li key={row.id} className="rounded-xl border border-gray-200 bg-white px-4 py-3">
              <p className="text-sm text-gray-900">
                {ledgerNumericText(
                  formatLedgerMoneyMinor(row.commissionMinor, row.currency, locale),
                  labels.unverified,
                )}
              </p>
            </li>
          ))}
        </ul>
      )}
      <section>
        <h2 className="text-lg font-medium text-gray-900">{labels.settlementsTitle}</h2>
        {settlements.length === 0 ? (
          <p className="mt-2 text-sm text-gray-600">{labels.emptyBody}</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {settlements.map((row) => (
              <li key={row.id} className="rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm">
                {ledgerNumericText(
                  formatLedgerMoneyMinor(row.amountMinor, row.currency, locale),
                  labels.unverified,
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
