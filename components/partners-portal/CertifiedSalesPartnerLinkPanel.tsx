"use client";

import { useMemo, useState, type FormEvent } from "react";
import { CSP_CHANNEL_ORIGINS } from "@/lib/certified-sales-partner/constants";
import { evaluateCspCopyLinkEligibility } from "@/lib/certified-sales-partner/copy-link-eligibility";
import { cspProductDisplayName } from "@/lib/certified-sales-partner/product-catalog-display";
import { resolveCspProductDestination } from "@/lib/certified-sales-partner/attribution-policy";
import {
  CSP_OTHER_SELF_SERVICE_CHANNELS,
  CSP_SOCIAL_PLATFORMS,
  isCspSocialPlatform,
  type CspSocialPlatform,
} from "@/lib/certified-sales-partner/social-share";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { CspSocialPlatformPicker, type CspSocialPickerLabels } from "./CspSocialPlatformPicker";
import {
  buildCspLinkUrl,
  deactivateCspSalesLink,
  ensureCspSalesLink,
  useCspSalesLinks,
  writeClipboard,
} from "./csp-sales-links-client";
import { SalesExperienceHero } from "./sales-experience";
import type { SalesHeroModel } from "./sales-experience";
import { useCspPortal } from "./CertifiedSalesPartnerWorkspacePanel";
import { CspPortalUnavailableFallback } from "./CspPortalSessionProvider";

export type CspLinkLabels = {
  title: string;
  product: string;
  productPlaceholder: string;
  certificationNeeded: string;
  noProducts: string;
  channel: string;
  /** channel id -> translated label (self-service channels only). */
  channels: Record<string, string>;
  submit: string;
  creating: string;
  howItWorks: string;
  failClosed: string;
  error: string;
  /** Template with {url}. */
  success: string;
  copy: string;
  copied: string;
  gatesHint: string;
  productNotYet: string;
  existingTitle: string;
  existingEmpty: string;
  codeCol: string;
  visitsCol: string;
  statusActive: string;
  statusBlocked: string;
  statusDeactivated: string;
  visitsUnknown: string;
  socialSection: string;
  otherChannels: string;
  deactivate: string;
  deactivateOk: string;
  deactivateError: string;
  copyLink: string;
  copyLinkOk: string;
  copyLinkNeedProduct: string;
  openLink: string;
  tabMine: string;
  tabCreate: string;
  tabHelp: string;
  actionsCol: string;
  productCol: string;
  allProducts: string;
  productUnknown: string;
  deactivateConfirm: string;
  deactivateCancel: string;
  unavailable: string;
  social: CspSocialPickerLabels;
};

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? values[key] : match));
}

const OTHER_CHANNELS = CSP_OTHER_SELF_SERVICE_CHANNELS.filter((c) =>
  (CSP_CHANNEL_ORIGINS as readonly string[]).includes(c),
);

/**
 * Sales link creator + existing links. Social platforms use a visual multi-select;
 * other channels use visual chips. Gates are always re-checked server-side.
 */
export function CertifiedSalesPartnerLinkPanel({
  labels,
  locale,
  guide,
  attribution = null,
}: {
  labels: CspLinkLabels;
  locale: string;
  guide?: SalesHeroModel;
  attribution?: {
    title: string;
    body: string;
    recordedTitle: string;
    recordedBody: string;
    visitsNote: string;
    flowTitle: string;
    flowBody: string;
    channels: { id: string; title: string; body: string }[];
  } | null;
}) {
  const portal = useCspPortal();
  const { state: linksState, reload: reloadLinks } = useCspSalesLinks(portal !== null);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [createdUrl, setCreatedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, setPending] = useState(false);
  const [deactivatingCode, setDeactivatingCode] = useState<string | null>(null);
  const [confirmDeactivateCode, setConfirmDeactivateCode] = useState<string | null>(null);
  const [social, setSocial] = useState<CspSocialPlatform[]>([]);
  const [otherChannel, setOtherChannel] = useState<string>("referral_link");
  const [productKey, setProductKey] = useState("");
  const [tab, setTab] = useState<"mine" | "create" | "help">("mine");

  const options = useMemo(() => {
    if (!portal) return [];
    return portal.overview.products
      .filter((p) => p.productKey !== null && resolveCspProductDestination(p.productKey) !== null)
      .map((p) => {
        const key = p.productKey as string;
        const eligibility = evaluateCspCopyLinkEligibility(portal.overview, key);
        return {
          key,
          title: cspProductDisplayName(key, locale) ?? labels.productNotYet,
          certified: eligibility.allowed,
          reason: eligibility.reason,
        };
      });
  }, [portal, locale]);

  if (!portal) return <CspPortalUnavailableFallback />;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setMessage(null);
    setCreatedUrl(null);
    setCopied(false);
    const key = productKey || String(new FormData(e.currentTarget).get("product_id") ?? "");
    const channel =
      social.length > 0 ? social[0] : OTHER_CHANNELS.includes(otherChannel as (typeof OTHER_CHANNELS)[number])
        ? otherChannel
        : "referral_link";
    try {
      const existing = linksState.phase === "ready" ? linksState.links : [];
      const outcome = await ensureCspSalesLink({ productKey: key, channel, existing });
      if (!outcome.ok) {
        const text =
          outcome.reason === "unavailable"
            ? labels.failClosed
            : outcome.reason === "gates"
              ? labels.gatesHint
              : outcome.reason === "not_sellable"
                ? labels.productNotYet
                : labels.error;
        setMessage({ text, ok: false });
        return;
      }
      setCreatedUrl(outcome.url);
      setMessage({ text: fill(labels.success, { url: outcome.url }), ok: true });
      reloadLinks();
      // Create remaining selected social channels (best-effort; first already done).
      for (const platform of social.slice(1)) {
        await ensureCspSalesLink({ productKey: key, channel: platform, existing: [] });
      }
      if (social.length > 1) reloadLinks();
    } catch {
      setMessage({ text: labels.error, ok: false });
    } finally {
      setPending(false);
    }
  }

  async function copy() {
    if (!createdUrl) return;
    setCopied(await writeClipboard(createdUrl));
  }

  async function copyExisting(code: string, channel: string | null, storedProductKey: string | null) {
    const key = storedProductKey?.trim() || productKey || "";
    if (!key) {
      setMessage({ text: labels.copyLinkNeedProduct, ok: false });
      return;
    }
    const url = buildCspLinkUrl(window.location.origin, { code, channel }, key);
    if (!url) {
      setMessage({ text: labels.error, ok: false });
      return;
    }
    const ok = await writeClipboard(url);
    setMessage({ text: ok ? labels.copyLinkOk : labels.error, ok });
  }

  async function onDeactivate(code: string) {
    if (!code || deactivatingCode || pending) return;
    setDeactivatingCode(code);
    setMessage(null);
    try {
      const outcome = await deactivateCspSalesLink(code);
      if (!outcome.ok) {
        setMessage({
          text: outcome.reason === "unavailable" ? labels.failClosed : labels.deactivateError,
          ok: false,
        });
        return;
      }
      setMessage({ text: labels.deactivateOk, ok: true });
      reloadLinks();
    } catch {
      setMessage({ text: labels.deactivateError, ok: false });
    } finally {
      setDeactivatingCode(null);
    }
  }

  function openExisting(code: string, channel: string | null, storedProductKey: string | null) {
    const key = storedProductKey?.trim() || productKey || "";
    const productUrl = key
      ? buildCspLinkUrl(window.location.origin, { code, channel }, key)
      : null;
    if (!productUrl) {
      setMessage({ text: labels.copyLinkNeedProduct, ok: false });
      return;
    }
    window.open(productUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="w-full space-y-6">
      {guide ? <SalesExperienceHero hero={guide} /> : null}
      <div
        className="flex flex-wrap gap-4 border-b border-[#E3E5EF] pb-3 text-sm font-semibold"
        role="tablist"
        aria-label={labels.title}
      >
        {(
          [
            ["mine", labels.tabMine],
            ["create", labels.tabCreate],
            ["help", labels.tabHelp],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={
              tab === id
                ? "text-[#7C3AED] underline decoration-2 underline-offset-8"
                : "text-[#667085]"
            }
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "help" && attribution ? (
        <section className="rounded-2xl border border-[#E8E4F2] bg-white p-5">
          <h2 className="text-xl font-semibold text-[#1E293B]">{attribution.title}</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#475569]">{attribution.body}</p>
          <ul className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {attribution.channels.map((channel) => (
              <li key={channel.id} className="rounded-xl bg-[#F6F4FB] p-4">
                <p className="text-sm font-semibold text-[#1E293B]">{channel.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-[#475569]">{channel.body}</p>
              </li>
            ))}
          </ul>
          <h3 className="mt-5 text-base font-semibold text-[#1E293B]">{attribution.recordedTitle}</h3>
          <p className="mt-1 text-sm leading-relaxed text-[#475569]">{attribution.recordedBody}</p>
          <p className="mt-2 text-sm leading-relaxed text-[#64748B]">{attribution.visitsNote}</p>
          <h3 className="mt-5 text-base font-semibold text-[#1E293B]">{attribution.flowTitle}</h3>
          <p className="mt-1 text-sm leading-relaxed text-[#475569]">{attribution.flowBody}</p>
        </section>
      ) : null}

      {tab === "mine" ? (
      <section className="rounded-2xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] p-6 shadow-sm">
        <h2 className="text-lg font-semibold">{labels.existingTitle}</h2>
        {linksState.phase === "loading" ? <AipifyLoader centered /> : null}
        {linksState.phase === "unavailable" ? (
          <p className="mt-3 text-sm text-[color:var(--aipify-text-secondary)]">{labels.failClosed}</p>
        ) : null}
        {linksState.phase === "ready" && linksState.links.length === 0 ? (
          <p className="mt-3 text-sm text-[color:var(--aipify-text-secondary)]">{labels.existingEmpty}</p>
        ) : null}
        {confirmDeactivateCode ? (
          <div
            className="mt-4 rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted,#F7F6F3)] p-4"
            role="alertdialog"
            aria-labelledby="csp-deactivate-confirm-title"
          >
            <p id="csp-deactivate-confirm-title" className="text-sm text-[color:var(--aipify-text-primary)]">
              {labels.deactivateConfirm}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={Boolean(deactivatingCode) || pending}
                onClick={() => {
                  const code = confirmDeactivateCode;
                  setConfirmDeactivateCode(null);
                  void onDeactivate(code);
                }}
                className="inline-flex min-h-10 items-center rounded-xl bg-[#7C3AED] px-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {labels.deactivate}
              </button>
              <button
                type="button"
                disabled={Boolean(deactivatingCode) || pending}
                onClick={() => setConfirmDeactivateCode(null)}
                className="inline-flex min-h-10 items-center rounded-xl border border-[color:var(--aipify-border)] px-3 text-sm font-semibold disabled:opacity-50"
              >
                {labels.deactivateCancel}
              </button>
            </div>
          </div>
        ) : null}
        {linksState.phase === "ready" && linksState.links.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-[color:var(--aipify-text-secondary)]">
                <tr>
                  <th className="px-3 py-2 font-medium">{labels.productCol}</th>
                  <th className="px-3 py-2 font-medium">{labels.channel}</th>
                  <th className="px-3 py-2 font-medium">{labels.visitsCol}</th>
                  <th className="px-3 py-2 font-medium">{labels.statusActive}</th>
                  <th className="px-3 py-2 font-medium">{labels.actionsCol}</th>
                </tr>
              </thead>
              <tbody>
                {linksState.links.map((link) => (
                  <tr key={link.code} className="border-t border-[color:var(--aipify-border)]">
                    <td className="px-3 py-2">
                      {link.productKey
                        ? (cspProductDisplayName(link.productKey, locale) ?? labels.unavailable)
                        : labels.productUnknown}
                    </td>
                    <td className="px-3 py-2">
                      {link.channel
                        ? labels.channels[link.channel] ??
                          (isCspSocialPlatform(link.channel)
                            ? labels.social.platforms[link.channel]
                            : link.channel)
                        : labels.unavailable}
                    </td>
                    <td className="px-3 py-2">
                      {link.visits == null ? labels.visitsUnknown : link.visits}
                    </td>
                    <td className="px-3 py-2">
                      <AipifyStatusBadge
                        kind={link.active ? "verified" : "needs_attention"}
                        label={link.active ? labels.statusActive : labels.statusDeactivated}
                      />
                    </td>
                    <td className="px-3 py-2">
                      {link.active ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={pending}
                            onClick={() => void copyExisting(link.code, link.channel, link.productKey)}
                            className="rounded-lg border border-[color:var(--aipify-border)] px-2.5 py-1 text-xs font-semibold disabled:opacity-50"
                          >
                            {labels.copyLink}
                          </button>
                          <button
                            type="button"
                            disabled={pending}
                            onClick={() => openExisting(link.code, link.channel, link.productKey)}
                            className="rounded-lg border border-[color:var(--aipify-border)] px-2.5 py-1 text-xs font-semibold disabled:opacity-50"
                          >
                            {labels.openLink}
                          </button>
                          <button
                            type="button"
                            disabled={deactivatingCode === link.code || pending}
                            onClick={() => setConfirmDeactivateCode(link.code)}
                            className="rounded-lg border border-[color:var(--aipify-border)] px-2.5 py-1 text-xs font-semibold disabled:opacity-50"
                            aria-label={labels.deactivate}
                          >
                            ⋯
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-[color:var(--aipify-text-secondary)]">{labels.unavailable}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
      ) : null}

      {tab === "create" ? (
      <section className="rounded-2xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] p-6 shadow-sm">
        <h2 className="text-lg font-semibold">{labels.title}</h2>
        <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.howItWorks}</p>
        <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.gatesHint}</p>
        {options.length === 0 ? (
          <p className="mt-4 text-sm text-[color:var(--aipify-text-secondary)]" role="status">
            {labels.noProducts}
          </p>
        ) : (
          <form className="mt-5 space-y-5" onSubmit={onSubmit}>
            <label className="block max-w-xl text-sm">
              <span className="font-medium">{labels.product}</span>
              <select
                name="product_id"
                required
                value={productKey}
                onChange={(e) => setProductKey(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[color:var(--aipify-border-strong)] bg-[color:var(--aipify-surface)] px-3 py-2 text-[color:var(--aipify-text-primary)] [color-scheme:light]"
              >
                <option value="" disabled>
                  {labels.productPlaceholder}
                </option>
                {options.map((o) => (
                  <option key={o.key} value={o.key} disabled={!o.certified}>
                    {o.certified ? o.title : `${o.title} — ${labels.certificationNeeded}`}
                  </option>
                ))}
              </select>
            </label>

            <div>
              <p className="mb-2 text-sm font-medium">{labels.socialSection}</p>
              <CspSocialPlatformPicker labels={labels.social} value={social} onChange={setSocial} />
            </div>

            <fieldset>
              <legend className="text-sm font-medium">{labels.otherChannels}</legend>
              <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                {OTHER_CHANNELS.map((channel) => {
                  const selected = social.length === 0 && otherChannel === channel;
                  return (
                    <li key={channel}>
                      <button
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          setSocial([]);
                          setOtherChannel(channel);
                        }}
                        className={`w-full rounded-xl border-2 px-3 py-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--aipify-focus-ring)] ${
                          selected
                            ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                            : "border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] text-[color:var(--aipify-text-primary)]"
                        }`}
                      >
                        {labels.channels[channel] ?? channel}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </fieldset>

            <button
              type="submit"
              disabled={pending || !productKey}
              className="inline-flex w-fit rounded-xl bg-[color:var(--aipify-companion-purple)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {pending ? labels.creating : labels.submit}
            </button>
          </form>
        )}
        {message ? (
          <div
            className={`mt-4 rounded-xl border p-3 text-sm ${
              message.ok ? "border-teal-300 bg-teal-50 text-teal-900" : "border-orange-300 bg-orange-50 text-orange-900"
            }`}
            role="status"
          >
            <p className="break-all">{message.text}</p>
            {createdUrl ? (
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void copy()}
                  className="text-sm font-semibold text-[color:var(--aipify-companion-purple)]"
                >
                  {copied ? labels.copied : labels.copy}
                </button>
                <a
                  href={createdUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-semibold text-[color:var(--aipify-companion-purple)]"
                >
                  {labels.openLink}
                </a>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>
      ) : null}
    </div>
  );
}
