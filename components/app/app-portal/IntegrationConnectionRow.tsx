"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { IntegrationConnectionStatusBadge } from "@/components/app/integration-setup";
import { IntegrationRemoveDialog } from "@/components/app/app-portal/IntegrationRemoveDialog";
import {
  canonicalStatusLabelKey,
  connectionToCanonicalInput,
  interpolateIntegrationLabel,
  refreshAppPortalIntegrationSurfaces,
  resolveIntegrationCanonicalStatus,
  resolveIntegrationHubActionTier,
  resolveIntegrationProviderDisplayName,
  shouldShowLastTestFailed,
  shouldShowLastTestSuccess,
  type AppPortalIntegrationConnection,
  type AppPortalIntegrationProvider,
  type AppPortalIntegrationsLabels,
} from "@/lib/app-portal/integrations";
import { canShowInstallationWizardPreview } from "@/lib/app-portal/integrations/installation";
import { InstallationWizardPreviewDialog } from "@/components/app/app-portal/InstallationWizardPreviewDialog";

type IntegrationConnectionRowProps = {
  connection: AppPortalIntegrationConnection;
  providers: AppPortalIntegrationProvider[];
  labels: AppPortalIntegrationsLabels;
  canManage: boolean;
  onRefresh: () => Promise<void>;
};

export function IntegrationConnectionRow({
  connection,
  providers,
  labels,
  canManage,
  onRefresh,
}: IntegrationConnectionRowProps) {
  const router = useRouter();
  const menuId = useId();
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [acting, setActing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [dialogVariant, setDialogVariant] = useState<"remove" | "disconnect" | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const canonicalInput = connectionToCanonicalInput(connection);
  const canonicalStatus = resolveIntegrationCanonicalStatus(canonicalInput);
  const statusLabelKey = canonicalStatusLabelKey(canonicalStatus);
  const statusLabel = labels.setup.statuses[statusLabelKey] ?? connection.status;

  const providerName = resolveIntegrationProviderDisplayName(
    connection.provider_key,
    providers,
    labels.providerNames
  );
  const actionTier = resolveIntegrationHubActionTier(connection);
  const setupHref = `/app/platform/integrations/connect/${encodeURIComponent(connection.provider_key)}`;
  const showWizardPreview = canShowInstallationWizardPreview({
    canManage,
    actionTier,
  });
  const locale =
    typeof document !== "undefined" && document.documentElement.lang
      ? document.documentElement.lang
      : "en";

  const previewMenuItem = showWizardPreview
    ? {
        key: "previewWizard",
        label: labels.hub.actions.previewWizard,
        onClick: () => {
          setMenuOpen(false);
          setPreviewOpen(true);
        },
        href: undefined as string | undefined,
      }
    : null;

  useEffect(() => {
    if (!menuOpen) return;

    function handlePointerDown(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [menuOpen]);

  async function retryTest() {
    setActing(true);
    setActionError(null);
    setMenuOpen(false);
    const res = await fetch("/api/app-portal/integrations/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ connection_id: connection.id }),
    });
    if (!res.ok) {
      setActionError(labels.hub.feedback.testFailed);
    }
    setActing(false);
    refreshAppPortalIntegrationSurfaces(router);
    await onRefresh();
  }

  async function toggleActivation(activate: boolean) {
    setActing(true);
    setActionError(null);
    setMenuOpen(false);
    const endpoint = activate
      ? "/api/app-portal/integrations/activate"
      : "/api/app-portal/integrations/deactivate";
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ connection_id: connection.id }),
    });
    if (!res.ok) {
      setActionError(
        activate ? labels.hub.feedback.activateFailed : labels.hub.feedback.deactivateFailed
      );
    }
    setActing(false);
    refreshAppPortalIntegrationSurfaces(router);
    await onRefresh();
  }

  async function confirmRemoval() {
    setActing(true);
    setActionError(null);
    const res = await fetch("/api/app-portal/integrations/remove", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ connection_id: connection.id }),
    });
    setDialogVariant(null);
    setActing(false);
    if (!res.ok) {
      setActionError(labels.hub.feedback.removeFailed);
      return;
    }
    refreshAppPortalIntegrationSurfaces(router);
    await onRefresh();
  }

  const dialogLabels = labels.setup.removeDialog;
  const removeTitle = interpolateIntegrationLabel(labels.hub.removeDialog.title, providerName);
  const removeBody = interpolateIntegrationLabel(labels.hub.removeDialog.body, providerName);
  const disconnectTitle = interpolateIntegrationLabel(labels.hub.disconnectDialog.title, providerName);
  const disconnectBody = interpolateIntegrationLabel(labels.hub.disconnectDialog.body, providerName);

  const menuItems = (
    actionTier === "active"
      ? [
          { key: "manage", href: setupHref, label: labels.hub.actions.manage, onClick: undefined },
          ...(previewMenuItem ? [previewMenuItem] : []),
          { key: "retryTest", label: labels.hub.actions.retryTest, onClick: () => void retryTest() },
          canonicalStatus === "active"
            ? {
                key: "deactivate",
                label: labels.hub.deactivateIntegration,
                onClick: () => void toggleActivation(false),
              }
            : {
                key: "activate",
                label: labels.hub.activateIntegration,
                onClick: () => void toggleActivation(true),
              },
          {
            key: "disconnect",
            label: labels.hub.actions.disconnect,
            onClick: () => {
              setMenuOpen(false);
              setDialogVariant("disconnect");
            },
          },
        ]
      : actionTier === "verified"
        ? [
            { key: "manage", href: setupHref, label: labels.hub.actions.manage, onClick: undefined },
            ...(previewMenuItem ? [previewMenuItem] : []),
            {
              key: "activate",
              label: labels.hub.activateIntegration,
              onClick: () => void toggleActivation(true),
            },
            { key: "retryTest", label: labels.hub.actions.retryTest, onClick: () => void retryTest() },
            {
              key: "removeIntegration",
              label: labels.hub.actions.removeIntegration,
              onClick: () => {
                setMenuOpen(false);
                setDialogVariant("remove");
              },
            },
          ]
        : actionTier === "failed"
          ? [
              ...(previewMenuItem ? [previewMenuItem] : []),
              { key: "retry", label: labels.hub.actions.retry, onClick: () => void retryTest() },
              { key: "editSetup", href: setupHref, label: labels.hub.actions.editSetup, onClick: undefined },
              {
                key: "removeIntegration",
                label: labels.hub.actions.removeIntegration,
                onClick: () => {
                  setMenuOpen(false);
                  setDialogVariant("remove");
                },
              },
            ]
          : [
              { key: "continueSetup", href: setupHref, label: labels.hub.actions.continueSetup, onClick: undefined },
              {
                key: "removeIntegration",
                label: labels.hub.actions.removeIntegration,
                onClick: () => {
                  setMenuOpen(false);
                  setDialogVariant("remove");
                },
              },
            ]
  ) as Array<{
    key: string;
    label: string;
    href?: string;
    onClick?: () => void;
  }>;

  return (
    <li className="rounded-xl border border-slate-100 px-4 py-3 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-slate-900">{providerName}</span>
            <IntegrationConnectionStatusBadge
              label={statusLabel}
              canonicalStatus={canonicalStatus}
            />
          </div>
          <p className="mt-1 text-slate-600">
            {connection.permission_level === "read_only"
              ? labels.hub.permissionReadOnly
              : labels.hub.permissionReadWrite}
            {connection.masked_credential_hint ? ` · ${connection.masked_credential_hint}` : ""}
          </p>
          {shouldShowLastTestSuccess(connection) ? (
            <p className="mt-1 text-xs text-emerald-700">{labels.hub.lastTestSuccess}</p>
          ) : null}
          {shouldShowLastTestFailed(connection) ? (
            <p className="mt-1 text-xs text-red-700">{labels.hub.lastTestFailed}</p>
          ) : null}
          {actionError ? (
            <p className="mt-2 text-xs text-red-700" role="alert">
              {actionError}
            </p>
          ) : null}
        </div>

        {canManage ? (
          <div ref={menuRef} className="relative shrink-0">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-controls={menuId}
              disabled={acting}
              onClick={() => setMenuOpen((open) => !open)}
              className="inline-flex min-h-10 items-center rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-1.5 text-sm font-semibold text-violet-950 hover:border-violet-400 hover:bg-violet-100 disabled:opacity-50"
            >
              {labels.hub.actionsMenuLabel}
            </button>
            {menuOpen ? (
              <ul
                id={menuId}
                role="menu"
                className="absolute right-0 z-20 mt-2 min-w-[14rem] rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg"
              >
                {menuItems.map((item) => (
                  <li key={item.key} role="none">
                    {item.href ? (
                      <Link
                        href={item.href}
                        role="menuitem"
                        className="block px-4 py-2.5 text-sm font-medium leading-snug text-slate-700 hover:bg-violet-50"
                        onClick={() => setMenuOpen(false)}
                      >
                        {item.label}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        role="menuitem"
                        disabled={acting}
                        onClick={item.onClick}
                        className={`block w-full px-4 py-2.5 text-left text-sm font-medium leading-snug hover:bg-violet-50 disabled:opacity-50 ${
                          item.key === "previewWizard"
                            ? "text-violet-900"
                            : "text-slate-700"
                        }`}
                      >
                        {item.label}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>

      {dialogVariant ? (
        <IntegrationRemoveDialog
          variant={dialogVariant}
          title={dialogVariant === "disconnect" ? disconnectTitle : removeTitle}
          body={dialogVariant === "disconnect" ? disconnectBody : removeBody}
          labels={dialogLabels}
          acting={acting}
          onCancel={() => setDialogVariant(null)}
          onConfirm={() => void confirmRemoval()}
        />
      ) : null}

      <InstallationWizardPreviewDialog
        open={previewOpen}
        providerKey={connection.provider_key}
        labels={labels}
        locale={locale}
        onClose={() => setPreviewOpen(false)}
      />
    </li>
  );
}
