
import {
  createFileRoute,
  Link,
  Navigate,
  Outlet,
  useNavigate,
} from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  BookOpen,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Settings,
  User,
  X,
} from "lucide-react";

import { Logo } from "@/components/app/logo";
import { LanguageSwitcher } from "@/components/app/language-switcher";
import { useTheme } from "@/components/app/theme-provider";
import { actions, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app")({
  ssr: false,
  component: AppLayout,
});

function AppLayout() {
  const farmer = useStore((s) => s.farmer);
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { theme } = useTheme();

  if (!farmer) return <Navigate to="/login" />;

  const NAV = [
    {
      to: "/dashboard",
      label: t("navigation.dashboard"),
      Icon: LayoutDashboard,
    },
    {
      to: "/cases/new",
      label: t("navigation.newCase"),
      Icon: PlusCircle,
    },
    {
      to: "/cases",
      label: t("navigation.caseHistory"),
      Icon: FolderOpen,
    },
    {
      to: "/guide",
      label: t("navigation.diseaseGuide"),
      Icon: BookOpen,
    },
    {
      to: "/profile",
      label: t("navigation.profile"),
      Icon: User,
    },
    {
      to: "/settings",
      label: t("navigation.settings"),
      Icon: Settings,
    },
  ] as const;

  const nav = (
    <nav className="flex flex-1 flex-col gap-1">
      {NAV.map(({ to, label, Icon }) => (
        <Link
          key={to}
          to={to}
          onClick={() => setOpen(false)}
          activeOptions={{ exact: to === "/cases" }}
          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          activeProps={{
            className: "bg-sidebar-accent text-sidebar-accent-foreground",
          }}
        >
          <Icon className="size-4.5" />
          {label}
        </Link>
      ))}
    </nav>
  );

  const footer = (
    <div className="border-t border-sidebar-border pt-4">
      <div className="mb-3 min-w-0 px-3">
        <p className="truncate text-sm font-semibold text-sidebar-foreground">
          {farmer.name}
        </p>
        <p className="truncate text-xs text-sidebar-foreground/60">
          {farmer.email}
        </p>
      </div>

      <button
        onClick={() => {
          actions.signOut();
          void navigate({ to: "/" });
        }}
        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent"
      >
        <LogOut className="size-4.5" />
        {t("navigation.logout")}
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-muted/40 lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen flex-col gap-6 bg-sidebar p-5 lg:flex">
        <Link to="/dashboard">
          <Logo light />
        </Link>

        <LanguageSwitcher />

        {nav}
        {footer}
      </aside>

      {/* Mobile header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-sidebar px-4 py-3 lg:hidden">
        <Link to="/dashboard">
          <Logo light />
        </Link>

        <button
          aria-label="Open menu"
          onClick={() => setOpen(true)}
          className="rounded-lg p-2 text-sidebar-foreground"
        >
          <Menu />
        </button>
      </header>

      {/* Mobile sidebar */}
      <div
        className={cn(
          "fixed inset-0 z-40 lg:hidden",
          open ? "" : "pointer-events-none"
        )}
      >
        <div
          className={cn(
            "absolute inset-0 bg-foreground/40 transition-opacity",
            open ? "opacity-100" : "opacity-0"
          )}
          onClick={() => setOpen(false)}
        />

        <aside
          className={cn(
            "absolute inset-y-0 left-0 flex w-72 flex-col gap-6 bg-sidebar p-5 transition-transform",
            open ? "translate-x-0" : "-translate-x-full"
          )}
        >
          <div className="flex items-center justify-between">
            <Logo light />

            <button
              aria-label="Close menu"
              onClick={() => setOpen(false)}
              className="p-1 text-sidebar-foreground"
            >
              <X />
            </button>
          </div>

          <LanguageSwitcher />

          {nav}
          {footer}
        </aside>
      </div>

      {/* Shared page background */}
      <main className="relative isolate min-h-screen min-w-0 w-full max-w-none overflow-hidden">
        {/* Wheat field image */}
        <div
          className="pointer-events-none absolute inset-0 -z-10 bg-cover bg-center bg-no-repeat"
          style={{
            backgroundImage: "url('/images/wheat-background.png')",
          }}
        />

        {/* Light and dark overlays */}
        <div
          className={`pointer-events-none absolute inset-0 -z-10 backdrop-blur-[1px] transition-colors duration-300 ${
            theme === "dark"
              ? "bg-[#07130b]/75"
              : "bg-[#f1f7ef]/85"
          }`}
        />

        <div className="relative z-10 min-h-screen">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
