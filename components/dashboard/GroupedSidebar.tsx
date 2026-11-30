"use client";

import Link from "next/link";
import { AipifyNavClasses, AipifySidebarTypography } from "@/lib/design";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  APP_NAV_COMPACT_STORAGE_KEY,
  APP_NAV_INITIALIZED_STORAGE_KEY,
  APP_NAV_LAST_ITEM_STORAGE_KEY,
  APP_NAV_OPEN_GROUP_STORAGE_KEY,
  APP_COLLAPSIBLE_GROUPS,
} from "@/lib/app/nav-groups";
import { getGroupIdForNavItem, filterAppNavSearchEntries } from "@/lib/app/nav-search";
import type { AppNavGroupConfig } from "@/lib/app/build-nav";
import type { NavSearchEntry } from "@/lib/nav/search-entry";
import {
  PLATFORM_NAV_COMPACT_STORAGE_KEY,
  PLATFORM_NAV_INITIALIZED_STORAGE_KEY,
  PLATFORM_NAV_LAST_ITEM_STORAGE_KEY,
  PLATFORM_NAV_OPEN_GROUP_STORAGE_KEY,
  PLATFORM_NAV_EXPANDED_SET_STORAGE_KEY,
  PLATFORM_COLLAPSIBLE_GROUPS,
  PLATFORM_FIXED_NAV_GROUPS,
  getPlatformDefaultExpandedGroupIds,
} from "@/lib/platform/nav-groups";
import {
  getPlatformGroupIdForNavItem,
  filterPlatformNavSearchEntries,
} from "@/lib/platform/nav-search";
import PlatformSupportNavBadge from "@/components/platform/support-center/PlatformSupportNavBadge";
import { getNavIcon } from "./nav-icons";

export type NavItem = {
  id: string;
  label: string;
  href: string;
  icon: ReactNode;
  locked?: boolean;
  accessHint?: string;
};

type GroupedSidebarProps = {
  groups: AppNavGroupConfig[];
  searchIndex: NavSearchEntry[];
  activeId: string;
  searchQuery?: string;
  onNavigate?: () => void;
  className?: string;
  activeAccent?: "default" | "soft" | "light";
  searchResultsLabel?: string;
  keyboardHint?: string;
  noSearchResultsLabel?: string;
  navigationAriaLabel?: string;
  sidebarMode?: "customer" | "platform";
};

const ACTIVE_ACCENT_CLASSES = {
  default: AipifyNavClasses.itemActive,
  soft: AipifyNavClasses.itemActive,
  light: AipifyNavClasses.itemActiveLight,
} as const;

const ACTIVE_ICON_CLASSES = {
  default: AipifyNavClasses.itemActiveIcon,
  soft: AipifyNavClasses.itemActiveIcon,
  light: AipifyNavClasses.itemActiveLightIcon,
} as const;

const ACTIVE_TEXT_CLASSES = {
  default: AipifySidebarTypography.navigationItemActive,
  soft: AipifySidebarTypography.navigationItemActive,
  light: "text-[15px] font-semibold leading-snug text-sky-950",
} as const;

/** Desktop shell breakpoint — matches AipifySidebarLayout.asideDesktop (lg). */
const PLATFORM_DESKTOP_MQ = "(min-width: 1024px)";

function createStorageHelpers(mode: "customer" | "platform") {
  const openGroupKey =
    mode === "platform" ? PLATFORM_NAV_OPEN_GROUP_STORAGE_KEY : APP_NAV_OPEN_GROUP_STORAGE_KEY;
  const expandedSetKey =
    mode === "platform" ? PLATFORM_NAV_EXPANDED_SET_STORAGE_KEY : null;
  const legacyCompactKey =
    mode === "platform" ? PLATFORM_NAV_COMPACT_STORAGE_KEY : APP_NAV_COMPACT_STORAGE_KEY;
  const initializedKey =
    mode === "platform" ? PLATFORM_NAV_INITIALIZED_STORAGE_KEY : APP_NAV_INITIALIZED_STORAGE_KEY;
  const lastItemKey =
    mode === "platform" ? PLATFORM_NAV_LAST_ITEM_STORAGE_KEY : APP_NAV_LAST_ITEM_STORAGE_KEY;
  const collapsibleGroups: readonly string[] =
    mode === "platform" ? PLATFORM_COLLAPSIBLE_GROUPS : APP_COLLAPSIBLE_GROUPS;
  const resolveGroupId =
    mode === "platform" ? getPlatformGroupIdForNavItem : getGroupIdForNavItem;
  const filterSearch =
    mode === "platform" ? filterPlatformNavSearchEntries : filterAppNavSearchEntries;
  const defaultOpenGroup = mode === "platform" ? "customers" : "organization";

  return {
    openGroupKey,
    expandedSetKey,
    legacyCompactKey,
    initializedKey,
    lastItemKey,
    collapsibleGroups,
    resolveGroupId,
    filterSearch,
    defaultOpenGroup,
    fixedGroupIds:
      mode === "platform"
        ? ([...PLATFORM_FIXED_NAV_GROUPS] as string[])
        : (["home", "shared"] as string[]),
  };
}

function parseExpandedSet(raw: string | null, allowed: readonly string[]): Set<string> {
  if (!raw) return new Set();
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return new Set();
    return new Set(
      parsed.filter((id): id is string => typeof id === "string" && allowed.includes(id)),
    );
  } catch {
    return new Set();
  }
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      className={AipifySidebarTypography.chevron}
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={2}
      stroke="currentColor"
      aria-hidden="true"
    >
      {open ? (
        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
      ) : (
        <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
      )}
    </svg>
  );
}

function NavLinkRow({
  item,
  isActive,
  activeAccent,
  onNavigate,
  prefetch,
  trailing,
}: {
  item: NavItem;
  isActive: boolean;
  activeAccent: "default" | "soft" | "light";
  onNavigate?: () => void;
  prefetch?: boolean;
  trailing?: ReactNode;
}) {
  return (
    <Link
      href={item.href}
      prefetch={prefetch}
      onClick={onNavigate}
      title={item.accessHint ? `${item.label} — ${item.accessHint}` : item.label}
      className={`${AipifySidebarTypography.navItemRow} ${
        isActive
          ? `${ACTIVE_ACCENT_CLASSES[activeAccent]} ${ACTIVE_TEXT_CLASSES[activeAccent]}`
          : `${AipifyNavClasses.item} ${AipifySidebarTypography.navigationItem}`
      }`}
      aria-current={isActive ? "page" : undefined}
    >
      <span
        className={`mt-0.5 ${AipifySidebarTypography.navIcon} ${
          isActive ? ACTIVE_ICON_CLASSES[activeAccent] : AipifyNavClasses.itemIcon
        }`}
      >
        {item.icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className={AipifySidebarTypography.navLabelWrap} title={item.label}>
          {item.locked ? <span aria-hidden="true">🔒 </span> : null}
          {item.label}
        </span>
        {item.accessHint ? (
          <span className={`mt-0.5 block truncate ${AipifySidebarTypography.accessHint}`}>
            {item.accessHint}
          </span>
        ) : null}
      </span>
      {trailing}
    </Link>
  );
}

function SearchResultRow({
  item,
  isActive,
  onNavigate,
  activeAccent,
}: {
  item: NavSearchEntry;
  isActive: boolean;
  onNavigate?: () => void;
  activeAccent: "default" | "soft" | "light";
}) {
  const icon = getNavIcon(item.id);
  const activeMeta =
    activeAccent === "light"
      ? "text-[13px] font-medium leading-snug text-sky-800/90"
      : "text-[13px] font-medium leading-snug text-white/90";

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      title={item.label}
      className={`${AipifySidebarTypography.navItemRow} items-start ${
        isActive
          ? `${ACTIVE_ACCENT_CLASSES[activeAccent]} ${ACTIVE_TEXT_CLASSES[activeAccent]}`
          : `${AipifyNavClasses.item} ${AipifySidebarTypography.navigationItem}`
      }`}
      aria-current={isActive ? "page" : undefined}
    >
      <span
        className={`mt-0.5 ${AipifySidebarTypography.navIcon} ${
          isActive ? ACTIVE_ICON_CLASSES[activeAccent] : AipifyNavClasses.itemIcon
        }`}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={`${AipifySidebarTypography.navLabelWrap} ${
            isActive ? ACTIVE_TEXT_CLASSES[activeAccent] : AipifySidebarTypography.searchMenuRow
          }`}
          title={item.label}
        >
          {item.label}
        </span>
        <span
          className={`mt-0.5 ${AipifySidebarTypography.navLabelWrap} ${
            isActive ? activeMeta : AipifySidebarTypography.searchMenuGroup
          }`}
          title={item.groupLabel}
        >
          {item.groupLabel}
        </span>
        <span
          className={`mt-1 block ${
            isActive ? activeMeta : AipifySidebarTypography.searchMenuDescription
          }`}
        >
          {item.description}
        </span>
      </span>
    </Link>
  );
}

export default function GroupedSidebar({
  groups,
  searchIndex,
  activeId,
  searchQuery = "",
  onNavigate,
  className = "",
  activeAccent = "soft",
  searchResultsLabel = "Search results",
  keyboardHint,
  noSearchResultsLabel = "No matching modules",
  navigationAriaLabel = "Navigation",
  sidebarMode = "customer",
}: GroupedSidebarProps) {
  const storage = useMemo(() => createStorageHelpers(sidebarMode), [sidebarMode]);
  const isPlatform = sidebarMode === "platform";
  const [openGroupId, setOpenGroupId] = useState<string | null>(null);
  const [expandedGroupIds, setExpandedGroupIds] = useState<Set<string>>(() => new Set());
  const [isDesktopViewport, setIsDesktopViewport] = useState(true);
  const [hydrated, setHydrated] = useState(false);

  const activeGroupId = useMemo(() => storage.resolveGroupId(activeId), [activeId, storage]);

  const persistExpandedSet = useCallback(
    (next: Set<string>) => {
      if (typeof window === "undefined" || !storage.expandedSetKey) return;
      window.localStorage.setItem(storage.expandedSetKey, JSON.stringify([...next]));
    },
    [storage.expandedSetKey],
  );

  const applyOpenGroup = useCallback(
    (groupId: string | null) => {
      setOpenGroupId(groupId);
      if (typeof window === "undefined") return;
      if (groupId) {
        window.localStorage.setItem(storage.openGroupKey, groupId);
      } else {
        window.localStorage.removeItem(storage.openGroupKey);
      }
    },
    [storage.openGroupKey],
  );

  const applyExpandedSet = useCallback(
    (next: Set<string>) => {
      setExpandedGroupIds(next);
      persistExpandedSet(next);
    },
    [persistExpandedSet],
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(storage.legacyCompactKey);

    if (isPlatform) {
      const mq = window.matchMedia(PLATFORM_DESKTOP_MQ);
      const sync = () => setIsDesktopViewport(mq.matches);
      sync();
      mq.addEventListener("change", sync);
      setHydrated(true);
      return () => mq.removeEventListener("change", sync);
    }

    setHydrated(true);
  }, [storage.legacyCompactKey, isPlatform]);

  // Customer APP: open-group hydrate + keep active group visible.
  useEffect(() => {
    if (!hydrated || isPlatform) return;

    if (activeGroupId && !storage.fixedGroupIds.includes(activeGroupId)) {
      applyOpenGroup(activeGroupId);
      return;
    }

    if (
      typeof window !== "undefined" &&
      window.localStorage.getItem(storage.initializedKey) === "1"
    ) {
      const raw = window.localStorage.getItem(storage.openGroupKey);
      if (raw && storage.collapsibleGroups.includes(raw)) {
        setOpenGroupId(raw);
      }
      return;
    }

    void fetch("/api/auth/2fa/status")
      .then(async (res) => {
        if (!res.ok) {
          applyOpenGroup(storage.defaultOpenGroup);
          window.localStorage.setItem(storage.initializedKey, "1");
          return;
        }
        const status = (await res.json()) as { required?: boolean; enabled?: boolean };
        const defaultGroup =
          status.required && !status.enabled ? "governance" : storage.defaultOpenGroup;
        applyOpenGroup(defaultGroup);
        window.localStorage.setItem(storage.initializedKey, "1");
      })
      .catch(() => {
        applyOpenGroup(storage.defaultOpenGroup);
        window.localStorage.setItem(storage.initializedKey, "1");
      });
  }, [
    hydrated,
    isPlatform,
    activeGroupId,
    applyOpenGroup,
    storage.collapsibleGroups,
    storage.defaultOpenGroup,
    storage.fixedGroupIds,
    storage.initializedKey,
    storage.openGroupKey,
  ]);

  // Platform: hydrate expanded groups once. Soft-nav must not re-read localStorage
  // and reset accordion state (that felt like pages "jumping" between hubs).
  useEffect(() => {
    if (!hydrated || !isPlatform) return;
    const defaults = new Set(getPlatformDefaultExpandedGroupIds());
    const stored =
      typeof window !== "undefined" && storage.expandedSetKey
        ? parseExpandedSet(
            window.localStorage.getItem(storage.expandedSetKey),
            storage.collapsibleGroups,
          )
        : new Set<string>();
    const initialized =
      typeof window !== "undefined" &&
      window.localStorage.getItem(storage.initializedKey) === "1";

    let next: Set<string>;
    if (isDesktopViewport) {
      next = initialized && stored.size > 0 ? new Set(stored) : new Set(defaults);
    } else {
      const focus =
        activeGroupId && !storage.fixedGroupIds.includes(activeGroupId)
          ? activeGroupId
          : storage.defaultOpenGroup;
      next = new Set(focus ? [focus] : []);
    }
    if (activeGroupId && !storage.fixedGroupIds.includes(activeGroupId)) {
      next.add(activeGroupId);
    }
    applyExpandedSet(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(storage.initializedKey, "1");
    }
    // Mount / viewport-mode hydrate only — active group ensure is separate.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional mount+viewport hydrate
  }, [hydrated, isPlatform, isDesktopViewport, storage.expandedSetKey, storage.initializedKey]);

  // Platform soft-nav: ensure the active hub stays visible without resetting others.
  useEffect(() => {
    if (!hydrated || !isPlatform) return;
    if (!activeGroupId || storage.fixedGroupIds.includes(activeGroupId)) return;

    setExpandedGroupIds((prev) => {
      if (isDesktopViewport) {
        if (prev.has(activeGroupId)) return prev;
        const next = new Set(prev);
        next.add(activeGroupId);
        persistExpandedSet(next);
        return next;
      }
      // Narrow viewport: accordion focus on the active hub only.
      if (prev.size === 1 && prev.has(activeGroupId)) return prev;
      const next = new Set([activeGroupId]);
      persistExpandedSet(next);
      return next;
    });
  }, [
    hydrated,
    isPlatform,
    isDesktopViewport,
    activeGroupId,
    persistExpandedSet,
    storage.fixedGroupIds,
  ]);

  useEffect(() => {
    if (!hydrated || !activeId || typeof window === "undefined") return;
    window.localStorage.setItem(storage.lastItemKey, activeId);
  }, [hydrated, activeId, storage.lastItemKey]);

  const toggleGroup = useCallback(
    (groupId: string) => {
      if (storage.fixedGroupIds.includes(groupId)) return;

      if (isPlatform) {
        setExpandedGroupIds((prev) => {
          const next = new Set(prev);
          if (next.has(groupId)) {
            // Keep the active section visible so location stays clear.
            if (groupId === activeGroupId && isDesktopViewport) {
              return prev;
            }
            next.delete(groupId);
          } else {
            if (!isDesktopViewport) {
              next.clear();
            }
            next.add(groupId);
          }
          persistExpandedSet(next);
          return next;
        });
        return;
      }

      const next = openGroupId === groupId ? null : groupId;
      applyOpenGroup(next);
    },
    [
      openGroupId,
      applyOpenGroup,
      storage.fixedGroupIds,
      isPlatform,
      activeGroupId,
      isDesktopViewport,
      persistExpandedSet,
    ],
  );

  const handleNavigate = useCallback(
    (itemId: string) => {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(storage.lastItemKey, itemId);
      }
      const groupId = storage.resolveGroupId(itemId);
      if (groupId && !storage.fixedGroupIds.includes(groupId)) {
        if (isPlatform) {
          setExpandedGroupIds((prev) => {
            const next = isDesktopViewport ? new Set(prev) : new Set<string>();
            next.add(groupId);
            persistExpandedSet(next);
            return next;
          });
        } else {
          applyOpenGroup(groupId);
        }
      }
      onNavigate?.();
    },
    [
      applyOpenGroup,
      onNavigate,
      storage,
      isPlatform,
      isDesktopViewport,
      persistExpandedSet,
    ],
  );

  const searchResults = useMemo(
    () => storage.filterSearch(searchIndex, searchQuery),
    [searchIndex, searchQuery, storage],
  );

  const isSearching = searchQuery.trim().length > 0;

  if (!hydrated) {
    return <nav className={`flex flex-col gap-2 ${className}`} aria-label={navigationAriaLabel} />;
  }

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      {keyboardHint ? (
        <p className={`truncate px-1 ${AipifySidebarTypography.keyboardHint}`} title={keyboardHint}>
          {keyboardHint}
        </p>
      ) : null}

      <nav
        className={`flex flex-col ${isPlatform ? "gap-3" : "gap-1"}`}
        aria-label={navigationAriaLabel}
      >
        {isSearching ? (
          <div className="space-y-1">
            <p className={`px-3 py-1 ${AipifySidebarTypography.sectionLabel}`}>{searchResultsLabel}</p>
            {searchResults.length === 0 ? (
              <p className={`px-3 py-2 ${AipifySidebarTypography.subNavigationItem}`}>
                {noSearchResultsLabel}
              </p>
            ) : (
              searchResults.map((item) => (
                <SearchResultRow
                  key={item.id}
                  item={item}
                  isActive={item.id === activeId}
                  activeAccent={activeAccent}
                  onNavigate={() => handleNavigate(item.id)}
                />
              ))
            )}
          </div>
        ) : (
          groups.map((group, index) => {
            const isFixed = storage.fixedGroupIds.includes(group.id);
            const isExpanded = isFixed
              ? true
              : isPlatform
                ? expandedGroupIds.has(group.id)
                : openGroupId === group.id;
            const hideFixedSectionLabel =
              isFixed && (group.id === "dashboard" || group.id === "support");
            const isActiveSection =
              !isFixed && activeGroupId === group.id && !isSearching;
            const showDivider = isPlatform && index > 0;

            return (
              <div
                key={group.id}
                className={`space-y-1 ${
                  showDivider ? "border-t border-aipify-border/50 pt-3" : ""
                }`}
              >
                {isFixed ? (
                  hideFixedSectionLabel ? null : (
                    <p
                      className={`px-3 py-2 ${AipifySidebarTypography.sectionLabel}`}
                      title={group.label}
                    >
                      {group.label}
                    </p>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left ${AipifySidebarTypography.sectionLabelButton} ${
                      isActiveSection
                        ? "bg-sky-50/80 text-sky-900 ring-1 ring-sky-100"
                        : ""
                    } focus:outline-none focus-visible:ring-2 focus-visible:ring-aipify-focus focus-visible:ring-offset-2`}
                    aria-expanded={isExpanded}
                  >
                    <span
                      className={`min-w-0 flex-1 ${AipifySidebarTypography.navLabelWrap}`}
                      title={group.label}
                    >
                      {group.label}
                    </span>
                    <ChevronIcon open={isExpanded} />
                  </button>
                )}
                {isExpanded &&
                  group.items.map((item) => (
                    <NavLinkRow
                      key={item.id}
                      item={{ ...item, icon: getNavIcon(item.id) }}
                      isActive={item.id === activeId}
                      activeAccent={activeAccent}
                      // Sales Partner RSC gates are heavier than ordinary APP modules —
                      // disable Link prefetch so expanding the group does not fan out
                      // N concurrent entitlement renders (Production evidence: simultaneous
                      // /app/sales-partner/* bursts while soft-nav stays on preparing content).
                      prefetch={group.id !== "support" && group.id !== "salesPartner"}
                      trailing={
                        isPlatform && item.id === "support" ? <PlatformSupportNavBadge /> : undefined
                      }
                      onNavigate={() => handleNavigate(item.id)}
                    />
                  ))}
              </div>
            );
          })
        )}
      </nav>
    </div>
  );
}
