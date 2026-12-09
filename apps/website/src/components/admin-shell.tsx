import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowUpLeft,
  Building2,
  ChevronLeft,
  CreditCard,
  Headphones,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Receipt,
  ShieldCheck,
  X,
} from "lucide-react";
import { VahedbanLogo, toPersianDigits as fa } from "@vahedban/ui";

export const adminSections = {
  overview: {
    title: "نمای کلی",
    description: "فروش، ساختمان‌ها و کارهای در انتظار پیگیری را مرور کنید.",
    icon: LayoutDashboard,
  },
  buildings: {
    title: "ساختمان‌ها",
    description:
      "اشتراک، وضعیت دسترسی و اعتبار پیامک هر ساختمان را مدیریت کنید.",
    icon: Building2,
  },
  orders: {
    title: "سفارش‌ها و فیش‌ها",
    description:
      "سفارش‌های اشتراک و پیامک را ببینید و فیش‌های واریزی را بررسی کنید.",
    icon: Receipt,
  },
  support: {
    title: "پشتیبانی و دمو",
    description: "درخواست‌های کاربران را پیگیری کنید و به گفت‌وگوها پاسخ دهید.",
    icon: Headphones,
  },
  gateways: {
    title: "درگاه‌ها و تخفیف",
    description: "روش‌های پرداخت و کدهای تخفیف را تنظیم کنید.",
    icon: CreditCard,
  },
  sms: {
    title: "پیامک کاوه‌نگار",
    description: "اتصال پیامک و گزارش ارسال‌ها را بررسی کنید.",
    icon: MessageSquareText,
  },
} as const;

export type AdminSection = keyof typeof adminSections;

const navigation = [
  { label: "عملیات", items: ["overview", "buildings", "orders", "support"] },
  { label: "تنظیمات سامانه", items: ["gateways", "sms"] },
] as const;

export function adminHref(section: AdminSection) {
  return section === "overview" ? "/admin" : "/admin?section=" + section;
}

export function AdminShell({
  section,
  adminName,
  counts,
  onNavigate,
  onLogout,
  children,
}: {
  section: AdminSection;
  adminName: string;
  counts: Partial<Record<AdminSection, number>>;
  onNavigate: (section: AdminSection) => void;
  onLogout: () => void;
  children: ReactNode;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const workspace = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const current = adminSections[section];

  useEffect(() => {
    workspace.current?.scrollTo({ top: 0 });
  }, [section]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 861px)");
    function closeOnDesktop(event: MediaQueryListEvent) {
      if (event.matches) setDrawerOpen(false);
    }
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  function navigate(next: AdminSection, fromDrawer = false) {
    if (fromDrawer) setDrawerOpen(false);
    onNavigate(next);
    workspace.current?.scrollTo({ top: 0 });
    if (!fromDrawer) heading.current?.focus({ preventScroll: true });
  }

  function sidebar(inDrawer = false) {
    return (
      <div className="admin-sidebar-content" dir="rtl">
        <div className="admin-brand">
          <VahedbanLogo size={38} showShadow={false} />
          <div>
            <p>واحدبان</p>
            <span>مدیریت کل</span>
          </div>
        </div>
        <nav className="admin-nav" aria-label="بخش‌های مدیریت کل">
          {navigation.map((group) => (
            <div className="admin-nav-group" key={group.label}>
              <p>{group.label}</p>
              {group.items.map((id) => {
                const item = adminSections[id];
                const count = counts[id] ?? 0;
                return (
                  <Link
                    key={id}
                    href={adminHref(id)}
                    prefetch={false}
                    aria-current={id === section ? "page" : undefined}
                    className="admin-nav-link"
                    onNavigate={(event) => {
                      event.preventDefault();
                      navigate(id, inDrawer);
                    }}
                  >
                    <item.icon size={19} strokeWidth={1.8} aria-hidden="true" />
                    <span>{item.title}</span>
                    {count > 0 && (
                      <span className="admin-nav-count">{fa(count)}</span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="admin-profile">
          <span className="admin-profile-icon">
            <ShieldCheck size={18} aria-hidden="true" />
          </span>
          <div className="admin-profile-name">
            <bdi>{adminName || "مدیر کل"}</bdi>
            <span>مدیر کل سامانه</span>
          </div>
          <button
            type="button"
            className="admin-logout"
            onClick={onLogout}
            aria-label="خروج از مدیریت کل"
            title="خروج"
          >
            <LogOut size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-workspace" dir="rtl">
      <a href="#admin-main" className="admin-skip skip-link">
        رفتن به محتوای اصلی
      </a>
      <aside className="admin-sidebar" dir="ltr">
        {sidebar()}
      </aside>

      <div ref={workspace} className="admin-workspace-scroll">
        <header className="admin-topbar">
          <div className="admin-topbar-inner">
            <Dialog.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
              <Dialog.Trigger asChild>
                <button
                  type="button"
                  className="admin-button admin-menu-trigger"
                  aria-label="باز کردن منوی مدیریت"
                >
                  <Menu size={20} aria-hidden="true" />
                </button>
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="admin-drawer-overlay" />
                <Dialog.Content className="admin-drawer" dir="ltr">
                  <Dialog.Title className="sr-only">
                    منوی مدیریت کل
                  </Dialog.Title>
                  <Dialog.Description className="sr-only">
                    دسترسی به بخش‌های پنل واحدبان
                  </Dialog.Description>
                  <Dialog.Close
                    className="admin-drawer-close"
                    aria-label="بستن منوی مدیریت"
                  >
                    <X size={20} aria-hidden="true" />
                  </Dialog.Close>
                  {sidebar(true)}
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
            <div className="admin-breadcrumb" aria-label="بخش فعلی">
              <span>مدیریت کل</span>
              <ChevronLeft size={14} aria-hidden="true" />
              <span>{current.title}</span>
            </div>
            <Link href="/" className="admin-button admin-site-link">
              <span>مشاهده وب‌سایت</span>
              <ArrowUpLeft size={16} aria-hidden="true" />
            </Link>
          </div>
        </header>

        <main id="admin-main" className="admin-main" tabIndex={-1}>
          <div className="admin-page-title" data-enter>
            <h1 ref={heading} tabIndex={-1}>
              {current.title}
            </h1>
            <p>{current.description}</p>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
