"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useId,
  useState,
  useSyncExternalStore,
  type ComponentType,
  type FocusEvent,
  type MouseEvent,
  type SVGProps,
} from "react";
import { createPortal } from "react-dom";
import {
  IconLogout,
  IconPanelCollapse,
  IconPanelExpand,
} from "@/components/icons";
import { sitePaths } from "@/lib/site";
import { cn } from "@/lib/cn";
import { useIsClient } from "@/lib/use-is-client";

const STORAGE_KEY = "scc-sidebar-mode";
const MODE_EVENT = "scc-sidebar-mode-change";

export type SidebarMode = "icons" | "labels";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

export type SidebarNavItem = {
  href: string;
  label: string;
  icon: ComponentType<IconProps>;
  active?: boolean;
};

type ClubOption = { id: number; name: string };

type DashboardSidebarProps = {
  clubName: string;
  clubCollege?: string | null;
  clubs?: ClubOption[];
  activeClubId?: number;
  userName: string;
  userRoles: string[];
  items: SidebarNavItem[];
  onLogout: () => void;
  onSwitchClub?: (clubId: number) => void;
  /** When true, start in icons-only. Toggle stays local so dashboard preference is unchanged. */
  preferIcons?: boolean;
};

type Tip = { label: string; top: number; left: number };

function readStoredMode(): SidebarMode {
  if (typeof window === "undefined") return "icons";
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "labels" ? "labels" : "icons";
  } catch {
    return "icons";
  }
}

function subscribeMode(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => undefined;
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) onStoreChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(MODE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(MODE_EVENT, onStoreChange);
  };
}

function writeStoredMode(mode: SidebarMode) {
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Ignore quota / private mode failures.
  }
  window.dispatchEvent(new Event(MODE_EVENT));
}

function initials(value: string) {
  return (
    value
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "CL"
  );
}

function tipFromEvent(label: string, target: HTMLElement): Tip {
  const rect = target.getBoundingClientRect();
  return { label, top: rect.top + rect.height / 2, left: rect.right + 10 };
}

function NavLink({
  item,
  mode,
  onTip,
}: {
  item: SidebarNavItem;
  mode: SidebarMode;
  onTip: (tip: Tip | null) => void;
}) {
  const Icon = item.icon;
  const isIcons = mode === "icons";

  function show(event: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>) {
    if (!isIcons) return;
    onTip(tipFromEvent(item.label, event.currentTarget));
  }

  return (
    <Link
      href={item.href}
      className={cn("sidebar-nav-item", item.active && "is-active", isIcons ? "is-icons" : "is-labels")}
      aria-current={item.active ? "page" : undefined}
      aria-label={item.label}
      onMouseEnter={show}
      onFocus={show}
      onMouseLeave={() => onTip(null)}
      onBlur={() => onTip(null)}
    >
      <span className="sidebar-nav-icon">
        <Icon size={isIcons ? 20 : 18} />
      </span>
      {!isIcons ? <span className="sidebar-nav-label">{item.label}</span> : null}
    </Link>
  );
}

export function DashboardSidebar({
  clubName,
  clubCollege,
  clubs = [],
  activeClubId,
  userName,
  userRoles,
  items,
  onLogout,
  onSwitchClub,
  preferIcons = false,
}: DashboardSidebarProps) {
  const reactId = useId();
  const isClient = useIsClient();
  const storedMode = useSyncExternalStore(subscribeMode, readStoredMode, () => "icons" as SidebarMode);
  const [visitMode, setVisitMode] = useState<SidebarMode | null>(null);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [tip, setTip] = useState<Tip | null>(null);
  const mode: SidebarMode = preferIcons ? (visitMode ?? "icons") : storedMode;
  const isIcons = mode === "icons";
  const canSwitch = clubs.length > 1 && Boolean(onSwitchClub);
  const roleLabel = userRoles.map((role) => role.replaceAll("_", " ")).join(", ") || "member";

  const clearTip = useCallback(() => setTip(null), []);

  useEffect(() => {
    setVisitMode(null);
  }, [preferIcons]);

  useEffect(() => {
    if (!tip) return;
    window.addEventListener("scroll", clearTip, true);
    return () => window.removeEventListener("scroll", clearTip, true);
  }, [tip, clearTip]);

  function toggleMode() {
    clearTip();
    const next: SidebarMode = mode === "icons" ? "labels" : "icons";
    if (preferIcons) {
      setVisitMode(next);
      return;
    }
    writeStoredMode(next);
  }

  function bindTip(label: string) {
    if (!isIcons) return {};
    return {
      onMouseEnter: (event: MouseEvent<HTMLElement>) => setTip(tipFromEvent(label, event.currentTarget)),
      onFocus: (event: FocusEvent<HTMLElement>) => setTip(tipFromEvent(label, event.currentTarget)),
      onMouseLeave: clearTip,
      onBlur: clearTip,
    };
  }

  return (
    <aside
      id={`${reactId}-rail`}
      className={cn("sidebar-rail", isIcons ? "is-icons" : "is-labels")}
      aria-label="Main navigation"
      data-mode={mode}
    >
      <div className={cn("sidebar-top", isIcons ? "is-icons" : "is-labels")}>
        <Link
          href={sitePaths.home}
          className={cn("sidebar-brand", isIcons ? "is-icons" : "is-labels")}
          aria-label="SkillCrunch Campus home"
        >
          <span className="sidebar-brand-mark">SC</span>
          {!isIcons ? (
            <span className="sidebar-brand-text">
              SkillCrunch <span>Campus</span>
            </span>
          ) : null}
        </Link>
      </div>

      <button
        type="button"
        className={cn(
          "sidebar-workspace",
          isIcons ? "is-icons" : "is-labels",
          canSwitch && "is-switchable",
        )}
        onClick={() => (canSwitch ? setSwitcherOpen((open) => !open) : undefined)}
        aria-expanded={canSwitch ? switcherOpen : undefined}
        aria-label={clubName}
        {...bindTip(clubName)}
      >
        <div className="sidebar-workspace-avatar" aria-hidden>
          {initials(clubName)}
        </div>
        {!isIcons ? (
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold leading-tight text-ink">{clubName}</p>
            <p className="mt-0.5 truncate text-[13px] font-medium text-muted">
              {canSwitch ? "Switch club" : clubCollege || "Active workspace"}
            </p>
          </div>
        ) : null}
      </button>

      {switcherOpen && canSwitch ? (
        <div className="sidebar-club-switcher">
          {clubs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSwitchClub?.(item.id);
                setSwitcherOpen(false);
              }}
              className={cn(
                "block w-full truncate rounded-lg px-2.5 py-2 text-left text-sm font-semibold",
                item.id === activeClubId ? "bg-primary text-white" : "text-ink hover:bg-canvas",
              )}
            >
              {item.name}
            </button>
          ))}
        </div>
      ) : null}

      <nav className="sidebar-nav" aria-label="Workspace" onScroll={clearTip}>
        {!isIcons ? <p className="sidebar-section-label">Modules</p> : null}
        <div className={cn("sidebar-nav-list", isIcons ? "is-icons" : "is-labels")}>
          {items.map((item) => (
            <NavLink key={item.href} item={item} mode={mode} onTip={setTip} />
          ))}
        </div>
      </nav>

      <div className="sidebar-footer">
        <div className={cn("sidebar-user", isIcons ? "is-icons" : "is-labels")}>
          <div className="sidebar-user-avatar" aria-hidden>
            {initials(userName)}
          </div>
          {!isIcons ? (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-ink">{userName}</p>
              <p className="truncate text-[13px] capitalize text-muted">{roleLabel}</p>
            </div>
          ) : null}
          <button
            type="button"
            onClick={onLogout}
            className={cn("sidebar-icon-btn", isIcons && "mt-1")}
            aria-label="Log out"
            {...bindTip("Log out")}
          >
            <IconLogout size={18} />
          </button>
        </div>

        <button
          type="button"
          className={cn("sidebar-mode-toggle", isIcons ? "is-icons" : "is-labels")}
          onClick={toggleMode}
          aria-pressed={isIcons}
          aria-controls={`${reactId}-rail`}
          aria-label={isIcons ? "Show icon names" : "Show icons only"}
          {...bindTip("Show names")}
        >
          {isIcons ? <IconPanelExpand size={17} /> : <IconPanelCollapse size={17} />}
          {!isIcons ? <span>Icons only</span> : null}
        </button>
      </div>

      {isClient && isIcons && tip
        ? createPortal(
            <span className="sidebar-tooltip" role="tooltip" style={{ top: tip.top, left: tip.left }}>
              {tip.label}
            </span>,
            document.body,
          )
        : null}
    </aside>
  );
}
