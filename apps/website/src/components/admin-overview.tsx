import {
  ArrowLeft,
  Building2,
  DoorOpen,
  Headphones,
  MessageSquareText,
  Receipt,
  Wallet,
} from "lucide-react";
import {
  formatPersianInt as count,
  formatTomanNumber,
  formatToman,
} from "@vahedban/ui";

import type { AdminProps } from "./admin-dashboard";
import type { AdminSection } from "./admin-shell";
import { adminDate, orderStatus, subscriptionStatus } from "./admin-display";

export function AdminOverview({
  stats,
  buildings,
  orders,
  onNavigate,
}: Pick<AdminProps, "stats" | "buildings" | "orders"> & {
  onNavigate: (section: AdminSection, queuedOnly?: boolean) => void;
}) {
  const statsList = [
    { label: "ساختمان‌ها", value: stats.totalBuildings, icon: Building2 },
    { label: "واحدهای فعال", value: stats.totalUnits, icon: DoorOpen },
    {
      label: "پیامک‌های ارسال‌شده",
      value: stats.smsSentCount,
      icon: MessageSquareText,
    },
  ] as const;
  const queues = [
    {
      section: "orders",
      label: "فیش‌های در انتظار بررسی",
      value: stats.pendingReviews,
      icon: Receipt,
    },
    {
      section: "support",
      label: "درخواست‌های باز",
      value: stats.openTickets,
      icon: Headphones,
    },
  ] as const;

  return (
    <div className="admin-overview">
      <div className="admin-overview-lead">
        <section
          className="admin-revenue"
          aria-labelledby="admin-revenue-title"
        >
          <div className="admin-revenue-art" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div className="admin-revenue-label">
            <Wallet size={19} aria-hidden="true" />
            <h2 id="admin-revenue-title">فروش تأییدشده</h2>
          </div>
          <div className="admin-revenue-amount">
            <strong>{formatTomanNumber(stats.paidRevenueRial)}</strong>
            <span>تومان</span>
          </div>
          <button
            type="button"
            className="admin-revenue-link"
            onClick={() => onNavigate("orders")}
          >
            مشاهده سفارش‌ها <ArrowLeft size={17} aria-hidden="true" />
          </button>
        </section>

        <section
          className="admin-panel admin-queue"
          aria-labelledby="admin-queue-title"
        >
          <h2 id="admin-queue-title">در انتظار اقدام</h2>
          {queues.map((item) => (
            <button
              type="button"
              className="admin-queue-row"
              key={item.section}
              onClick={() => onNavigate(item.section, true)}
            >
              <span className="admin-icon-tile">
                <item.icon size={18} aria-hidden="true" />
              </span>
              <span className="admin-queue-label">{item.label}</span>
              <strong>{count(item.value)}</strong>
              <ArrowLeft size={16} aria-hidden="true" />
            </button>
          ))}
        </section>
      </div>

      <dl className="admin-metrics">
        {statsList.map((item) => (
          <div className="admin-metric" key={item.label}>
            <span className="admin-icon-tile">
              <item.icon size={19} aria-hidden="true" />
            </span>
            <div>
              <dt>{item.label}</dt>
              <dd>{count(item.value)}</dd>
            </div>
          </div>
        ))}
      </dl>

      <div className="admin-overview-recent">
        <section
          className="admin-panel"
          aria-labelledby="admin-recent-buildings"
        >
          <header className="admin-panel-header">
            <h2 id="admin-recent-buildings">ساختمان‌های تازه</h2>
            <button
              className="admin-text-link"
              type="button"
              onClick={() => onNavigate("buildings")}
            >
              همه ساختمان‌ها <ArrowLeft size={15} aria-hidden="true" />
            </button>
          </header>
          {buildings.length ? (
            <ul className="admin-summary-list">
              {buildings.slice(0, 3).map((building) => {
                const [status, tone] = subscriptionStatus[building.subStatus];
                return (
                  <li key={building.id}>
                    <span className="admin-icon-tile">
                      <Building2 size={17} aria-hidden="true" />
                    </span>
                    <div className="admin-summary-item">
                      <strong>{building.name}</strong>
                      <span>
                        {building.city ? building.city + " · " : ""}
                        {count(building.unitCount)} واحد
                      </span>
                    </div>
                    <span className={"status " + tone}>{status}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="admin-empty">هنوز ساختمانی ثبت نشده است.</p>
          )}
        </section>

        <section className="admin-panel" aria-labelledby="admin-recent-orders">
          <header className="admin-panel-header">
            <h2 id="admin-recent-orders">آخرین سفارش‌ها</h2>
            <button
              className="admin-text-link"
              type="button"
              onClick={() => onNavigate("orders")}
            >
              همه سفارش‌ها <ArrowLeft size={15} aria-hidden="true" />
            </button>
          </header>
          {orders.length ? (
            <ul className="admin-summary-list">
              {orders.slice(0, 3).map((order) => {
                const [status, tone] = orderStatus[order.status];
                return (
                  <li key={order.id}>
                    <span className="admin-icon-tile">
                      <Receipt size={17} aria-hidden="true" />
                    </span>
                    <div className="admin-summary-item">
                      <strong>{order.buildingName}</strong>
                      <span>
                        {adminDate(order.createdAt)} ·{" "}
                        {formatToman(order.amountRial)}
                      </span>
                    </div>
                    <span className={"status " + tone}>{status}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="admin-empty admin-empty-icon">
              <Receipt size={25} strokeWidth={1.5} aria-hidden="true" />
              <p>هنوز سفارشی ثبت نشده است.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
