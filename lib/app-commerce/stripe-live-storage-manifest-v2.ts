/**
 * Owner-supplied Storage add-on price IDs (Storage Addendum V2).
 * Display + reconcile only — binding/activation requires separate owner YES.
 */

export type StripeLiveStorageManifestRow = {
  manifestKey: string;
  displayProduct: string;
  capacityLabel: string;
  interval: "month" | "year";
  currency: "NOK";
  unitAmountMinor: number;
  stripePriceId: string | null;
  featured?: boolean;
};

export const STRIPE_LIVE_STORAGE_PRICE_MANIFEST_V2: readonly StripeLiveStorageManifestRow[] = [
  {
    manifestKey: "aipify_storage_5gb_month",
    displayProduct: "Aipify Storage 5 GB",
    capacityLabel: "5 GB",
    interval: "month",
    currency: "NOK",
    unitAmountMinor: 4900,
    stripePriceId: "price_1UlcOaJYPkrdM68VUIgD9KFV",
  },
  {
    manifestKey: "aipify_storage_5gb_year",
    displayProduct: "Aipify Storage 5 GB",
    capacityLabel: "5 GB",
    interval: "year",
    currency: "NOK",
    unitAmountMinor: 49000,
    stripePriceId: "price_1UlcPtJYPkrdM68VWBNBIZ6J",
  },
  {
    manifestKey: "aipify_storage_10gb_month",
    displayProduct: "Aipify Storage 10 GB",
    capacityLabel: "10 GB",
    interval: "month",
    currency: "NOK",
    unitAmountMinor: 8900,
    stripePriceId: "price_1UlcRdJYPkrdM68V7dP7PY3w",
  },
  {
    manifestKey: "aipify_storage_10gb_year",
    displayProduct: "Aipify Storage 10 GB",
    capacityLabel: "10 GB",
    interval: "year",
    currency: "NOK",
    unitAmountMinor: 89000,
    stripePriceId: "price_1UlcSXJYPkrdM68Vw1e3EG9v",
  },
  {
    manifestKey: "aipify_storage_25gb_month",
    displayProduct: "Aipify Storage 25 GB",
    capacityLabel: "25 GB",
    interval: "month",
    currency: "NOK",
    unitAmountMinor: 17900,
    stripePriceId: "price_1UlcUbJYPkrdM68VM9GOmDjC",
    featured: true,
  },
  {
    manifestKey: "aipify_storage_25gb_year",
    displayProduct: "Aipify Storage 25 GB",
    capacityLabel: "25 GB",
    interval: "year",
    currency: "NOK",
    unitAmountMinor: 179000,
    stripePriceId: "price_1UlcVFJYPkrdM68VpXyRXqWU",
    featured: true,
  },
  {
    manifestKey: "aipify_storage_50gb_month",
    displayProduct: "Aipify Storage 50 GB",
    capacityLabel: "50 GB",
    interval: "month",
    currency: "NOK",
    unitAmountMinor: 29900,
    stripePriceId: "price_1UlcXYJYPkrdM68VYQdJYuPd",
  },
  {
    manifestKey: "aipify_storage_50gb_year",
    displayProduct: "Aipify Storage 50 GB",
    capacityLabel: "50 GB",
    interval: "year",
    currency: "NOK",
    unitAmountMinor: 299000,
    stripePriceId: "price_1UlcYAJYPkrdM68VnWsLGT08",
  },
  {
    manifestKey: "aipify_storage_100gb_month",
    displayProduct: "Aipify Storage 100 GB",
    capacityLabel: "100 GB",
    interval: "month",
    currency: "NOK",
    unitAmountMinor: 49900,
    stripePriceId: "price_1Ulcb0JYPkrdM68Vw9DJjtgv",
  },
  {
    manifestKey: "aipify_storage_100gb_year",
    displayProduct: "Aipify Storage 100 GB",
    capacityLabel: "100 GB",
    interval: "year",
    currency: "NOK",
    unitAmountMinor: 499000,
    stripePriceId: "price_1UlcbpJYPkrdM68V9VWuIuMF",
  },
  {
    manifestKey: "aipify_storage_250gb_month",
    displayProduct: "Aipify Storage 250 GB",
    capacityLabel: "250 GB",
    interval: "month",
    currency: "NOK",
    unitAmountMinor: 99900,
    stripePriceId: "price_1UlceRJYPkrdM68VhVKH2wSG",
  },
  {
    manifestKey: "aipify_storage_250gb_year",
    displayProduct: "Aipify Storage 250 GB",
    capacityLabel: "250 GB",
    interval: "year",
    currency: "NOK",
    unitAmountMinor: 999000,
    stripePriceId: "price_1UlcfJJYPkrdM68VVFtG9HmO",
  },
] as const;