"use client";

import * as React from "react";

interface GlareHoverProps {
  children: React.ReactNode;
  className?: string;
  glareColor?: string;
  glareOpacity?: number;
}

/**
 * React Bits-style GlareHover: diagonal specular light sweep across
 * architectural photography and product frames on pointer hover.
 */
export function GlareHover({
  children,
  className = "",
  glareColor = "rgba(255, 255, 255, 0.32)",
  glareOpacity = 1,
}: GlareHoverProps) {
  const [hovered, setHovered] = React.useState(false);

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`relative overflow-hidden ${className}`}
    >
      {children}
      <span
        aria-hidden="true"
        style={{
          background: `linear-gradient(115deg, transparent 35%, ${glareColor} 50%, transparent 65%)`,
          opacity: hovered ? glareOpacity : 0,
          transform: hovered
            ? "translateX(-115%) skewX(-18deg)"
            : "translateX(115%) skewX(-18deg)",
          transition:
            "transform 850ms cubic-bezier(0.32, 0.72, 0, 1), opacity 400ms ease",
        }}
        className="pointer-events-none absolute inset-0 z-20 will-change-transform"
      />
    </div>
  );
}
