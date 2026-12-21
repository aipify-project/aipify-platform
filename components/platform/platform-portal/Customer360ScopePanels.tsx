"use client";

import Link from "next/link";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import {
  customer360PersonalSellerStatusKey,
  mapScopeStatusLabel,
  type CustomerMembershipSummary,
  type CustomerPersonalSellerScope,
  type CustomerSalesPartnerScope,
  type CustomerSalesScope,
  type CustomerSupportScope,
} from "@/lib/platform-portal/customer-360-scope";

export type Customer360ScopeLabels = {
  membersTitle: string;
  membersDefinition: string;
  registeredMembers: string;
  activeMembers: string;
  memberName: string;
  memberRole: string;
  memberStatus: string;
  memberJoined: string;
  memberLastLogin: string;
  memberNeverLoggedIn: string;
  membersUnavailable: string;
  membersEmpty: string;
  personalSellerTitle: string;
  personalSellerIntro: string;
  personalSellerNone: string;
  personalSellerUnavailable: string;
  personalSellerReference: string;
  personalSellerStatus: string;
  personalSellerCertification: string;
  personalSellerOpen: string;
  personalSellerStatuses: Record<string, string>;
  personalSellerCertifications: Record<string, string>;
  salesMerchantTitle: string;
  salesMerchantIntro: string;
  salesPlan: string;
  salesCapacity: string;
  salesProgramStatus: string;
  salesActiveSellers: string;
  salesNotLicensed: string;
  salesUnavailable: string;
  salesSetupIncomplete: string;
  salesAcquisitionTitle: string;
  salesAcquisitionIntro: string;
  salesAcquisitionEmpty: string;
  salesQualifiedEmpty: string;
  salesMerchantSalesEmpty: string;
  salesUnavailableLedger: string;
  salesKindRegistration: string;
  salesKindQualified: string;
  salesKindMerchantSale: string;
  salesKindSettlement: string;
  salesSeller: string;
  salesStatus: string;
  salesAmount: string;
  salesWhen: string;
  supportTitle: string;
  supportUnavailable: string;
  supportEmpty: string;
  supportOpen: string;
  supportOpenCase: string;
  notAvailable: string;
  memberRoles: Record<string, string>;
  memberStatuses: Record<string, string>;
  supportStatuses: Record<string, string>;
  salesStatuses: Record<string, string>;
};

function countText(value: number | null, fallback: string): string {
  return value == null ? fallback : String(value);
}

export function Customer360MembersPanel({
  summary,
  labels,
}: {
  summary: CustomerMembershipSummary | null;
  labels: Customer360ScopeLabels;
}) {
  if (!summary || summary.readState !== "ready") {
    return <p className="text-sm text-slate-600 dark:text-slate-300">{labels.membersUnavailable}</p>;
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600 dark:text-slate-300">{labels.membersDefinition}</p>
      <dl className="grid gap-2 sm:grid-cols-2">
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">{labels.registeredMembers}</dt>
          <dd className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {countText(summary.registeredCount, labels.notAvailable)}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">{labels.activeMembers}</dt>
          <dd className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {countText(summary.activeCount, labels.notAvailable)}
          </dd>
        </div>
      </dl>
      {summary.members.length === 0 ? (
        <p className="text-sm text-slate-600 dark:text-slate-300">{labels.membersEmpty}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
          <table className="min-w-full border-collapse text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/95 dark:border-slate-700 dark:bg-slate-900/95">
              <tr>
                <th className="px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{labels.memberName}</th>
                <th className="px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{labels.memberRole}</th>
                <th className="px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{labels.memberStatus}</th>
                <th className="px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{labels.memberJoined}</th>
                <th className="px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{labels.memberLastLogin}</th>
              </tr>
            </thead>
            <tbody>
              {summary.members.map((member) => (
                <tr key={member.userId} className="border-b border-slate-100 dark:border-slate-800">
                  <td className="px-2.5 py-2">{member.displayName ?? labels.notAvailable}</td>
                  <td className="px-2.5 py-2">
                    {mapScopeStatusLabel(
                      member.organizationRole ?? member.role,
                      labels.memberRoles,
                      labels.notAvailable,
                    )}
                  </td>
                  <td className="px-2.5 py-2">
                    {mapScopeStatusLabel(
                      member.organizationStatus ?? member.status,
                      labels.memberStatuses,
                      labels.notAvailable,
                    )}
                  </td>
                  <td className="px-2.5 py-2">{member.joinedAt ?? labels.notAvailable}</td>
                  <td className="px-2.5 py-2">{member.lastLoginAt ?? labels.memberNeverLoggedIn}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function Customer360PersonalSellerPanel({
  scope,
  labels,
}: {
  scope: CustomerPersonalSellerScope | null;
  labels: Customer360ScopeLabels;
}) {
  if (!scope || scope.readState === "unavailable") {
    return <p className="text-sm text-slate-600 dark:text-slate-300">{labels.personalSellerUnavailable}</p>;
  }
  if (scope.readState === "none") {
    return <p className="text-sm text-slate-600 dark:text-slate-300">{labels.personalSellerNone}</p>;
  }
  const statusKey = customer360PersonalSellerStatusKey(scope.partnerStatus, scope.certificationStatus);
  return (
    <div className="space-y-2">
      <p className="text-sm text-slate-600 dark:text-slate-300">{labels.personalSellerIntro}</p>
      <dl className="grid gap-2 sm:grid-cols-2">
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">{labels.personalSellerReference}</dt>
          <dd className="font-medium text-slate-900 dark:text-slate-100">
            {scope.applicationReference ?? labels.notAvailable}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">{labels.personalSellerStatus}</dt>
          <dd>
            <AipifyStatusBadge
              label={mapScopeStatusLabel(
                statusKey,
                labels.personalSellerStatuses,
                labels.notAvailable,
              )}
              kind={
                statusKey === "certified" || statusKey === "active" || statusKey === "approved"
                  ? "verified"
                  : "waiting"
              }
            />
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">{labels.personalSellerCertification}</dt>
          <dd className="font-medium text-slate-900 dark:text-slate-100">
            {mapScopeStatusLabel(
              scope.certificationStatus,
              labels.personalSellerCertifications,
              labels.notAvailable,
            )}
          </dd>
        </div>
      </dl>
      {scope.profileId ? (
        <a
          href={`/platform/sellers/applications/${encodeURIComponent(scope.profileId)}`}
          className="inline-flex text-sm font-semibold text-violet-700 hover:underline"
        >
          {labels.personalSellerOpen}
        </a>
      ) : null}
    </div>
  );
}

export function Customer360MerchantSalesPanel({
  scope,
  labels,
}: {
  scope: CustomerSalesPartnerScope | null;
  labels: Customer360ScopeLabels;
}) {
  if (!scope || scope.readState === "unavailable") {
    return <p className="text-sm text-slate-600 dark:text-slate-300">{labels.salesUnavailable}</p>;
  }
  if (scope.readState === "not_licensed") {
    return <p className="text-sm text-slate-600 dark:text-slate-300">{labels.salesNotLicensed}</p>;
  }
  const capacity =
    scope.maxActiveSellers == null
      ? labels.notAvailable
      : `${scope.activeSellerCount ?? 0}/${scope.maxActiveSellers}`;
  return (
    <div className="space-y-2">
      <p className="text-sm text-slate-600 dark:text-slate-300">{labels.salesMerchantIntro}</p>
      <dl className="grid gap-2 sm:grid-cols-2">
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">{labels.salesPlan}</dt>
          <dd className="font-medium text-slate-900 dark:text-slate-100">
            {mapScopeStatusLabel(scope.licenseLevelKey, labels.salesStatuses, labels.notAvailable)}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">{labels.salesCapacity}</dt>
          <dd className="font-medium text-slate-900 dark:text-slate-100">{capacity}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">{labels.salesProgramStatus}</dt>
          <dd>
            <AipifyStatusBadge
              label={mapScopeStatusLabel(
                scope.programStatus ?? scope.status,
                labels.salesStatuses,
                labels.notAvailable,
              )}
              kind={scope.status === "active" ? "verified" : "waiting"}
            />
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">{labels.salesActiveSellers}</dt>
          <dd className="font-medium text-slate-900 dark:text-slate-100">
            {countText(scope.activeSellerCount, labels.notAvailable)}
          </dd>
        </div>
      </dl>
      {(scope.activeSellerCount ?? 0) === 0 ? (
        <p className="text-sm text-amber-800 dark:text-amber-200">{labels.salesSetupIncomplete}</p>
      ) : null}
    </div>
  );
}

function salesKindLabel(kind: CustomerSalesScope["rows"][number]["kind"], labels: Customer360ScopeLabels): string {
  if (kind === "registration") return labels.salesKindRegistration;
  if (kind === "qualified_sale" || kind === "commission") return labels.salesKindQualified;
  if (kind === "merchant_sale") return labels.salesKindMerchantSale;
  return labels.salesKindSettlement;
}

function amountText(amount: number | null, currency: string | null, fallback: string): string {
  if (amount == null || !currency) return fallback;
  return `${amount.toFixed(2)} ${currency}`;
}

export function Customer360SalesLedgerPanel({
  scope,
  labels,
}: {
  scope: CustomerSalesScope | null;
  labels: Customer360ScopeLabels;
}) {
  if (!scope || scope.readState !== "ready") {
    return <p className="text-sm text-slate-600 dark:text-slate-300">{labels.salesUnavailableLedger}</p>;
  }
  const acquisition = scope.rows.filter((row) => row.kind === "registration" || row.kind === "qualified_sale");
  const merchant = scope.rows.filter((row) => row.kind === "merchant_sale" || row.kind === "merchant_settlement");
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{labels.salesAcquisitionTitle}</h3>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{labels.salesAcquisitionIntro}</p>
        <p className="mt-2 text-sm text-slate-700 dark:text-slate-200">
          {labels.salesKindRegistration}: {countText(scope.acquisitionCount, labels.notAvailable)}
          {" · "}
          {labels.salesKindQualified}: {countText(scope.qualifiedSaleCount, labels.notAvailable)}
        </p>
        {acquisition.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{labels.salesAcquisitionEmpty}</p>
        ) : (
          <SalesRows rows={acquisition} labels={labels} />
        )}
      </div>
      <div>
        <p className="text-sm text-slate-700 dark:text-slate-200">
          {labels.salesKindMerchantSale}: {countText(scope.merchantSaleCount, labels.notAvailable)}
          {" · "}
          {labels.salesKindSettlement}: {countText(scope.merchantSettlementCount, labels.notAvailable)}
        </p>
        {merchant.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{labels.salesMerchantSalesEmpty}</p>
        ) : (
          <SalesRows rows={merchant} labels={labels} />
        )}
      </div>
    </div>
  );
}

function SalesRows({
  rows,
  labels,
}: {
  rows: CustomerSalesScope["rows"];
  labels: Customer360ScopeLabels;
}) {
  return (
    <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
      <table className="min-w-full border-collapse text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50/95 dark:border-slate-700 dark:bg-slate-900/95">
          <tr>
            <th className="px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{labels.salesStatus}</th>
            <th className="px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{labels.salesSeller}</th>
            <th className="px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{labels.salesAmount}</th>
            <th className="px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{labels.salesWhen}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${row.kind}-${row.id}`} className="border-b border-slate-100 dark:border-slate-800">
              <td className="px-2.5 py-2">
                {salesKindLabel(row.kind, labels)}
                {row.status
                  ? ` · ${mapScopeStatusLabel(row.status, labels.salesStatuses, labels.notAvailable)}`
                  : ""}
              </td>
              <td className="px-2.5 py-2">{row.partnerName ?? labels.notAvailable}</td>
              <td className="px-2.5 py-2">{amountText(row.amount, row.currency, labels.notAvailable)}</td>
              <td className="px-2.5 py-2">{row.occurredAt ?? labels.notAvailable}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Customer360SupportPanel({
  scope,
  companyId,
  labels,
}: {
  scope: CustomerSupportScope | null;
  companyId: string;
  labels: Customer360ScopeLabels;
}) {
  if (!scope || scope.readState !== "ready") {
    return <p className="text-sm text-slate-600 dark:text-slate-300">{labels.supportUnavailable}</p>;
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-700 dark:text-slate-200">
        {labels.supportOpen}: {countText(scope.openCount, labels.notAvailable)}
      </p>
      {scope.cases.length === 0 ? (
        <p className="text-sm text-slate-600 dark:text-slate-300">{labels.supportEmpty}</p>
      ) : (
        <ul className="space-y-2">
          {scope.cases.map((row) => (
            <li
              key={row.id}
              className="rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{row.title}</p>
                <AipifyStatusBadge
                  label={mapScopeStatusLabel(row.status, labels.supportStatuses, labels.notAvailable)}
                  kind={row.status === "open" || row.status === "new" ? "needs_attention" : "information"}
                />
              </div>
              <Link
                href={`/platform/support?company_id=${encodeURIComponent(companyId)}&ticket=${encodeURIComponent(row.id)}`}
                className="mt-1 inline-flex text-sm font-medium text-violet-700 hover:text-violet-800 dark:text-violet-300"
              >
                {labels.supportOpenCase}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
