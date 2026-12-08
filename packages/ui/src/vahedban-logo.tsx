"use client";

import * as React from "react";

export interface VahedbanLogoProps {
  size?: number;
  showShadow?: boolean;
  className?: string;
}

/**
 * Official Vahedban Tilted Two-Pane Brick Window Logo.
 * Exact tilt matches the signature brick button: rotate(353deg) skewX(4deg).
 * Self-contained CSS keyframes inside SVG animate organic warm interior window lights.
 */
export function VahedbanLogo({
  size = 38,
  showShadow = true,
  className = "",
}: VahedbanLogoProps) {
  const uid = React.useId().replace(/:/g, "");
  const depthOffset = Math.max(2, Math.round(size * 0.045));
  const radius = Math.max(7, Math.round(size * 0.22));

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center select-none ${className}`}
      style={{
        width: size,
        height: size,
        transform: "rotate(353deg) skewX(4deg)",
      }}
      aria-label="لوگوی واحدبان"
    >
      {/* 3D Extruded Brick Depth Base + Layered Shadow */}
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: `${radius}px`,
          background: "#123b2e",
          transform: `translate(${-depthOffset}px, ${depthOffset}px)`,
          boxShadow: showShadow
            ? `${-Math.max(2, Math.round(size * 0.035))}px ${Math.max(2, Math.round(size * 0.035))}px 0 0 rgba(38, 116, 93, 0.34), ${-Math.max(4, Math.round(size * 0.075))}px ${Math.max(4, Math.round(size * 0.075))}px ${Math.max(4, Math.round(size * 0.07))}px 0 rgba(38, 116, 93, 0.16)`
            : undefined,
        }}
      />

      {/* Sculpted Brick Window Emblem */}
      <svg
        viewBox="0 0 120 120"
        width={size}
        height={size}
        className="relative z-10 block h-full w-full overflow-visible"
      >
        <defs>
          <style>{`
            @keyframes vb-pane-l-${uid} {
              0%, 100% { opacity: 0.16; }
              6% { opacity: 0.94; }
              10% { opacity: 0.44; }
              14% { opacity: 1; }
              38% { opacity: 0.96; }
              48% { opacity: 0.92; }
              54% { opacity: 0.2; }
              58% { opacity: 0.86; }
              64% { opacity: 0.14; }
            }
            @keyframes vb-pane-r-${uid} {
              0%, 100% { opacity: 0.95; }
              24% { opacity: 0.9; }
              30% { opacity: 0.18; }
              34% { opacity: 0.78; }
              40% { opacity: 0.12; }
              68% { opacity: 0.15; }
              73% { opacity: 0.9; }
              77% { opacity: 0.42; }
              82% { opacity: 1; }
            }
            .vb-pl-${uid} {
              animation: vb-pane-l-${uid} 5.4s ease-in-out infinite;
            }
            .vb-pr-${uid} {
              animation: vb-pane-r-${uid} 6.2s ease-in-out infinite;
            }
            @media (prefers-reduced-motion: reduce) {
              .vb-pl-${uid}, .vb-pr-${uid} {
                animation: none;
                opacity: 0.95;
              }
            }
          `}</style>

          <linearGradient id={`shell-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#338c71" />
            <stop offset="100%" stopColor="#1f5f4b" />
          </linearGradient>

          <linearGradient id={`lit-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fff8cc" />
            <stop offset="55%" stopColor="#fde07a" />
            <stop offset="100%" stopColor="#f3b649" />
          </linearGradient>

          <linearGradient id={`off-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#24353c" />
            <stop offset="100%" stopColor="#162227" />
          </linearGradient>

          <filter
            id={`glow-${uid}`}
            x="-35%"
            y="-35%"
            width="170%"
            height="170%"
          >
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Outer Brick Frame */}
        <rect
          x="2"
          y="2"
          width="116"
          height="116"
          rx="26"
          fill={`url(#shell-${uid})`}
        />
        <rect
          x="3.5"
          y="3.5"
          width="113"
          height="113"
          rx="24.5"
          fill="none"
          stroke="rgba(255, 246, 241, 0.38)"
          strokeWidth="2"
        />

        {/* Recessed Window Cavity */}
        <rect x="18" y="18" width="84" height="78" rx="14" fill="#1b292f" />

        {/* Left Glass Pane */}
        <rect
          x="24"
          y="24"
          width="33"
          height="66"
          rx="8"
          fill={`url(#off-${uid})`}
        />
        <rect
          x="24"
          y="24"
          width="33"
          height="66"
          rx="8"
          fill={`url(#lit-${uid})`}
          filter={`url(#glow-${uid})`}
          className={`vb-pl-${uid}`}
        />
        <polygon
          points="24,62 57,36 57,48 24,74"
          fill="rgba(255,255,255,0.16)"
        />

        {/* Right Glass Pane */}
        <rect
          x="63"
          y="24"
          width="33"
          height="66"
          rx="8"
          fill={`url(#off-${uid})`}
        />
        <rect
          x="63"
          y="24"
          width="33"
          height="66"
          rx="8"
          fill={`url(#lit-${uid})`}
          filter={`url(#glow-${uid})`}
          className={`vb-pr-${uid}`}
        />
        <polygon
          points="63,68 96,42 96,54 63,80"
          fill="rgba(255,255,255,0.16)"
        />

        {/* Center Mullion */}
        <rect x="58.5" y="22" width="3" height="70" rx="1.5" fill="#283a42" />

        {/* Window Sill */}
        <rect x="14" y="96" width="92" height="7.5" rx="3.75" fill="#b7e4d3" />
        <rect
          x="18"
          y="103.5"
          width="84"
          height="2.5"
          rx="1.25"
          fill="rgba(0, 0, 0, 0.24)"
        />
      </svg>
    </span>
  );
}
