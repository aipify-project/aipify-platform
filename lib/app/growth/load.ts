import "server-only";

import { createClient } from "@/lib/supabase/server";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { fetchCspPartnerStatusForAuthUser } from "@/lib/certified-sales-partner/partner-access";
import {
  appGrowthSellerCardKind,
  resolveAppGrowthSellerState,
  type AppGrowthSellerCardKind,
} from "./eligibility";
import { parsePublishedAppGrowthItems, type PublishedAppGrowthItem } from "./published";

export type AppGrowthHomeState = {
  sellerCard: AppGrowthSellerCardKind;
  published: PublishedAppGrowthItem[];
  publishedUnavailable: boolean;
};

export async function loadAppGrowthHomeState(locale: string): Promise<AppGrowthHomeState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let sellerAccessAllowed = false;
  let sellerAccessUnavailable = false;
  try {
    const access = await resolveCommercialPanelAccess({
      prefer: "auto",
      includeMembershipSummary: false,
    });
    sellerAccessAllowed = access.kind === "allowed";
    sellerAccessUnavailable = access.kind === "unavailable";
  } catch {
    sellerAccessUnavailable = true;
  }

  const partnerStatus = user ? await fetchCspPartnerStatusForAuthUser(user.id) : null;
  const sellerCard = appGrowthSellerCardKind(
    resolveAppGrowthSellerState({
      partnerStatus,
      sellerAccessAllowed,
      sellerAccessUnavailable,
    }),
  );

  let published: PublishedAppGrowthItem[] = [];
  let publishedUnavailable = false;
  try {
    const { data, error } = await supabase.rpc("get_app_published_platform_content", {
      p_locale: locale,
      p_placement: "app_home",
    });
    if (error) {
      publishedUnavailable = /does not exist|schema cache|42883/i.test(error.message);
      published = [];
    } else {
      published = parsePublishedAppGrowthItems(data);
    }
  } catch {
    publishedUnavailable = true;
    published = [];
  }

  return { sellerCard, published, publishedUnavailable };
}
