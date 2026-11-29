import Link from "next/link";

export type WebsiteKompisSiteScopeNavSite = {
  installId: string;
  domain: string;
};

type WebsiteKompisSiteScopeNavProps = {
  label: string;
  hint: string;
  basePath: string;
  sites: WebsiteKompisSiteScopeNavSite[];
  selectedInstallId: string | null;
  /** Optional note when selection is tenant-global (e.g. appearance). */
  workspaceNote?: string | null;
};

/**
 * Multi-website site cards for APP surfaces that use `?site=`.
 * Green selected frame — same visual language as FAQ site picker.
 */
export function WebsiteKompisSiteScopeNav({
  label,
  hint,
  basePath,
  sites,
  selectedInstallId,
  workspaceNote,
}: WebsiteKompisSiteScopeNavProps) {
  if (sites.length === 0) return null;

  return (
    <section
      className="space-y-3 rounded-[18px] border border-[#E3E6F1] bg-white p-4 shadow-[0_8px_22px_rgba(38,37,104,0.04)]"
      data-kompis-site-scope-nav="true"
      aria-labelledby="kompis-site-scope-label"
    >
      <div>
        <p id="kompis-site-scope-label" className="text-sm font-semibold text-slate-900">
          {label}
        </p>
        <p className="mt-1 text-sm text-slate-600">{hint}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {sites.map((site) => {
          const selected = selectedInstallId === site.installId;
          const href =
            sites.length === 1
              ? basePath
              : `${basePath}${basePath.includes("?") ? "&" : "?"}site=${encodeURIComponent(site.installId)}`;
          const className = `block rounded-2xl border p-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
            selected
              ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/30"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`;
          if (sites.length === 1) {
            return (
              <div key={site.installId} className={className} aria-current="true">
                <p className="break-all font-semibold text-slate-900">{site.domain}</p>
              </div>
            );
          }
          return (
            <Link
              key={site.installId}
              href={href}
              aria-current={selected ? "true" : undefined}
              className={className}
            >
              <p className="break-all font-semibold text-slate-900">{site.domain}</p>
            </Link>
          );
        })}
      </div>
      {workspaceNote ? (
        <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
          {workspaceNote}
        </p>
      ) : null}
    </section>
  );
}
