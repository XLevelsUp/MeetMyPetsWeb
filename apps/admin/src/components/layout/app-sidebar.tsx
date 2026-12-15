"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BadgeCheck,
  FileCheck,
  Flag,
  HandHeart,
  LayoutDashboard,
  Megaphone,
  MessageSquareWarning,
  Newspaper,
  PenLine,
  ScanEye,
  ScrollText,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Store,
  Users,
  type LucideIcon,
} from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { adminNav, admin, copy, navForRole, navGroups, type AdminNavItem, type NavGroup } from "@/config/admin";
import type { AdminRole } from "@/lib/roles";
import { BrandMark } from "./brand-mark";
import { StatusIndicator } from "./status-indicator";

/**
 * config/admin.ts keeps icons as strings so it stays a pure data module;
 * the mapping to actual components lives here, next to the only consumer.
 */
const icons: Record<(typeof adminNav)[number]["icon"], LucideIcon> = {
  "layout-dashboard": LayoutDashboard,
  users: Users,
  "badge-check": BadgeCheck,
  flag: Flag,
  "scan-eye": ScanEye,
  "shield-alert": ShieldAlert,
  store: Store,
  "file-check": FileCheck,
  "message-square-warning": MessageSquareWarning,
  "pen-line": PenLine,
  newspaper: Newspaper,
  "hand-heart": HandHeart,
  megaphone: Megaphone,
  "scroll-text": ScrollText,
  settings: Settings,
};

// Splits the nav into runs of the same heading, so a heading with no visible entries disappears.
function sections(items: readonly AdminNavItem[]) {
  const out: { group: NavGroup | null; items: AdminNavItem[] }[] = [];
  for (const item of items) {
    const last = out.at(-1);
    if (last && last.group === item.group) last.items.push(item);
    else out.push({ group: item.group, items: [item] });
  }
  return out;
}

/**
 * `role` comes from the DAL-verified session in the dashboard layout, never
 * from the client. Entries outside the role are hidden rather than greyed out —
 * see the `adminNav` comment for why that differs from `enabled: false`.
 *
 * This is presentation only. Every route still runs its own `requireRole`, so
 * typing a hidden URL redirects exactly as before.
 */
export function AppSidebar({ role }: { role: AdminRole }) {
  const pathname = usePathname();
  const items = navForRole(role);
  const { isMobile, setOpenMobile } = useSidebar();
  // On phones the menu is an overlay: close it on tap, or it stays over the page it just opened.
  const closeOnMobile = () => {
    if (isMobile) setOpenMobile(false);
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <div className="flex items-center gap-2 px-2 py-1.5">
          <BrandMark className="size-7 bg-sidebar-foreground" />
          <span className="truncate font-heading text-sm font-semibold group-data-[collapsible=icon]:hidden">
            {admin.name}
          </span>
        </div>
      </SidebarHeader>

      <SidebarContent>
        {sections(items).map((section) => (
          <SidebarGroup key={section.items[0].href}>
            {section.group && <SidebarGroupLabel>{navGroups[section.group]}</SidebarGroupLabel>}
            <SidebarGroupContent>
              <SidebarMenu>
                {section.items.map((item) => {
                  const Icon = icons[item.icon];

                  if (!item.enabled) {
                    // Future-phase entries: visible IA, explicitly inert.
                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton
                          aria-disabled
                          disabled
                          tooltip={`${item.label} — ${copy.comingSoon}`}
                          className="opacity-50"
                        >
                          <Icon />
                          <span>{item.label}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  }

                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        // Prefix match so /blogs/<id> keeps "Blogs" lit; "/" is
                        // exact or it would match every page.
                        isActive={
                          pathname === item.href ||
                          (item.href !== "/" && pathname.startsWith(`${item.href}/`))
                        }
                        tooltip={item.label}
                        render={<Link href={item.href} />}
                        onClick={closeOnMobile}
                      >
                        <Icon />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        {/* Every role manages their own authenticator phones here. */}
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              isActive={pathname === "/security"}
              tooltip={copy.security.nav}
              render={<Link href="/security" />}
              onClick={closeOnMobile}
            >
              <ShieldCheck />
              <span>{copy.security.nav}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <div className="px-2 py-1.5 group-data-[collapsible=icon]:hidden">
          <StatusIndicator />
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
