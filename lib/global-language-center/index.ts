/**
 * Global Language Translation Market SEO Center — Agent 3 Core surface.
 * Feature owner: PLATFORM ADMIN (Agent 3 owns Core + administration UI)
 *
 * Client-safe barrel only. Filesystem scanners live in leaf modules:
 * - ./coverage (runtime require of node:fs)
 * - ./center-bundle (imports coverage)
 * Import those directly from API routes — never from client components.
 */

export * from "./types";
export * from "./native-display";
export * from "./companion-naming";
export * from "./locale-registry";
export * from "./market-registry";
export * from "./dimensions";
export * from "./translation-status";
export * from "./translation-adapter";
export * from "./email-locale";
export * from "./tabs";
export * from "./draft-store";
export * from "./coverage-types";
export * from "./seo-readiness";
export * from "./public-routing";
export * from "./bilingual-support";
export * from "./center-bundle-types";
export * from "./contract";
export * from "./labels";
export * from "./core-rpc";
export * from "./translation-provider";
export * from "./gsc-readiness";
export * from "./seo-inventory";
export * from "./email-studio-locale";
export * from "./communication-translation-admin";
