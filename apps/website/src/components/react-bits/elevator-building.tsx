"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";

interface ElevatorBuildingProps {
  dark?: boolean;
  activeFloor: number; // 0 = bottom (طبقه ۱), 1 = طبقه ۲, 2 = طبقه ۳, 3 = top (طبقه ۴)
  onSelectFloor: (floorIndex: number) => void;
}

const GROUND_Y = 418;
const FLOOR_HEIGHT = 70;
// Floor 3 (top) -> y=88, Floor 2 -> y=158, Floor 1 -> y=228, Floor 0 -> y=298
const FLOOR_Y = [298, 228, 158, 88];

const SHAFT_X = 236;
const SHAFT_W = 80;
const CABIN_W = 58;
const CABIN_H = 54;
const CABIN_X = SHAFT_X + (SHAFT_W - CABIN_W) / 2;

const CLOUD_PATH =
  "M 6 38 H 92 C 97 38 100 34 98 29 C 96 24 91 22 86 24 C 83 11 70 3 56 5 C 45 7 38 14 35 22 C 29 19 22 20 18 25 C 11 25 4 29 4 34 C 4 36 5 38 6 38 Z";

const CLOUD_MASK_URI = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 102 42" preserveAspectRatio="none"><path d="${CLOUD_PATH}" fill="white"/></svg>`,
)}")`;

const SIDE_TREES = [
  { x: 52, h: 36, type: "pine" as const },
  { x: 74, h: 24, type: "round" as const },
  { x: 478, h: 26, type: "round" as const },
  { x: 500, h: 38, type: "pine" as const },
  { x: 520, h: 22, type: "pine" as const },
];

export function ElevatorBuilding({
  dark = false,
  activeFloor,
  onSelectFloor,
}: ElevatorBuildingProps) {
  const reduced = useReducedMotion();
  const [settledFloor, setSettledFloor] = React.useState(activeFloor);
  const [hoveredFloor, setHoveredFloor] = React.useState<number | null>(null);

  React.useEffect(() => {
    const t = window.setTimeout(() => setSettledFloor(activeFloor), 420);
    return () => window.clearTimeout(t);
  }, [activeFloor]);

  const doorsOpen = settledFloor === activeFloor;

  const cabinY = FLOOR_Y[activeFloor] + (FLOOR_HEIGHT - CABIN_H) - 4;
  const cableEndY = cabinY;

  return (
    <div className="relative mx-auto w-full max-w-[560px] select-none">
      <div className="relative aspect-[560/448] w-full">
        <svg
          viewBox="0 0 560 448"
          className="block h-full w-full overflow-visible"
          role="img"
          aria-label="ساختمان آجری با آسانسور شیشه‌ای زنده"
        >
          <defs>
            {/* Subtle modern Iranian architectural brick course pattern */}
            <pattern
              id="brick-texture"
              width="28"
              height="12"
              patternUnits="userSpaceOnUse"
            >
              <line
                x1="0"
                y1="6"
                x2="28"
                y2="6"
                stroke={dark ? "rgba(0,0,0,0.16)" : "rgba(92,28,14,0.09)"}
                strokeWidth="0.7"
              />
              <line
                x1="0"
                y1="12"
                x2="28"
                y2="12"
                stroke={dark ? "rgba(0,0,0,0.16)" : "rgba(92,28,14,0.09)"}
                strokeWidth="0.7"
              />
              <line
                x1="14"
                y1="0"
                x2="14"
                y2="6"
                stroke={dark ? "rgba(0,0,0,0.13)" : "rgba(92,28,14,0.07)"}
                strokeWidth="0.7"
              />
              <line
                x1="28"
                y1="6"
                x2="28"
                y2="12"
                stroke={dark ? "rgba(0,0,0,0.13)" : "rgba(92,28,14,0.07)"}
                strokeWidth="0.7"
              />
            </pattern>

            {/* Warm brick facade linear gradient */}
            <linearGradient id="brick-main" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={dark ? "#a44b35" : "#d96d4c"} />
              <stop offset="100%" stopColor={dark ? "#873b28" : "#c6593b"} />
            </linearGradient>

            <linearGradient id="brick-shade" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={dark ? "#7f3625" : "#b54e33"} />
              <stop offset="100%" stopColor={dark ? "#692b1c" : "#9e4129"} />
            </linearGradient>

            {/* Lit warm amber interior window gradient */}
            <linearGradient id="win-lit" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#fff4b8" />
              <stop offset="60%" stopColor="#fde07a" />
              <stop offset="100%" stopColor="#f5be58" />
            </linearGradient>

            {/* Unlit sleek architectural glass window gradient */}
            <linearGradient id="win-off" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={dark ? "#26353b" : "#30444c"} />
              <stop offset="100%" stopColor={dark ? "#1b262b" : "#223239"} />
            </linearGradient>

            {/* Subtle glass sheen gradient for elevator shaft */}
            <linearGradient id="shaft-glass" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop
                offset="0%"
                stopColor={dark ? "#9fd0ee" : "#ffffff"}
                stopOpacity={dark ? "0.14" : "0.46"}
              />
              <stop
                offset="50%"
                stopColor={dark ? "#679fc2" : "#cde3ee"}
                stopOpacity={dark ? "0.06" : "0.20"}
              />
              <stop
                offset="100%"
                stopColor={dark ? "#9fd0ee" : "#ffffff"}
                stopOpacity={dark ? "0.10" : "0.34"}
              />
            </linearGradient>

            {/* Warm cabin interior glow */}
            <radialGradient id="cabin-glow" cx="50%" cy="20%" r="75%">
              <stop offset="0%" stopColor="#fef08a" stopOpacity="0.94" />
              <stop offset="65%" stopColor="#f5cf72" stopOpacity="0.40" />
              <stop offset="100%" stopColor="#26745d" stopOpacity="0.16" />
            </radialGradient>

            {/* Soft warm window glow */}
            <filter
              id="win-soft-glow"
              x="-25%"
              y="-25%"
              width="150%"
              height="150%"
            >
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle ambient stars in dark mode */}
          {dark && (
            <g aria-hidden="true">
              {[
                { cx: 74, cy: 48, r: 1.4 },
                { cx: 472, cy: 46, r: 1.5 },
                { cx: 516, cy: 112, r: 1.2 },
                { cx: 42, cy: 128, r: 1.2 },
              ].map((s, i) => (
                <circle
                  key={i}
                  cx={s.cx}
                  cy={s.cy}
                  r={s.r}
                  fill="#dbeaf5"
                  opacity={0.55}
                />
              ))}
            </g>
          )}

          {/* Subtle background neighbor silhouettes */}
          <rect
            x="70"
            y="220"
            width="46"
            height={GROUND_Y - 220}
            rx="3"
            fill={dark ? "#1b2623" : "#dce5e7"}
            style={{ transition: "fill 450ms ease" }}
          />
          <rect
            x="436"
            y="250"
            width="48"
            height={GROUND_Y - 250}
            rx="3"
            fill={dark ? "#1b2623" : "#dce5e7"}
            style={{ transition: "fill 450ms ease" }}
          />

          {/* Rooftop Elevator Overrun & Architectural Brick Parapet */}
          <g>
            {/* Elevator machine house */}
            <rect
              x={SHAFT_X - 4}
              y="42"
              width={SHAFT_W + 8}
              height="38"
              rx="4"
              fill="#233138"
            />
            <rect
              x={SHAFT_X + SHAFT_W - 14}
              y="42"
              width="18"
              height="38"
              rx="3"
              fill="#1a252a"
            />
            {/* Pulley glass slot */}
            <rect
              x={SHAFT_X + 14}
              y="52"
              width={SHAFT_W - 28}
              height="14"
              rx="3"
              fill="#121c20"
            />
            <motion.circle
              cx={SHAFT_X + SHAFT_W / 2}
              cy="59"
              r="5"
              fill="none"
              stroke="#7bc0a1"
              strokeWidth="1.5"
              strokeDasharray="3 2"
              animate={{ rotate: activeFloor * 140 }}
              style={{
                transformOrigin: `${SHAFT_X + SHAFT_W / 2}px 59px`,
              }}
              transition={{ type: "spring", stiffness: 100, damping: 20 }}
            />

            {/* Architectural brick parapet + crisp charcoal roof coping */}
            <rect
              x="104"
              y="78"
              width="344"
              height="10"
              rx="2.5"
              fill="#233138"
            />
            {/* Minimalist rooftop pergola on right */}
            <rect x="358" y="64" width="66" height="4" rx="2" fill="#233138" />
            <rect x="366" y="68" width="3" height="10" fill="#233138" />
            <rect x="412" y="68" width="3" height="10" fill="#233138" />
          </g>

          {/* === MAIN CONTEMPORARY BRICK FACADE === */}
          {/* Left Brick Wing */}
          <rect
            x="108"
            y="88"
            width={SHAFT_X - 108}
            height={GROUND_Y - 88}
            fill="url(#brick-main)"
          />
          <rect
            x="108"
            y="88"
            width={SHAFT_X - 108}
            height={GROUND_Y - 88}
            fill="url(#brick-texture)"
          />
          {/* Subtle architectural left edge highlight */}
          <rect
            x="108"
            y="88"
            width="6"
            height={GROUND_Y - 88}
            fill="rgba(255,235,220,0.12)"
          />

          {/* Right Brick Wing + Deeper Shaded Side */}
          <rect
            x={SHAFT_X + SHAFT_W}
            y="88"
            width={444 - (SHAFT_X + SHAFT_W)}
            height={GROUND_Y - 88}
            fill="url(#brick-main)"
          />
          <rect
            x="422"
            y="88"
            width="22"
            height={GROUND_Y - 88}
            fill="url(#brick-shade)"
          />
          <rect
            x={SHAFT_X + SHAFT_W}
            y="88"
            width={444 - (SHAFT_X + SHAFT_W)}
            height={GROUND_Y - 88}
            fill="url(#brick-texture)"
          />

          {/* 4 Interactive Floors — Sleek Frameless Rectangular Windows, Zero Numbers */}
          {[0, 1, 2, 3].map((floorIdx) => {
            const y = FLOOR_Y[floorIdx];
            const isActive = activeFloor === floorIdx;
            const isHovered = hoveredFloor === floorIdx;
            const isLit = isActive || isHovered;

            return (
              <g
                key={floorIdx}
                onClick={() => onSelectFloor(floorIdx)}
                onMouseEnter={() => {
                  setHoveredFloor(floorIdx);
                  onSelectFloor(floorIdx);
                }}
                onMouseLeave={() => setHoveredFloor(null)}
                className="cursor-pointer"
              >
                {/* Invisible interactive hit zone across entire floor */}
                <rect
                  x="108"
                  y={y}
                  width="336"
                  height={FLOOR_HEIGHT}
                  fill="transparent"
                />

                {/* Refined horizontal architectural stone/concrete stringcourse between floors */}
                <rect
                  x="108"
                  y={y + FLOOR_HEIGHT - 3}
                  width={SHAFT_X - 108}
                  height="3"
                  fill={dark ? "rgba(25, 36, 39, 0.55)" : "rgba(35, 49, 56, 0.22)"}
                />
                <rect
                  x={SHAFT_X + SHAFT_W}
                  y={y + FLOOR_HEIGHT - 3}
                  width={444 - (SHAFT_X + SHAFT_W)}
                  height="3"
                  fill={dark ? "rgba(25, 36, 39, 0.55)" : "rgba(35, 49, 56, 0.22)"}
                />

                {/* === LEFT WING: 3 sleek frameless tall rectangular windows === */}
                {[
                  { x: 124, w: 30, delay: 40 },
                  { x: 162, w: 30, delay: 110 },
                  { x: 200, w: 22, delay: 170 },
                ].map((win, wIdx) => (
                  <g key={wIdx}>
                    <rect
                      x={win.x}
                      y={y + 14}
                      width={win.w}
                      height="42"
                      rx="2"
                      fill={isLit ? "url(#win-lit)" : "url(#win-off)"}
                      filter={isLit ? "url(#win-soft-glow)" : undefined}
                      style={{
                        transition: `fill 360ms ease ${win.delay}ms`,
                      }}
                    />
                    {/* Crisp glass diagonal reflection when unlit */}
                    {!isLit && (
                      <polygon
                        points={`${win.x},${y + 34} ${win.x + win.w},${y + 18} ${win.x + win.w},${y + 26} ${win.x},${y + 42}`}
                        fill="rgba(195, 228, 248, 0.14)"
                      />
                    )}
                    {/* Subtle warm architectural sill bar under window */}
                    <rect
                      x={win.x - 1}
                      y={y + 56}
                      width={win.w + 2}
                      height="2.5"
                      rx="1"
                      fill={
                        isLit
                          ? "rgba(255, 240, 180, 0.55)"
                          : "rgba(35, 49, 56, 0.45)"
                      }
                      style={{ transition: "fill 320ms ease" }}
                    />
                  </g>
                ))}

                {/* === RIGHT WING: Wide panoramic living rectangle + tall side rectangle === */}
                {[
                  { x: 332, w: 46, delay: 75 },
                  { x: 386, w: 24, delay: 155 },
                ].map((win, wIdx) => (
                  <g key={wIdx}>
                    <rect
                      x={win.x}
                      y={y + 14}
                      width={win.w}
                      height="42"
                      rx="2"
                      fill={isLit ? "url(#win-lit)" : "url(#win-off)"}
                      filter={isLit ? "url(#win-soft-glow)" : undefined}
                      style={{
                        transition: `fill 360ms ease ${win.delay}ms`,
                      }}
                    />
                    {!isLit && (
                      <polygon
                        points={`${win.x},${y + 36} ${win.x + win.w},${y + 18} ${win.x + win.w},${y + 27} ${win.x},${y + 45}`}
                        fill="rgba(195, 228, 248, 0.14)"
                      />
                    )}
                    <rect
                      x={win.x - 1}
                      y={y + 56}
                      width={win.w + 2}
                      height="2.5"
                      rx="1"
                      fill={
                        isLit
                          ? "rgba(255, 240, 180, 0.55)"
                          : "rgba(35, 49, 56, 0.45)"
                      }
                      style={{ transition: "fill 320ms ease" }}
                    />
                  </g>
                ))}
              </g>
            );
          })}

          {/* Ground Floor Architectural Plinth & Recessed Glass Lobby (y=368..418) */}
          <g>
            <rect
              x="108"
              y="368"
              width={SHAFT_X - 108}
              height={GROUND_Y - 368}
              fill="#233138"
            />
            <rect
              x={SHAFT_X + SHAFT_W}
              y="368"
              width={444 - (SHAFT_X + SHAFT_W)}
              height={GROUND_Y - 368}
              fill="#233138"
            />
            {/* Brick entrance pillar accent */}
            <rect
              x="108"
              y="368"
              width="14"
              height={GROUND_Y - 368}
              fill="url(#brick-shade)"
            />
            <rect
              x="422"
              y="368"
              width="22"
              height={GROUND_Y - 368}
              fill="url(#brick-shade)"
            />

            {/* Clean frameless rectangular lobby glass doors */}
            <rect
              x="136"
              y="378"
              width="76"
              height="40"
              rx="2"
              fill={dark ? "url(#win-lit)" : "#8ab8cb"}
              fillOpacity={dark ? 0.72 : 0.48}
            />
            <line
              x1="174"
              y1="378"
              x2="174"
              y2="418"
              stroke="#1a252a"
              strokeWidth="1.5"
            />
            {/* Sleek dark entry canopy */}
            <rect x="130" y="372" width="88" height="4" rx="1.5" fill="#e06246" />

            {/* Right lobby frameless glass */}
            <rect
              x="332"
              y="380"
              width="78"
              height="26"
              rx="2"
              fill={dark ? "url(#win-lit)" : "#8ab8cb"}
              fillOpacity={dark ? 0.62 : 0.42}
            />
          </g>

          {/* === PANORAMIC GLASS ELEVATOR SHAFT === */}
          <g>
            {/* Deep shaft interior cavity */}
            <rect
              x={SHAFT_X}
              y="80"
              width={SHAFT_W}
              height={GROUND_Y - 80}
              fill={dark ? "#101816" : "#1b272d"}
            />

            {/* Vertical guide rails */}
            <line
              x1={SHAFT_X + 10}
              y1="82"
              x2={SHAFT_X + 10}
              y2={GROUND_Y}
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="1.5"
            />
            <line
              x1={SHAFT_X + SHAFT_W - 10}
              y1="82"
              x2={SHAFT_X + SHAFT_W - 10}
              y2={GROUND_Y}
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="1.5"
            />

            {/* Floor landing markers inside shaft */}
            {FLOOR_Y.map((fy, idx) => (
              <line
                key={idx}
                x1={SHAFT_X + 2}
                y1={fy + FLOOR_HEIGHT - 1}
                x2={SHAFT_X + SHAFT_W - 2}
                y2={fy + FLOOR_HEIGHT - 1}
                stroke={
                  activeFloor === idx
                    ? "rgba(123, 192, 161, 0.6)"
                    : "rgba(255, 255, 255, 0.08)"
                }
                strokeWidth="1.5"
              />
            ))}

            {/* Dynamic Steel Suspension Cables */}
            <motion.line
              x1={SHAFT_X + SHAFT_W / 2 - 6}
              y1="66"
              x2={SHAFT_X + SHAFT_W / 2 - 6}
              animate={{ y2: cableEndY }}
              transition={
                reduced
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 115, damping: 21, mass: 1.05 }
              }
              stroke="rgba(205, 224, 218, 0.45)"
              strokeWidth="1.2"
            />
            <motion.line
              x1={SHAFT_X + SHAFT_W / 2 + 6}
              y1="66"
              x2={SHAFT_X + SHAFT_W / 2 + 6}
              animate={{ y2: cableEndY }}
              transition={
                reduced
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 115, damping: 21, mass: 1.05 }
              }
              stroke="rgba(205, 224, 218, 0.45)"
              strokeWidth="1.2"
            />

            {/* Moving Panoramic Glass Elevator Cabin */}
            <motion.g
              initial={false}
              animate={{ y: cabinY }}
              transition={
                reduced
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 115, damping: 21, mass: 1.05 }
              }
            >
              <rect
                x={CABIN_X + 6}
                y="-3"
                width={CABIN_W - 12}
                height="5"
                rx="2"
                fill="#7bc0a1"
              />
              <rect
                x={CABIN_X}
                y="0"
                width={CABIN_W}
                height={CABIN_H}
                rx="6"
                fill="#26745d"
                stroke="#7bc0a1"
                strokeWidth="1.2"
              />
              <rect
                x={CABIN_X + 5}
                y="6"
                width={CABIN_W - 10}
                height={CABIN_H - 12}
                rx="3.5"
                fill="url(#cabin-glow)"
              />
              <rect
                x={CABIN_X + 14}
                y="8"
                width={CABIN_W - 28}
                height="2.5"
                rx="1.2"
                fill="#ffffff"
                opacity="0.9"
              />
              {/* Sliding frosted glass doors */}
              <motion.rect
                x={CABIN_X + 5}
                y="6"
                height={CABIN_H - 12}
                rx="2"
                fill="rgba(22, 36, 32, 0.40)"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="0.8"
                animate={{ width: doorsOpen ? 10 : (CABIN_W - 10) / 2 }}
                transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
              />
              <motion.rect
                y="6"
                height={CABIN_H - 12}
                rx="2"
                fill="rgba(22, 36, 32, 0.40)"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="0.8"
                animate={{
                  x: doorsOpen
                    ? CABIN_X + CABIN_W - 15
                    : CABIN_X + CABIN_W / 2,
                  width: doorsOpen ? 10 : (CABIN_W - 10) / 2,
                }}
                transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
              />
              <rect
                x={CABIN_X + 4}
                y={CABIN_H - 3}
                width={CABIN_W - 8}
                height="4"
                rx="1.5"
                fill="#e06246"
              />
            </motion.g>

            {/* Front Panoramic Glass Shaft Overlay + Diagonal Reflections */}
            <rect
              x={SHAFT_X}
              y="80"
              width={SHAFT_W}
              height={GROUND_Y - 80}
              fill="url(#shaft-glass)"
              pointerEvents="none"
            />
            <polygon
              points={`${SHAFT_X + 2},156 ${SHAFT_X + SHAFT_W - 2},108 ${SHAFT_X + SHAFT_W - 2},134 ${SHAFT_X + 2},182`}
              fill="rgba(255,255,255,0.11)"
              pointerEvents="none"
            />
            <polygon
              points={`${SHAFT_X + 2},290 ${SHAFT_X + SHAFT_W - 2},242 ${SHAFT_X + SHAFT_W - 2},258 ${SHAFT_X + 2},306`}
              fill="rgba(255,255,255,0.08)"
              pointerEvents="none"
            />
            {/* Steel shaft frame */}
            <rect
              x={SHAFT_X}
              y="80"
              width={SHAFT_W}
              height={GROUND_Y - 80}
              fill="none"
              stroke={dark ? "rgba(180,215,202,0.25)" : "#233138"}
              strokeWidth="2.5"
              pointerEvents="none"
            />
          </g>

          {/* Grounded Cypress & Rounded Trees */}
          <g>
            {SIDE_TREES.map((t, idx) =>
              t.type === "pine" ? (
                <polygon
                  key={idx}
                  points={`${t.x},${GROUND_Y - t.h} ${t.x - t.h * 0.3},${GROUND_Y} ${t.x + t.h * 0.3},${GROUND_Y}`}
                  className="fill-[#25363b] dark:fill-[#49695d]"
                />
              ) : (
                <g key={idx}>
                  <rect
                    x={t.x - 1.5}
                    y={GROUND_Y - t.h * 0.4}
                    width={3}
                    height={t.h * 0.4}
                    className="fill-[#25363b] dark:fill-[#49695d]"
                  />
                  <circle
                    cx={t.x}
                    cy={GROUND_Y - t.h * 0.62}
                    r={t.h * 0.38}
                    className="fill-[#2b745d] dark:fill-[#639d85]"
                  />
                </g>
              ),
            )}
          </g>

          {/* Crisp Architectural Ground Baseline */}
          <line
            x1="24"
            y1={GROUND_Y}
            x2="536"
            y2={GROUND_Y}
            strokeWidth="2.5"
            strokeLinecap="round"
            className="stroke-[#26353c] dark:stroke-[#587066]"
          />
        </svg>

        {/* Soft Sky-Blue Frosted Glassmorphism Clouds */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 overflow-visible"
        >
          {[
            { id: "ec1", left: "3%", top: "6%", width: "17%", drift: 18, duration: 17 },
            { id: "ec2", left: "77%", top: "4%", width: "15.5%", drift: -16, duration: 20 },
          ].map((cloud) => (
            <motion.div
              key={cloud.id}
              animate={reduced ? undefined : { x: [0, cloud.drift, 0] }}
              transition={{
                duration: cloud.duration,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              style={{ left: cloud.left, top: cloud.top, width: cloud.width }}
              className="absolute aspect-[102/42] will-change-transform"
            >
              <div
                style={{
                  WebkitMaskImage: CLOUD_MASK_URI,
                  maskImage: CLOUD_MASK_URI,
                  WebkitMaskSize: "100% 100%",
                  maskSize: "100% 100%",
                  WebkitMaskRepeat: "no-repeat",
                  maskRepeat: "no-repeat",
                  backdropFilter: dark
                    ? "blur(12px) brightness(1.15) saturate(150%)"
                    : "blur(10px) saturate(145%)",
                  WebkitBackdropFilter: dark
                    ? "blur(12px) brightness(1.15) saturate(150%)"
                    : "blur(10px) saturate(145%)",
                  background: dark
                    ? "linear-gradient(180deg, rgba(125, 194, 240, 0.24) 0%, rgba(78, 148, 204, 0.09) 100%)"
                    : "linear-gradient(180deg, rgba(168, 217, 248, 0.72) 0%, rgba(122, 190, 236, 0.44) 100%)",
                  transition: "background 500ms ease",
                }}
                className="h-full w-full"
              />
              <svg
                viewBox="0 0 102 42"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <defs>
                  <linearGradient
                    id={`el-cloud-rim-${cloud.id}`}
                    x1="0%"
                    y1="0%"
                    x2="0%"
                    y2="100%"
                  >
                    <stop
                      offset="0%"
                      stopColor={
                        dark
                          ? "rgba(180, 226, 255, 0.36)"
                          : "rgba(235, 248, 255, 0.92)"
                      }
                    />
                    <stop
                      offset="100%"
                      stopColor={
                        dark
                          ? "rgba(120, 185, 235, 0.08)"
                          : "rgba(155, 212, 248, 0.35)"
                      }
                    />
                  </linearGradient>
                </defs>
                <path
                  d={CLOUD_PATH}
                  fill="none"
                  stroke={`url(#el-cloud-rim-${cloud.id})`}
                  strokeWidth="1.2"
                />
              </svg>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
