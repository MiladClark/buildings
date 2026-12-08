"use client";

import * as React from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";

interface MagneticPillProps {
  href: string;
  children: React.ReactNode;
  icon?: React.ReactNode;
  variant?: "primary" | "outline" | "light";
  className?: string;
}

/**
 * Magnetic pill CTA with Button-in-Button trailing icon circle
 * and subtle spring pull toward cursor.
 */
export function MagneticPill({
  href,
  children,
  icon,
  variant = "primary",
  className = "",
}: MagneticPillProps) {
  const ref = React.useRef<HTMLAnchorElement>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 260, damping: 22, mass: 0.4 });
  const y = useSpring(rawY, { stiffness: 260, damping: 22, mass: 0.4 });

  const handleMove = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.12;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.16;
    rawX.set(dx);
    rawY.set(dy);
  };

  const handleLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  const styles =
    variant === "primary"
      ? "bg-[var(--primary)] text-[var(--primary-foreground)] hover:brightness-105 shadow-[0_8px_30px_-10px_color-mix(in_srgb,var(--primary)_45%,transparent)]"
      : variant === "light"
        ? "bg-[#f6f4ef] text-[#141c19] hover:bg-white shadow-sm"
        : "border border-[var(--border)] bg-[var(--card)]/90 text-[var(--foreground)] hover:border-[var(--primary)]/45";

  const iconWrapStyles =
    variant === "primary"
      ? "bg-white/15 text-current"
      : variant === "light"
        ? "bg-black/8 text-[#141c19]"
        : "bg-[var(--muted)] text-[var(--primary)]";

  return (
    <motion.a
      ref={ref}
      href={href}
      style={{ x, y }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      whileTap={{ scale: 0.97 }}
      className={`group inline-flex h-12 items-center gap-3 rounded-full py-1.5 pr-5 pl-2 text-sm font-semibold transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${styles} ${className}`}
    >
      <span>{children}</span>
      {icon && (
        <span
          className={`flex size-8 shrink-0 items-center justify-center rounded-full transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:-translate-x-0.5 group-hover:scale-105 ${iconWrapStyles}`}
        >
          {icon}
        </span>
      )}
    </motion.a>
  );
}
