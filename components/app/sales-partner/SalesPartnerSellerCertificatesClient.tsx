"use client";

import { useEffect, useState } from "react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { CertifiedSalesPartnerSignaturePreview } from "@/components/partners-portal/CertifiedSalesPartnerSignaturePreview";
import {
  formatDate,
  type CspCertificationsLabels,
} from "@/components/partners-portal/CertifiedSalesPartnerPortalPanels";

type CertificateRow = {
  productKey: string;
  status: string;
  score: number | null;
  passedAt: string;
  title: string;
  issuerKind: "platform" | "company";
  issuerName: string;
  certificateId: string;
  verifyPath: string;
  downloadPath: string;
};

export function SalesPartnerSellerCertificatesClient({
  labels,
  locale,
}: {
  labels: CspCertificationsLabels;
  locale: string;
}) {
  const [phase, setPhase] = useState<"loading" | "error" | "ready">("loading");
  const [rows, setRows] = useState<CertificateRow[]>([]);
  const [displayName, setDisplayName] = useState("");
  const [partnerActive, setPartnerActive] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(
          `/api/certified-sales-partner/academy/certificates?locale=${encodeURIComponent(locale)}`,
          { credentials: "same-origin" },
        );
        if (!res.ok) {
          if (!cancelled) setPhase("error");
          return;
        }
        const data = (await res.json()) as {
          displayName?: string | null;
          partnerActive?: boolean;
          certificates?: CertificateRow[];
        };
        if (cancelled) return;
        setRows(Array.isArray(data.certificates) ? data.certificates : []);
        setDisplayName(typeof data.displayName === "string" ? data.displayName : "");
        setPartnerActive(data.partnerActive === true);
        setPhase("ready");
      } catch {
        if (!cancelled) setPhase("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [locale]);

  if (phase === "loading") {
    return <AipifyLoader centered accessibilityLabel={labels.title} />;
  }
  if (phase === "error") {
    return (
      <section className="rounded-2xl border border-[color:var(--aipify-border)] bg-white p-6">
        <h2 className="text-lg font-semibold">{labels.title}</h2>
        <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.emptyBody}</p>
      </section>
    );
  }

  const issuerByProductKey: Record<string, { kind: "platform" | "company"; name: string }> = {};
  const titleByProductKey: Record<string, string> = {};
  const verifyUrlByProductKey: Record<string, string> = {};
  for (const row of rows) {
    issuerByProductKey[row.productKey] = { kind: row.issuerKind, name: row.issuerName };
    titleByProductKey[row.productKey] = row.title;
    verifyUrlByProductKey[row.productKey] = `https://app.aipify.ai${row.verifyPath}`;
  }
  const certifiedProductKeys = rows.map((row) => row.productKey);
  const companyName =
    rows.find((row) => row.issuerKind === "company")?.issuerName ?? displayName;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[color:var(--aipify-border)] bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">{labels.title}</h2>
        <p className="mt-2 max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">{labels.intro}</p>
        {rows.length === 0 ? (
          <div className="mt-4">
            <p className="text-sm font-medium">{labels.emptyTitle}</p>
            <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">{labels.emptyBody}</p>
            <a
              href="/app/sales-partner/academy"
              className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-semibold text-white"
            >
              {labels.emptyCta}
            </a>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-[color:var(--aipify-border)]">
              <thead>
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-[#667085]">
                    {labels.productCol}
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-[#667085]">
                    {labels.statusCol}
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-[#667085]">
                    {labels.passedOnCol}
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide">
                    <span className="sr-only">{labels.download}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[color:var(--aipify-border)]">
                {rows.map((row) => (
                  <tr key={row.certificateId}>
                    <td className="px-3 py-3 text-sm">
                      <div className="font-medium">{row.title}</div>
                      <div className="text-xs text-[#667085]">{row.issuerName}</div>
                    </td>
                    <td className="px-3 py-3 text-sm">{labels.status[row.status] ?? labels.status.unknown}</td>
                    <td className="px-3 py-3 text-sm">{formatDate(row.passedAt, locale, false, labels.notRecorded)}</td>
                    <td className="px-3 py-3 text-sm">
                      <a
                        href={row.downloadPath}
                        className="font-semibold text-[#7C3AED]"
                      >
                        {labels.download}
                      </a>
                      <a
                        href={row.verifyPath}
                        className="ml-3 font-semibold text-[#7C3AED]"
                      >
                        {labels.signatureVerifyLabel}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <CertifiedSalesPartnerSignaturePreview
        labels={{
          title: labels.signatureTitle,
          intro: labels.signatureIntro,
          lockedNote: labels.signatureLockedNote,
          badgeActive: labels.signatureBadgeActive,
          badgeInactive: labels.signatureBadgeInactive,
          copyHtml: labels.signatureCopyHtml,
          copyText: labels.signatureCopyText,
          copyLink: labels.signatureCopyLink,
          missingRequirements: labels.signatureMissing,
          copied: labels.signatureCopied,
          nameMissing: labels.signatureNameMissing,
          companyMissing: labels.signatureCompanyMissing,
          verifyLabel: labels.signatureVerifyLabel,
          aipifySite: labels.signatureAipifySite,
        }}
        certificationActive={certifiedProductKeys.length > 0}
        partnerActive={partnerActive}
        partnerName={displayName}
        companyName={companyName}
        certifiedProductKeys={certifiedProductKeys}
        issuerByProductKey={issuerByProductKey}
        productLabelByKey={titleByProductKey}
        verifyUrlByProductKey={verifyUrlByProductKey}
        locale={locale}
        salesLink={null}
      />
    </div>
  );
}
