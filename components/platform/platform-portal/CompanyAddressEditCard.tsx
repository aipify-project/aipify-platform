"use client";

import { useEffect, useMemo, useState } from "react";
import {
  canSaveCompanyAddressEdit,
  deriveCompanyAddressInvoiceFields,
  listCompanyAddressSaveBlockers,
  normalizeCompanyAddressCountryForForm,
  type CompanyAddressSaveBlocker,
} from "@/lib/platform-portal/company-address-edit-form";
import { listIsoAlpha2Countries } from "@/lib/platform-portal/countries";
import { COMPANY_ADDRESS_WRITE_CORE_LIVE } from "@/lib/platform-portal/customer-company-address-write";

export type CompanyAddressEditLabels = {
  editCompany: string;
  saveChanges: string;
  cancel: string;
  reasonLabel: string;
  reasonPlaceholder: string;
  reasonRequiredHint: string;
  ticketLabel: string;
  ticketPlaceholder: string;
  confirmLabel: string;
  confirmInvoiceLabel: string;
  confirmRequiredHint: string;
  confirmInvoiceRequiredHint: string;
  nothingChangedHint: string;
  saveBlockedTitle: string;
  copyCompanyToInvoice: string;
  displayName: string;
  companyPhone: string;
  website: string;
  street: string;
  postalCode: string;
  city: string;
  country: string;
  countrySelectPlaceholder: string;
  invoiceTitle: string;
  legalLockedNote: string;
  coreGateLocked: string;
  success: string;
  errorGeneric: string;
  errorForbidden: string;
  errorValidation: string;
  errorCoreGatePending: string;
  errorRegistrationProfileMissing: string;
  errorRegistrationProfileEnsureFailed: string;
  discardUnsavedTitle: string;
  discardUnsavedBody: string;
  discardUnsavedConfirm: string;
  discardUnsavedKeepEditing: string;
  errorInvalidDisplayName: string;
  errorInvalidWebsite: string;
  errorInvalidCompanyPhone: string;
  errorInvalidStreet: string;
  errorInvalidPostalCode: string;
  errorInvalidCity: string;
  errorInvalidCountry: string;
  errorInvalidInvoiceStreet: string;
  errorInvalidInvoicePostalCode: string;
  errorInvalidInvoiceCity: string;
  errorInvalidInvoiceCountry: string;
};

type InitialValues = {
  displayName: string;
  website: string;
  companyPhone: string;
  street: string;
  postalCode: string;
  city: string;
  country: string;
  invoiceStreet: string;
  invoicePostalCode: string;
  invoiceCity: string;
  invoiceCountry: string;
};

type Props = {
  customerId: string;
  initial: InitialValues;
  /** Prefer same-as-company when invoice is empty, matches, or needs verification. */
  defaultCopyInvoice?: boolean;
  /** Allow save when same-as-company repairs a Core placeholder invoice. */
  allowSameAsCompanyRepair?: boolean;
  labels: CompanyAddressEditLabels;
  locale: string;
  onSaved: () => void | Promise<void>;
};

function blockerMessage(
  blocker: CompanyAddressSaveBlocker,
  labels: CompanyAddressEditLabels,
): string | null {
  switch (blocker) {
    case "reason":
      return labels.reasonRequiredHint;
    case "confirm":
      return labels.confirmRequiredHint;
    case "confirmInvoice":
      return labels.confirmInvoiceRequiredHint;
    case "nothingChanged":
      return labels.nothingChangedHint;
    case "busy":
      return null;
    default:
      return null;
  }
}

function errorForCode(code: string | undefined, labels: CompanyAddressEditLabels): string {
  switch (code) {
    case "forbidden":
      return labels.errorForbidden;
    case "core_gate_pending":
      return labels.errorCoreGatePending;
    case "invalid_display_name":
      return labels.errorInvalidDisplayName;
    case "invalid_website":
      return labels.errorInvalidWebsite;
    case "invalid_company_phone":
      return labels.errorInvalidCompanyPhone;
    case "invalid_street":
      return labels.errorInvalidStreet;
    case "invalid_postal_code":
      return labels.errorInvalidPostalCode;
    case "invalid_city":
      return labels.errorInvalidCity;
    case "invalid_country":
      return labels.errorInvalidCountry;
    case "invalid_invoice_street":
      return labels.errorInvalidInvoiceStreet;
    case "invalid_invoice_postal_code":
      return labels.errorInvalidInvoicePostalCode;
    case "invalid_invoice_city":
      return labels.errorInvalidInvoiceCity;
    case "invalid_invoice_country":
      return labels.errorInvalidInvoiceCountry;
    case "confirmation_required":
    case "nothing_to_update":
    case "invalid_internal_reason":
      return labels.errorValidation;
    case "registration_profile_missing":
      return labels.errorRegistrationProfileMissing;
    case "registration_profile_ensure_failed":
      return labels.errorRegistrationProfileEnsureFailed;
    default:
      if (code?.startsWith("invalid_")) return labels.errorValidation;
      return labels.errorGeneric;
  }
}

function normalizeInitial(initial: InitialValues): InitialValues {
  return {
    ...initial,
    country: normalizeCompanyAddressCountryForForm(initial.country),
    invoiceCountry: normalizeCompanyAddressCountryForForm(initial.invoiceCountry),
  };
}

export function CompanyAddressEditCard({
  customerId,
  initial,
  defaultCopyInvoice = false,
  allowSameAsCompanyRepair = false,
  labels,
  locale,
  onSaved,
}: Props) {
  const countries = useMemo(() => listIsoAlpha2Countries(locale), [locale]);
  const normalizedInitial = useMemo(() => normalizeInitial(initial), [initial]);

  const [open, setOpen] = useState(false);
  const [displayName, setDisplayName] = useState(normalizedInitial.displayName);
  const [website, setWebsite] = useState(normalizedInitial.website);
  const [companyPhone, setCompanyPhone] = useState(normalizedInitial.companyPhone);
  const [street, setStreet] = useState(normalizedInitial.street);
  const [postalCode, setPostalCode] = useState(normalizedInitial.postalCode);
  const [city, setCity] = useState(normalizedInitial.city);
  const [country, setCountry] = useState(normalizedInitial.country);
  const [invoiceStreet, setInvoiceStreet] = useState(normalizedInitial.invoiceStreet);
  const [invoicePostalCode, setInvoicePostalCode] = useState(
    normalizedInitial.invoicePostalCode,
  );
  const [invoiceCity, setInvoiceCity] = useState(normalizedInitial.invoiceCity);
  const [invoiceCountry, setInvoiceCountry] = useState(normalizedInitial.invoiceCountry);
  const [copyInvoice, setCopyInvoice] = useState(defaultCopyInvoice);
  const [reason, setReason] = useState("");
  const [ticket, setTicket] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [confirmInvoice, setConfirmInvoice] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrorCode, setFieldErrorCode] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [attemptedSave, setAttemptedSave] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  useEffect(() => {
    if (open) return;
    setDisplayName(normalizedInitial.displayName);
    setWebsite(normalizedInitial.website);
    setCompanyPhone(normalizedInitial.companyPhone);
    setStreet(normalizedInitial.street);
    setPostalCode(normalizedInitial.postalCode);
    setCity(normalizedInitial.city);
    setCountry(normalizedInitial.country);
    setInvoiceStreet(normalizedInitial.invoiceStreet);
    setInvoicePostalCode(normalizedInitial.invoicePostalCode);
    setInvoiceCity(normalizedInitial.invoiceCity);
    setInvoiceCountry(normalizedInitial.invoiceCountry);
    setCopyInvoice(defaultCopyInvoice);
    setConfirmDiscard(false);
  }, [normalizedInitial, defaultCopyInvoice, open]);

  const formValues = {
    displayName,
    website,
    companyPhone,
    street,
    postalCode,
    city,
    country,
    invoiceStreet,
    invoicePostalCode,
    invoiceCity,
    invoiceCountry,
    copyInvoice,
    reason,
    confirmed,
    confirmInvoice,
  };

  const blockers = listCompanyAddressSaveBlockers({
    initial: normalizedInitial,
    values: formValues,
    busy,
    allowSameAsCompanyRepair,
  });

  const canSave = canSaveCompanyAddressEdit({
    initial: normalizedInitial,
    values: formValues,
    busy,
    allowSameAsCompanyRepair,
  });

  const visibleBlockers = blockers
    .map((b) => blockerMessage(b, labels))
    .filter((msg): msg is string => Boolean(msg));

  function syncInvoiceFromCompany(next: {
    street: string;
    postalCode: string;
    city: string;
    country: string;
  }) {
    setInvoiceStreet(next.street);
    setInvoicePostalCode(next.postalCode);
    setInvoiceCity(next.city);
    setInvoiceCountry(next.country);
  }

  function reset() {
    const next = normalizeInitial(initial);
    setDisplayName(next.displayName);
    setWebsite(next.website);
    setCompanyPhone(next.companyPhone);
    setStreet(next.street);
    setPostalCode(next.postalCode);
    setCity(next.city);
    setCountry(next.country);
    setInvoiceStreet(next.invoiceStreet);
    setInvoicePostalCode(next.invoicePostalCode);
    setInvoiceCity(next.invoiceCity);
    setInvoiceCountry(next.invoiceCountry);
    setCopyInvoice(defaultCopyInvoice);
    setReason("");
    setTicket("");
    setConfirmed(false);
    setConfirmInvoice(false);
    setError(null);
    setFieldErrorCode(null);
    setAttemptedSave(false);
    setConfirmDiscard(false);
  }

  const isDirty =
    displayName !== normalizedInitial.displayName ||
    website !== normalizedInitial.website ||
    companyPhone !== normalizedInitial.companyPhone ||
    street !== normalizedInitial.street ||
    postalCode !== normalizedInitial.postalCode ||
    city !== normalizedInitial.city ||
    country !== normalizedInitial.country ||
    invoiceStreet !== normalizedInitial.invoiceStreet ||
    invoicePostalCode !== normalizedInitial.invoicePostalCode ||
    invoiceCity !== normalizedInitial.invoiceCity ||
    invoiceCountry !== normalizedInitial.invoiceCountry ||
    copyInvoice !== defaultCopyInvoice ||
    reason.trim().length > 0 ||
    ticket.trim().length > 0 ||
    confirmed ||
    confirmInvoice;

  useEffect(() => {
    if (!open || !isDirty) return;
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [open, isDirty]);

  function requestClose() {
    if (busy) return;
    if (isDirty) {
      setConfirmDiscard(true);
      return;
    }
    setOpen(false);
    reset();
  }

  function confirmCloseDiscard() {
    setOpen(false);
    reset();
  }

  async function save() {
    setAttemptedSave(true);
    if (busy || !canSave) return;
    setBusy(true);
    setError(null);
    setFieldErrorCode(null);
    setSuccess(null);
    setConfirmDiscard(false);
    const invoice = deriveCompanyAddressInvoiceFields({
      copyInvoice,
      street,
      postalCode,
      city,
      country,
      invoiceStreet,
      invoicePostalCode,
      invoiceCity,
      invoiceCountry,
    });
    try {
      const res = await fetch(
        `/api/platform-portal/customers/${customerId}/company-address`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            displayName,
            website,
            companyPhone,
            street,
            postalCode,
            city,
            country,
            updateCompany: true,
            invoiceStreet: invoice.invoiceStreet,
            invoicePostalCode: invoice.invoicePostalCode,
            invoiceCity: invoice.invoiceCity,
            invoiceCountry: invoice.invoiceCountry,
            updateInvoice: true,
            copyCompanyToInvoice: copyInvoice,
            confirmation: confirmed && confirmInvoice,
            internalReason: reason,
            supportTicketReference: ticket.trim() ? ticket.trim() : null,
          }),
        },
      );
      const body = (await res.json().catch(() => ({}))) as {
        code?: string;
        ok?: boolean;
      };
      if (!res.ok || body.ok !== true) {
        // Retain all entered values for retry — never wipe draft on Core failure.
        setFieldErrorCode(body.code ?? null);
        setError(errorForCode(body.code, labels));
        setBusy(false);
        return;
      }
      // Persist success only after Core accepted the write; then refresh summary.
      await onSaved();
      setSuccess(labels.success);
      setOpen(false);
      setReason("");
      setTicket("");
      setConfirmed(false);
      setConfirmInvoice(false);
      setAttemptedSave(false);
      setError(null);
      setFieldErrorCode(null);
      setConfirmDiscard(false);
      // Field state syncs from refreshed `initial` via effect while closed.
    } catch {
      setError(labels.errorGeneric);
    } finally {
      setBusy(false);
    }
  }

  const successBanner = success ? (
    <p
      className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300"
      role="status"
    >
      <span aria-hidden="true" className="text-sm leading-none">
        ✓
      </span>
      <span>{success}</span>
    </p>
  ) : null;

  if (!COMPANY_ADDRESS_WRITE_CORE_LIVE) {
    return (
      <div className="mt-3 space-y-2">
        <button
          type="button"
          disabled
          className="inline-flex min-h-9 cursor-not-allowed items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400"
        >
          {labels.editCompany}
        </button>
        <p className="text-xs leading-relaxed text-amber-800 dark:text-amber-200" role="status">
          {labels.coreGateLocked}
        </p>
        {successBanner}
      </div>
    );
  }

  if (!open) {
    return (
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            reset();
            setOpen(true);
          }}
          className="inline-flex min-h-9 items-center justify-center rounded-lg border border-violet-200 bg-white px-3 text-xs font-semibold text-[#7C3AED] transition hover:bg-violet-50 dark:border-violet-800 dark:bg-slate-950 dark:hover:bg-violet-950/40"
        >
          {labels.editCompany}
        </button>
        {successBanner}
      </div>
    );
  }

  const fieldClass =
    "mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950";
  const reasonInvalid = attemptedSave && blockers.includes("reason");
  const countryInvalid = fieldErrorCode === "invalid_country";
  const invoiceCountryInvalid = fieldErrorCode === "invalid_invoice_country";
  const phoneInvalid = fieldErrorCode === "invalid_company_phone";

  function countrySelect(
    value: string,
    onChange: (next: string) => void,
    disabled: boolean,
    invalid: boolean,
  ) {
    return (
      <select
        value={value}
        disabled={disabled}
        aria-invalid={invalid}
        onChange={(e) => onChange(e.target.value)}
        className={`${fieldClass}${invalid ? " border-rose-400 dark:border-rose-500" : ""}`}
      >
        <option value="">{labels.countrySelectPlaceholder}</option>
        {countries.map((option) => (
          <option key={option.code} value={option.code}>
            {option.name}
          </option>
        ))}
      </select>
    );
  }

  return (
    <div className="mt-3 space-y-4 rounded-xl border border-violet-200 bg-violet-50/40 p-3 dark:border-violet-800 dark:bg-violet-950/20">
      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{labels.legalLockedNote}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="font-medium text-slate-700 dark:text-slate-200">{labels.displayName}</span>
          <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className={fieldClass} />
          {fieldErrorCode === "invalid_display_name" ? (
            <p className="mt-1 text-xs text-rose-700 dark:text-rose-300" role="alert">
              {labels.errorInvalidDisplayName}
            </p>
          ) : null}
        </label>
        <label className="block text-sm">
          <span className="font-medium text-slate-700 dark:text-slate-200">{labels.companyPhone}</span>
          <input
            value={companyPhone}
            onChange={(e) => setCompanyPhone(e.target.value)}
            className={`${fieldClass}${phoneInvalid ? " border-rose-400 dark:border-rose-500" : ""}`}
            placeholder="+47…"
            aria-invalid={phoneInvalid}
          />
          {phoneInvalid ? (
            <p className="mt-1 text-xs text-rose-700 dark:text-rose-300" role="alert">
              {labels.errorInvalidCompanyPhone}
            </p>
          ) : null}
        </label>
        <label className="block text-sm sm:col-span-2">
          <span className="font-medium text-slate-700 dark:text-slate-200">{labels.website}</span>
          <input value={website} onChange={(e) => setWebsite(e.target.value)} className={fieldClass} />
          {fieldErrorCode === "invalid_website" ? (
            <p className="mt-1 text-xs text-rose-700 dark:text-rose-300" role="alert">
              {labels.errorInvalidWebsite}
            </p>
          ) : null}
        </label>
        <label className="block text-sm sm:col-span-2">
          <span className="font-medium text-slate-700 dark:text-slate-200">{labels.street}</span>
          <input
            value={street}
            onChange={(e) => {
              const next = e.target.value;
              setStreet(next);
              if (copyInvoice) syncInvoiceFromCompany({ street: next, postalCode, city, country });
            }}
            className={fieldClass}
          />
          {fieldErrorCode === "invalid_street" ? (
            <p className="mt-1 text-xs text-rose-700 dark:text-rose-300" role="alert">
              {labels.errorInvalidStreet}
            </p>
          ) : null}
        </label>
        <label className="block text-sm">
          <span className="font-medium text-slate-700 dark:text-slate-200">{labels.postalCode}</span>
          <input
            value={postalCode}
            onChange={(e) => {
              const next = e.target.value;
              setPostalCode(next);
              if (copyInvoice) syncInvoiceFromCompany({ street, postalCode: next, city, country });
            }}
            className={fieldClass}
          />
          {fieldErrorCode === "invalid_postal_code" ? (
            <p className="mt-1 text-xs text-rose-700 dark:text-rose-300" role="alert">
              {labels.errorInvalidPostalCode}
            </p>
          ) : null}
        </label>
        <label className="block text-sm">
          <span className="font-medium text-slate-700 dark:text-slate-200">{labels.city}</span>
          <input
            value={city}
            onChange={(e) => {
              const next = e.target.value;
              setCity(next);
              if (copyInvoice) syncInvoiceFromCompany({ street, postalCode, city: next, country });
            }}
            className={fieldClass}
          />
          {fieldErrorCode === "invalid_city" ? (
            <p className="mt-1 text-xs text-rose-700 dark:text-rose-300" role="alert">
              {labels.errorInvalidCity}
            </p>
          ) : null}
        </label>
        <label className="block text-sm">
          <span className="font-medium text-slate-700 dark:text-slate-200">{labels.country}</span>
          {countrySelect(
            country,
            (next) => {
              setCountry(next);
              if (copyInvoice) syncInvoiceFromCompany({ street, postalCode, city, country: next });
            },
            false,
            countryInvalid,
          )}
          {countryInvalid ? (
            <p className="mt-1 text-xs text-rose-700 dark:text-rose-300" role="alert">
              {labels.errorInvalidCountry}
            </p>
          ) : null}
        </label>
      </div>

      <div className="border-t border-violet-100 pt-3 dark:border-violet-900">
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{labels.invoiceTitle}</p>
        <label className="mt-2 flex items-start gap-2 text-sm text-slate-700 dark:text-slate-200">
          <input
            type="checkbox"
            checked={copyInvoice}
            onChange={(e) => {
              const next = e.target.checked;
              setCopyInvoice(next);
              if (next) syncInvoiceFromCompany({ street, postalCode, city, country });
            }}
            className="mt-1"
          />
          <span>{labels.copyCompanyToInvoice}</span>
        </label>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm sm:col-span-2">
            <span className="font-medium text-slate-700 dark:text-slate-200">{labels.street}</span>
            <input
              value={invoiceStreet}
              disabled={copyInvoice}
              onChange={(e) => setInvoiceStreet(e.target.value)}
              className={fieldClass}
            />
            {fieldErrorCode === "invalid_invoice_street" ? (
              <p className="mt-1 text-xs text-rose-700 dark:text-rose-300" role="alert">
                {labels.errorInvalidInvoiceStreet}
              </p>
            ) : null}
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-200">{labels.postalCode}</span>
            <input
              value={invoicePostalCode}
              disabled={copyInvoice}
              onChange={(e) => setInvoicePostalCode(e.target.value)}
              className={fieldClass}
            />
            {fieldErrorCode === "invalid_invoice_postal_code" ? (
              <p className="mt-1 text-xs text-rose-700 dark:text-rose-300" role="alert">
                {labels.errorInvalidInvoicePostalCode}
              </p>
            ) : null}
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-200">{labels.city}</span>
            <input
              value={invoiceCity}
              disabled={copyInvoice}
              onChange={(e) => setInvoiceCity(e.target.value)}
              className={fieldClass}
            />
            {fieldErrorCode === "invalid_invoice_city" ? (
              <p className="mt-1 text-xs text-rose-700 dark:text-rose-300" role="alert">
                {labels.errorInvalidInvoiceCity}
              </p>
            ) : null}
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-200">{labels.country}</span>
            {countrySelect(
              invoiceCountry,
              setInvoiceCountry,
              copyInvoice,
              invoiceCountryInvalid,
            )}
            {invoiceCountryInvalid ? (
              <p className="mt-1 text-xs text-rose-700 dark:text-rose-300" role="alert">
                {labels.errorInvalidInvoiceCountry}
              </p>
            ) : null}
          </label>
        </div>
      </div>

      <label className="block text-sm">
        <span className="font-medium text-slate-700 dark:text-slate-200">
          {labels.reasonLabel}
          <span className="text-rose-600" aria-hidden="true">
            {" "}
            *
          </span>
        </span>
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder={labels.reasonPlaceholder}
          required
          aria-required="true"
          aria-invalid={reasonInvalid}
          className={`${fieldClass}${reasonInvalid ? " border-rose-400 dark:border-rose-500" : ""}`}
        />
        {reasonInvalid ? (
          <p className="mt-1 text-xs text-rose-700 dark:text-rose-300" role="alert">
            {labels.reasonRequiredHint}
          </p>
        ) : (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{labels.reasonRequiredHint}</p>
        )}
      </label>
      <label className="block text-sm">
        <span className="font-medium text-slate-700 dark:text-slate-200">{labels.ticketLabel}</span>
        <input
          value={ticket}
          onChange={(e) => setTicket(e.target.value)}
          placeholder={labels.ticketPlaceholder}
          className={fieldClass}
        />
      </label>
      <label className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-200">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
          className="mt-1"
        />
        <span>{labels.confirmLabel}</span>
      </label>
      <label className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-200">
        <input
          type="checkbox"
          checked={confirmInvoice}
          onChange={(e) => setConfirmInvoice(e.target.checked)}
          className="mt-1"
        />
        <span>{labels.confirmInvoiceLabel}</span>
      </label>
      {!canSave && visibleBlockers.length > 0 ? (
        <div
          className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
          role="status"
        >
          <p className="font-semibold">{labels.saveBlockedTitle}</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {visibleBlockers.map((msg) => (
              <li key={msg}>{msg}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {error ? (
        <p className="text-sm text-rose-700 dark:text-rose-300" role="alert">
          {error}
        </p>
      ) : null}
      {confirmDiscard ? (
        <div
          className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
          role="alertdialog"
          aria-labelledby="company-address-discard-title"
        >
          <p id="company-address-discard-title" className="font-semibold">
            {labels.discardUnsavedTitle}
          </p>
          <p className="mt-1">{labels.discardUnsavedBody}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={confirmCloseDiscard}
              className="inline-flex min-h-9 items-center justify-center rounded-lg border border-amber-300 bg-white px-3 text-xs font-semibold text-amber-950 dark:border-amber-700 dark:bg-slate-950 dark:text-amber-100"
            >
              {labels.discardUnsavedConfirm}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDiscard(false)}
              className="inline-flex min-h-9 items-center justify-center rounded-lg bg-[#7C3AED] px-3 text-xs font-semibold text-white"
            >
              {labels.discardUnsavedKeepEditing}
            </button>
          </div>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!canSave}
          aria-disabled={!canSave}
          onClick={() => void save()}
          className="inline-flex min-h-9 items-center justify-center rounded-lg bg-[#7C3AED] px-3 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {labels.saveChanges}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={requestClose}
          className="inline-flex min-h-9 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
        >
          {labels.cancel}
        </button>
      </div>
    </div>
  );
}
