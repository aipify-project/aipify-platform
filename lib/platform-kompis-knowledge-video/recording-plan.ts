/**
 * Language-independent master video recording plan.
 * Storyboard / planned only — do not claim produced or published.
 */

export type KompisVideoRecordingPlanItem = {
  id: string;
  title: string;
  installMethod: "shopify" | "wordpress" | "woocommerce" | "html" | "kompis_config";
  status: "planned_storyboard";
  steps: string[];
  format: {
    resolution: "1920x1080";
    aspect: "16:9";
    voiceover: false;
    burnedInInstructionText: false;
    captionsOptional: true;
    autoplayWithAudio: false;
  };
  safety: {
    syntheticDemoOnly: true;
    realPasswordsForbidden: true;
    liveTokensForbidden: true;
    customerDataForbidden: true;
  };
};

export const KOMPIS_VIDEO_RECORDING_PLAN: readonly KompisVideoRecordingPlanItem[] = [
  {
    id: "plan_shopify_install",
    title: "Install Kompis on Shopify",
    installMethod: "shopify",
    status: "planned_storyboard",
    steps: [
      "Open Aipify APP → Install",
      "Select Shopify",
      "Connect store with cursor highlights",
      "Verify domain / license chips",
      "Confirm widget operative vs code-found",
    ],
    format: {
      resolution: "1920x1080",
      aspect: "16:9",
      voiceover: false,
      burnedInInstructionText: false,
      captionsOptional: true,
      autoplayWithAudio: false,
    },
    safety: {
      syntheticDemoOnly: true,
      realPasswordsForbidden: true,
      liveTokensForbidden: true,
      customerDataForbidden: true,
    },
  },
  {
    id: "plan_wordpress_install",
    title: "Install Kompis on WordPress",
    installMethod: "wordpress",
    status: "planned_storyboard",
    steps: [
      "Open Install wizard",
      "Select WordPress",
      "Place install code with numbered markers",
      "Run read-only diagnostics",
      "Show Support escalation path without secrets",
    ],
    format: {
      resolution: "1920x1080",
      aspect: "16:9",
      voiceover: false,
      burnedInInstructionText: false,
      captionsOptional: true,
      autoplayWithAudio: false,
    },
    safety: {
      syntheticDemoOnly: true,
      realPasswordsForbidden: true,
      liveTokensForbidden: true,
      customerDataForbidden: true,
    },
  },
  {
    id: "plan_woocommerce_install",
    title: "Install Kompis on WooCommerce",
    installMethod: "woocommerce",
    status: "planned_storyboard",
    steps: [
      "Select WooCommerce path",
      "Highlight plugin / snippet placement",
      "Verify runtime connected",
      "Show consent / security block states honestly",
    ],
    format: {
      resolution: "1920x1080",
      aspect: "16:9",
      voiceover: false,
      burnedInInstructionText: false,
      captionsOptional: true,
      autoplayWithAudio: false,
    },
    safety: {
      syntheticDemoOnly: true,
      realPasswordsForbidden: true,
      liveTokensForbidden: true,
      customerDataForbidden: true,
    },
  },
  {
    id: "plan_html_install",
    title: "Install Kompis on general HTML",
    installMethod: "html",
    status: "planned_storyboard",
    steps: [
      "Copy snippet with zoom on target element",
      "Paste before </body>",
      "Reload and show operative widget",
      "Distinguish missing consent vs missing code",
    ],
    format: {
      resolution: "1920x1080",
      aspect: "16:9",
      voiceover: false,
      burnedInInstructionText: false,
      captionsOptional: true,
      autoplayWithAudio: false,
    },
    safety: {
      syntheticDemoOnly: true,
      realPasswordsForbidden: true,
      liveTokensForbidden: true,
      customerDataForbidden: true,
    },
  },
  {
    id: "plan_kompis_config",
    title: "Configure Kompis appearance and FAQ",
    installMethod: "kompis_config",
    status: "planned_storyboard",
    steps: [
      "Open Website Kompis settings",
      "Show appearance controls with icon markers",
      "Approve FAQ knowledge without auto-publish",
      "Preview audience targeting chips",
    ],
    format: {
      resolution: "1920x1080",
      aspect: "16:9",
      voiceover: false,
      burnedInInstructionText: false,
      captionsOptional: true,
      autoplayWithAudio: false,
    },
    safety: {
      syntheticDemoOnly: true,
      realPasswordsForbidden: true,
      liveTokensForbidden: true,
      customerDataForbidden: true,
    },
  },
] as const;

export function claimRecordingPlanAsProduced(): never {
  throw new Error("recording_plan_is_storyboard_only");
}
