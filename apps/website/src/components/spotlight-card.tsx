"use client";

import * as React from "react";
import * as Popover from "@radix-ui/react-popover";
import { HelpCircle } from "lucide-react";

/**
 * Subtle tactile spotlight surface inspired by @react-bits SpotlightCard,
 * calibrated strictly to Vahedban emerald/neutral tokens (no neon or purple glow).
 */
export function SpotlightCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [pos, setPos] = React.useState({ x: 0, y: 0, active: false });

  return (
    <div
      ref={ref}
      onMouseMove={(e) => {
        const rect = ref.current?.getBoundingClientRect();
        if (!rect) return;
        setPos({
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
          active: true,
        });
      }}
      onMouseLeave={() => setPos((p) => ({ ...p, active: false }))}
      className={`relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] transition-colors duration-200 hover:border-[var(--primary)]/35 ${className}`}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: pos.active ? 1 : 0,
          background: `radial-gradient(360px circle at ${pos.x}px ${pos.y}px, color-mix(in srgb, var(--primary) 7%, transparent), transparent 65%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

/**
 * Inline `?` helper popover so section titles remain crisp and short
 * while detailed explanations stay one click away.
 */
export function HelpTip({
  title,
  body,
}: {
  title: string;
  body: string;
}) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={`توضیح درباره ${title}`}
          className="inline-flex size-5 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--muted)]/60 text-[var(--muted-foreground)] transition-colors hover:border-[var(--primary)]/40 hover:text-[var(--primary)]"
        >
          <HelpCircle className="size-3.5" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={8}
          align="start"
          dir="rtl"
          className="z-50 w-72 rounded-xl border border-[var(--border)] bg-[var(--card)] p-3.5 text-right shadow-lg"
        >
          <p className="text-xs font-bold text-[var(--foreground)]">{title}</p>
          <p className="mt-1.5 text-xs leading-6 text-[var(--muted-foreground)]">
            {body}
          </p>
          <Popover.Arrow className="fill-[var(--border)]" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
