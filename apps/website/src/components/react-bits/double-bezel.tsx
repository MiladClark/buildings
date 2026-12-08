"use client";

import * as React from "react";

interface DoubleBezelProps {
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  surface?: "light" | "dark";
  spotlight?: boolean;
}

/**
 * Machined Double-Bezel (Doppelrand) architectural frame with optional
 * React Bits Spotlight radial highlight strictly calibrated to emerald/stone.
 */
export function DoubleBezel({
  children,
  className = "",
  innerClassName = "",
  surface = "light",
  spotlight = true,
}: DoubleBezelProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [pos, setPos] = React.useState({ x: 0, y: 0, active: false });

  const outerStyle =
    surface === "dark"
      ? "bg-white/[0.04] ring-1 ring-white/[0.09]"
      : "bg-black/[0.03] dark:bg-white/[0.04] ring-1 ring-black/[0.06] dark:ring-white/[0.08]";

  const innerStyle =
    surface === "dark"
      ? "bg-[#151e1a] text-[#eef3ef] ring-1 ring-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
      : "bg-[var(--card)] text-[var(--foreground)] ring-1 ring-black/[0.04] dark:ring-white/[0.06] shadow-[0_1px_2px_rgba(0,0,0,0.03),inset_0_1px_0_rgba(255,255,255,0.65)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]";

  return (
    <div
      ref={ref}
      onMouseMove={
        spotlight
          ? (e) => {
              const rect = ref.current?.getBoundingClientRect();
              if (!rect) return;
              setPos({
                x: e.clientX - rect.left,
                y: e.clientY - rect.top,
                active: true,
              });
            }
          : undefined
      }
      onMouseLeave={
        spotlight ? () => setPos((p) => ({ ...p, active: false })) : undefined
      }
      className={`rounded-[1.75rem] p-1.5 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${outerStyle} ${className}`}
    >
      <div
        className={`relative h-full overflow-hidden rounded-[calc(1.75rem-0.375rem)] ${innerStyle} ${innerClassName}`}
      >
        {spotlight && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-500"
            style={{
              opacity: pos.active ? 1 : 0,
              background:
                surface === "dark"
                  ? `radial-gradient(420px circle at ${pos.x}px ${pos.y}px, rgba(123, 192, 161, 0.10), transparent 62%)`
                  : `radial-gradient(420px circle at ${pos.x}px ${pos.y}px, color-mix(in srgb, var(--primary) 7%, transparent), transparent 62%)`,
            }}
          />
        )}
        <div className="relative z-20 h-full">{children}</div>
      </div>
    </div>
  );
}
