/** Render the shared components with APP CSS into a standalone local QA document. */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { compile } from "@tailwindcss/node";
import { AipifyIcon, AipifyIconTile } from "@/components/ui/aipify-icon";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import { AIPIFY_APP_ICONS } from "@/lib/design/icons/app-icons";
import { AIPIFY_PRODUCT_ICONS } from "@/lib/design/icons/product-icons";
import { AIPIFY_STATUS_ICONS } from "@/lib/design/icons/status-icons";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { AipifyShellClasses } from "@/lib/design/light-enterprise-theme";
import { isValidLocale, type Locale } from "@/lib/i18n/config";
import { createTranslator } from "@/lib/i18n/translate";

const groupLabels = {
  product: "Produkter og tjenester",
  nav: "Administrasjon og navigasjon",
  sales: "Salg og økonomi",
  comm: "Kommunikasjon og vekst",
  system: "Integrasjoner og system",
  action: "Handlinger",
  status: "Status",
};

async function renderCatalog(locale: Locale) {
  // The local fixture reads the same locale files without entering Next's server runtime.
  const customerApp = await readFile(`locales/${locale}/customer-app/customerCatalog.json`, "utf8");
  const t = createTranslator({ customerApp: JSON.parse(customerApp) });
  const label = (key: string) => t(`customerApp.customerCatalog.${key}`);
  const products = [
    ["product.kompis_web", "kompisWebTitle"],
    ["product.kompis_business", "kompisBedriftTitle"],
    ["product.sales_partner", "salesPartnerTitle"],
    ["product.design_pack", "designPackTitle"],
  ] as const;
  const officialWordPress = (await readFile("public/branding/commerce-integrations/wordpress-wmark.png"))
    .toString("base64");

  return renderToStaticMarkup(
    <main className={`mx-auto space-y-6 px-4 py-6 sm:px-6 lg:px-8 ${AppLayoutClasses.pageWidth}`}>
      <header>
        <h1 className={AipifyShellClasses.pageTitle}>Aipify · Intern ikonkatalog</h1>
        <p className={AipifyShellClasses.pageSubtitle}>Lokal QA · {Object.keys(AIPIFY_ICONS).length} ikon-ID-er</p>
      </header>
      <section aria-label="Produktikoner" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {products.map(([id, title]) => (
          <article data-product-icon={id} key={id} className={`${AipifyShellClasses.surfaceCard} flex min-w-0 flex-wrap items-center gap-3 p-3`}>
            <AipifyIconTile icon={AIPIFY_PRODUCT_ICONS[id]} size={32} variant="large" />
            <span className="min-w-0 break-words font-medium">{label(title)}</span>
          </article>
        ))}
      </section>
      <section className={`${AipifyShellClasses.surfaceCard} space-y-3 p-4`} aria-label="Komponenter">
        <div className="flex flex-wrap items-center gap-3" data-icon-controls>
          <button type="button" className={`${AipifyShellClasses.primaryButton} inline-flex min-h-11 items-center gap-2 bg-aipify-companion`}>
            <AipifyIcon icon={AIPIFY_APP_ICONS["action.open"]} />
            {label("openProduct")}
          </button>
          <button type="button" className={`${AipifyShellClasses.secondaryButton} inline-flex min-h-11 items-center gap-2 focus-visible:ring-2 focus-visible:ring-aipify-focus`}>
            <AipifyIcon icon={AIPIFY_APP_ICONS["action.cancel"]} />
            {label("closePurchase")}
          </button>
          <button type="button" aria-label={label("closePurchase")} className={`${AipifyShellClasses.secondaryButton} grid size-11 place-items-center p-0 focus-visible:ring-2 focus-visible:ring-aipify-focus`}>
            <AipifyIcon icon={AIPIFY_APP_ICONS["action.close"]} />
          </button>
          <AipifyStatusBadge kind="completed" label={label("stateActive")} />
          <AipifyStatusBadge kind="waiting" label={label("purchasePending")} />
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-2">
            {/* The local asset is official per public/branding/commerce-integrations/README.md. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`data:image/png;base64,${officialWordPress}`} alt="" width={24} height={24} />
            WordPress
          </span>
          <span className="inline-flex items-center gap-2">
            <AipifyIcon icon={AIPIFY_APP_ICONS["system.integrations"]} tone="neutral" />
            Shopify · generisk ikon
          </span>
        </div>
      </section>
      {Object.entries(groupLabels).map(([group, heading]) => (
        <section key={group} aria-label={heading} className="space-y-2">
          <h2 className="text-lg font-semibold">{heading}</h2>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-5">
            {Object.entries(AIPIFY_ICONS).filter(([id]) => id.startsWith(`${group}.`)).map(([id, icon]) => {
              const status = group === "status" ? AIPIFY_STATUS_ICONS[id as keyof typeof AIPIFY_STATUS_ICONS] : undefined;
              const size = group === "status" ? 16 : group === "product" ? 32 : group === "action" ? 20 : 24;
              return (
                <li data-icon-id={id} key={id} className={`${AipifyShellClasses.surfaceCard} flex min-w-0 items-center gap-3 p-3`}>
                  <AipifyIcon icon={icon} size={size} tone={status?.tone ?? "accent"} />
                  <div className="min-w-0 break-all">
                    <div className="text-sm font-medium">{id}</div>
                    <div className="text-xs text-aipify-text-secondary">{icon.glyph} · {size}px{status ? ` · ${status.tone}` : ""}</div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </main>,
  );
}

async function main() {
  const locale = process.argv[2] ?? "no";
  if (!isValidLocale(locale)) throw new Error(`Ukjent språk: ${locale}`);
  const html = await renderCatalog(locale);
  const cssPath = path.resolve("app/globals.css");
  const compiler = await compile(await readFile(cssPath, "utf8"), {
    base: path.dirname(cssPath),
    onDependency() {},
  });
  const candidates = new Set(
    Array.from(html.matchAll(/class="([^"]*)"/g), ([, classes]) => classes.split(/\s+/)).flat(),
  );
  const css = compiler.build([...candidates]);
  process.stdout.write(`<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Aipify · Intern ikonkatalog</title><style>${css}</style></head><body>${html}</body></html>`);
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
