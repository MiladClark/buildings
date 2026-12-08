"use client";

import * as React from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useMotionValueEvent,
} from "framer-motion";

interface BuildingSpec {
  id: string;
  x: number;
  width: number;
  height: number;
  bodyColor: string;
  shadeColor: string;
  shadeWidth: number;
  windowColor: string;
  litColor: string;
  delay: number;
  layer: "back" | "mid" | "front";
  roof?: "flat" | "stepped" | "slanted" | "antenna" | "terrace";
  windowStyle: "bands" | "grid" | "stripes" | "arched" | "glass";
  cols?: number;
  rows?: number;
}

const GROUND_Y = 336;

const BUILDINGS: BuildingSpec[] = [
  // Back layer
  {
    id: "bahar",
    x: 92,
    width: 78,
    height: 158,
    bodyColor: "#cfd8da",
    shadeColor: "#b8c5c8",
    shadeWidth: 16,
    windowColor: "#8fa1a7",
    litColor: "#fde68a",
    delay: 0.14,
    layer: "back",
    roof: "flat",
    windowStyle: "grid",
    cols: 3,
    rows: 6,
  },
  {
    id: "afra",
    x: 176,
    width: 76,
    height: 224,
    bodyColor: "#26353c",
    shadeColor: "#1d292f",
    shadeWidth: 18,
    windowColor: "#e06246",
    litColor: "#fcd34d",
    delay: 0.22,
    layer: "back",
    roof: "antenna",
    windowStyle: "stripes",
  },
  {
    id: "negin",
    x: 378,
    width: 98,
    height: 256,
    bodyColor: "#e06246",
    shadeColor: "#c94f35",
    shadeWidth: 22,
    windowColor: "#26353c",
    litColor: "#fef08a",
    delay: 0.08,
    layer: "back",
    roof: "stepped",
    windowStyle: "bands",
    rows: 8,
  },
  {
    id: "arghavan",
    x: 616,
    width: 94,
    height: 236,
    bodyColor: "#233138",
    shadeColor: "#1a252a",
    shadeWidth: 22,
    windowColor: "#3d515b",
    litColor: "#fde68a",
    delay: 0.18,
    layer: "back",
    roof: "flat",
    windowStyle: "glass",
    cols: 4,
    rows: 7,
  },
  {
    id: "parsian",
    x: 752,
    width: 82,
    height: 196,
    bodyColor: "#2e4047",
    shadeColor: "#223036",
    shadeWidth: 18,
    windowColor: "#e8eff0",
    litColor: "#fde68a",
    delay: 0.28,
    layer: "back",
    roof: "slanted",
    windowStyle: "grid",
    cols: 3,
    rows: 6,
  },

  // Mid & Front layer
  {
    id: "sarv",
    x: 130,
    width: 88,
    height: 118,
    bodyColor: "#ecb996",
    shadeColor: "#d9a07b",
    shadeWidth: 18,
    windowColor: "#2d3e44",
    litColor: "#fef3c7",
    delay: 0.34,
    layer: "front",
    roof: "terrace",
    windowStyle: "arched",
    cols: 3,
    rows: 3,
  },
  {
    id: "vahedban",
    x: 266,
    width: 102,
    height: 164,
    bodyColor: "#26745d",
    shadeColor: "#1d5b48",
    shadeWidth: 22,
    windowColor: "#d7eee5",
    litColor: "#fef08a",
    delay: 0.26,
    layer: "mid",
    roof: "terrace",
    windowStyle: "grid",
    cols: 4,
    rows: 5,
  },
  {
    id: "sepehr",
    x: 454,
    width: 96,
    height: 138,
    bodyColor: "#dde4e4",
    shadeColor: "#c3cfcf",
    shadeWidth: 20,
    windowColor: "#465a62",
    litColor: "#fde68a",
    delay: 0.38,
    layer: "front",
    roof: "flat",
    windowStyle: "grid",
    cols: 4,
    rows: 4,
  },
  {
    id: "yas",
    x: 564,
    width: 126,
    height: 124,
    bodyColor: "#e46b4f",
    shadeColor: "#cb5439",
    shadeWidth: 24,
    windowColor: "#26353c",
    litColor: "#fef08a",
    delay: 0.44,
    layer: "front",
    roof: "terrace",
    windowStyle: "bands",
    rows: 4,
  },
  {
    id: "narenj",
    x: 704,
    width: 78,
    height: 104,
    bodyColor: "#eab793",
    shadeColor: "#d69d78",
    shadeWidth: 16,
    windowColor: "#2b3b42",
    litColor: "#fef3c7",
    delay: 0.5,
    layer: "front",
    roof: "flat",
    windowStyle: "arched",
    cols: 3,
    rows: 3,
  },
];

const TREES = [
  { x: 64, h: 32, type: "pine" as const, delay: 0.52 },
  { x: 80, h: 22, type: "round" as const, delay: 0.56 },
  { x: 118, h: 24, type: "pine" as const, delay: 0.58 },
  { x: 230, h: 30, type: "pine" as const, delay: 0.6 },
  { x: 248, h: 20, type: "round" as const, delay: 0.62 },
  { x: 374, h: 26, type: "pine" as const, delay: 0.64 },
  { x: 554, h: 28, type: "round" as const, delay: 0.66 },
  { x: 696, h: 26, type: "pine" as const, delay: 0.68 },
  { x: 846, h: 34, type: "pine" as const, delay: 0.7 },
  { x: 866, h: 24, type: "round" as const, delay: 0.72 },
  { x: 886, h: 18, type: "pine" as const, delay: 0.74 },
];

// Flat-bottomed geometric cloud silhouette used both for CSS glassmorphism mask & subtle glass rim
const CLOUD_PATH =
  "M 6 38 H 92 C 97 38 100 34 98 29 C 96 24 91 22 86 24 C 83 11 70 3 56 5 C 45 7 38 14 35 22 C 29 19 22 20 18 25 C 11 25 4 29 4 34 C 4 36 5 38 6 38 Z";

const CLOUD_MASK_URI = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 102 42" preserveAspectRatio="none"><path d="${CLOUD_PATH}" fill="white"/></svg>`,
)}")`;

// Exact original cloud positions converted cleanly to % of the 960x364 stage
const GLASS_CLOUDS = [
  { id: "c1", left: "5.9%", top: "12.1%", width: "11.2%", drift: 26, duration: 16 },
  { id: "c2", left: "27.1%", top: "7%", width: "8.3%", drift: -22, duration: 20 },
  { id: "c3", left: "49.8%", top: "10.6%", width: "9.8%", drift: 30, duration: 18 },
  { id: "c4", left: "72.3%", top: "6.9%", width: "10.6%", drift: -26, duration: 22 },
  { id: "c5", left: "84.2%", top: "26.1%", width: "6.6%", drift: 18, duration: 15 },
];

const STARS = [
  { cx: 148, cy: 52, r: 1.5, delay: 0.1 },
  { cx: 245, cy: 86, r: 1.2, delay: 0.25 },
  { cx: 430, cy: 40, r: 1.6, delay: 0.18 },
  { cx: 590, cy: 76, r: 1.3, delay: 0.32 },
  { cx: 792, cy: 38, r: 1.5, delay: 0.22 },
  { cx: 868, cy: 84, r: 1.2, delay: 0.38 },
];

function renderWindows(
  b: BuildingSpec,
  lit: boolean,
  buildingIndex: number,
  allLit: boolean,
) {
  const yTop = GROUND_Y - b.height;
  const innerWidth = b.width - b.shadeWidth;
  const baseWave = allLit ? buildingIndex * 55 : 0;

  if (b.windowStyle === "bands") {
    const rows = b.rows ?? 6;
    const gap = Math.max(12, Math.floor((b.height - 34) / rows));
    return Array.from({ length: rows }).map((_, r) => {
      const wy = yTop + 20 + r * gap;
      if (wy + 10 > GROUND_Y - 18) return null;
      return (
        <rect
          key={r}
          x={b.x + 12}
          y={wy}
          width={Math.max(20, innerWidth - 24)}
          height={8}
          rx={2}
          fill={lit ? b.litColor : b.windowColor}
          style={{
            transition: `fill 380ms ease ${baseWave + r * 40}ms, opacity 320ms ease`,
          }}
        />
      );
    });
  }

  if (b.windowStyle === "stripes") {
    const stripeCount = 3;
    const step = (innerWidth - 20) / stripeCount;
    return Array.from({ length: stripeCount }).map((_, c) => (
      <rect
        key={c}
        x={b.x + 12 + c * step}
        y={yTop + 20}
        width={6}
        height={b.height - 38}
        rx={2}
        fill={lit ? b.litColor : b.windowColor}
        style={{
          transition: `fill 420ms ease ${baseWave + c * 70}ms`,
        }}
      />
    ));
  }

  if (b.windowStyle === "glass") {
    const cols = b.cols ?? 4;
    const rows = b.rows ?? 7;
    const cellW = (innerWidth - 20) / cols;
    const cellH = (b.height - 36) / rows;
    return (
      <g>
        <polygon
          points={`${b.x + 8},${yTop + 70} ${b.x + innerWidth - 4},${yTop + 24} ${b.x + innerWidth - 4},${yTop + 56} ${b.x + 8},${yTop + 102}`}
          fill="rgba(255,255,255,0.08)"
        />
        {Array.from({ length: rows }).map((_, r) =>
          Array.from({ length: cols }).map((__, c) => {
            const isWarm = lit && (r + c) % 3 !== 0;
            return (
              <rect
                key={`${r}-${c}`}
                x={b.x + 12 + c * cellW}
                y={yTop + 20 + r * cellH}
                width={Math.max(6, cellW - 6)}
                height={Math.max(8, cellH - 8)}
                rx={1.5}
                fill={isWarm ? b.litColor : b.windowColor}
                style={{
                  transition: `fill 360ms ease ${baseWave + (r * 2 + c) * 26}ms`,
                }}
              />
            );
          }),
        )}
      </g>
    );
  }

  const cols = b.cols ?? 3;
  const rows = b.rows ?? 4;
  const padX = 11;
  const usableW = innerWidth - padX * 2;
  const stepX = usableW / cols;
  const winW = Math.max(7, stepX - 7);
  const stepY = (b.height - 36) / rows;
  const winH = Math.max(9, Math.min(16, stepY - 7));

  return Array.from({ length: rows }).map((_, r) =>
    Array.from({ length: cols }).map((__, c) => {
      const wx = b.x + padX + c * stepX + (stepX - winW) / 2;
      const wy = yTop + 18 + r * stepY;
      if (wy + winH > GROUND_Y - 18) return null;
      const isWarm = lit && (r + c) % 4 !== 1;
      const radius = b.windowStyle === "arched" ? winW / 2 : 2;
      return (
        <rect
          key={`${r}-${c}`}
          x={wx}
          y={wy}
          width={winW}
          height={winH}
          rx={radius}
          fill={isWarm ? b.litColor : b.windowColor}
          style={{
            transition: `fill 360ms ease ${baseWave + (r * 2 + c) * 28}ms`,
          }}
        />
      );
    }),
  );
}

export function HeroSkyline({ dark = false }: { dark?: boolean }) {
  const reduced = useReducedMotion();
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [hoveredId, setHoveredId] = React.useState<string | null>(null);
  const [litState, setLitState] = React.useState<{
    dark: boolean;
    map: Record<string, boolean>;
  }>({ dark, map: {} });
  const [retracted, setRetracted] = React.useState(false);
  const [introDone, setIntroDone] = React.useState(false);

  const litOverrides = litState.dark === dark ? litState.map : {};

  // Retract buildings underground when skyline passes mid-screen, pop back up on scroll-up
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["center center", "end start"],
  });

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    if (reduced) return;
    if (latest > 0.22 && !retracted) {
      setRetracted(true);
      setHoveredId(null);
      setIntroDone(false);
    } else if (latest < 0.14 && retracted) {
      setRetracted(false);
      setIntroDone(false);
    }
  });

  React.useEffect(() => {
    if (retracted) return;
    const t = window.setTimeout(() => setIntroDone(true), 900);
    return () => window.clearTimeout(t);
  }, [retracted]);

  const toggleLights = (id: string) => {
    setLitState((prev) => {
      const baseMap = prev.dark === dark ? prev.map : {};
      const current = baseMap[id] ?? dark;
      return { dark, map: { ...baseMap, [id]: !current } };
    });
  };

  return (
    <div
      ref={containerRef}
      className="relative mx-auto mt-10 w-full max-w-5xl select-none sm:mt-14"
    >
      <div className="relative aspect-[960/364] w-full">
        {/* Base SVG: Stars, Sun/Moon, Clipped Buildings, Grounded Trees & Baseline */}
        <svg
          viewBox="0 0 960 364"
          className="block h-full w-full overflow-visible"
          role="img"
          aria-label="نمای تعاملی ساختمان‌های واحدبان"
        >
          <defs>
            <clipPath id="skyline-ground-clip">
              <rect x="0" y="0" width="960" height={GROUND_Y} />
            </clipPath>

            <radialGradient id="sunlight-halo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#f7d374" stopOpacity="0.45" />
              <stop offset="55%" stopColor="#f7d374" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#f7d374" stopOpacity="0" />
            </radialGradient>

            <radialGradient id="moonlight-halo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#cde3f2" stopOpacity="0.46" />
              <stop offset="48%" stopColor="#9ec2dc" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#9ec2dc" stopOpacity="0" />
            </radialGradient>

            <mask id="crescent-moon-mask">
              <rect x="650" y="30" width="125" height="125" fill="white" />
              <circle cx="723" cy="82" r="26" fill="black" />
            </mask>
          </defs>

          {/* Subtle Twinkling Night Stars (Dark Mode only) */}
          <g aria-hidden="true">
            {STARS.map((s, idx) => (
              <motion.circle
                key={idx}
                cx={s.cx}
                cy={s.cy}
                r={s.r}
                fill="#dbeaf5"
                animate={{
                  opacity: dark && !retracted ? [0.25, 0.85, 0.25] : 0,
                }}
                transition={{
                  opacity: dark
                    ? {
                        duration: 3.2,
                        delay: s.delay,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }
                    : { duration: 0.4 },
                }}
              />
            ))}
          </g>

          {/* Celestial Body: Golden Sun in Light Mode ↔ Glowing Crescent Moon in Dark Mode */}
          <motion.g
            animate={{
              y: retracted ? 32 : 0,
              opacity: retracted ? 0 : 1,
            }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* Daytime Warm Sun + Soft Glow */}
            <motion.g
              initial={reduced ? false : { scale: 0, opacity: 0 }}
              animate={{
                scale: dark ? 0.65 : 1,
                opacity: dark ? 0 : 1,
              }}
              style={{ transformOrigin: "710px 92px" }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            >
              <circle cx="710" cy="92" r="68" fill="url(#sunlight-halo)" />
              <circle cx="710" cy="92" r="34" fill="#f5cf72" />
            </motion.g>

            {/* Nighttime Moonlit Halo + Crescent Moon */}
            <motion.g
              initial={false}
              animate={{
                scale: dark ? 1 : 0.65,
                opacity: dark ? 1 : 0,
                rotate: dark ? 0 : -22,
              }}
              style={{ transformOrigin: "710px 92px" }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            >
              <circle cx="710" cy="92" r="82" fill="url(#moonlight-halo)" />
              <circle
                cx="710"
                cy="92"
                r="29"
                fill="#e6f1fa"
                mask="url(#crescent-moon-mask)"
              />
            </motion.g>
          </motion.g>

          {/* Clipped Skyline Group — buildings rise cleanly out of the ground line */}
          <g clipPath="url(#skyline-ground-clip)">
            {BUILDINGS.map((b, idx) => {
              const yTop = GROUND_Y - b.height;
              const isHovered = !retracted && hoveredId === b.id;
              const baseLit = litOverrides[b.id] ?? dark;
              const isLit = isHovered || baseLit;
              const dropDelay = (BUILDINGS.length - 1 - idx) * 0.025;

              return (
                <motion.g
                  key={b.id}
                  initial={reduced ? false : { y: b.height + 30 }}
                  animate={{
                    y: retracted
                      ? b.height + 34
                      : isHovered
                        ? -8
                        : 0,
                  }}
                  transition={
                    retracted
                      ? {
                          type: "spring",
                          stiffness: 200,
                          damping: 25,
                          mass: 0.75,
                          delay: dropDelay,
                        }
                      : introDone
                        ? { type: "spring", stiffness: 320, damping: 22, delay: 0 }
                        : {
                            type: "spring",
                            stiffness: 155,
                            damping: 16,
                            mass: 0.9,
                            delay: b.delay * 0.72,
                          }
                  }
                  onMouseEnter={() => setHoveredId(b.id)}
                  onMouseLeave={() =>
                    setHoveredId((cur) => (cur === b.id ? null : cur))
                  }
                  onClick={() => toggleLights(b.id)}
                  className="cursor-pointer"
                >
                  {b.roof === "antenna" && (
                    <g>
                      <line
                        x1={b.x + b.width * 0.42}
                        y1={yTop}
                        x2={b.x + b.width * 0.42}
                        y2={yTop - 26}
                        stroke="#26353c"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                      <circle
                        cx={b.x + b.width * 0.42}
                        cy={yTop - 27}
                        r="3"
                        fill="#e06246"
                      />
                    </g>
                  )}

                  {b.roof === "stepped" && (
                    <rect
                      x={b.x + 14}
                      y={yTop - 12}
                      width={b.width - 28}
                      height={14}
                      rx={2}
                      fill={b.shadeColor}
                    />
                  )}

                  {b.roof === "terrace" && (
                    <rect
                      x={b.x - 3}
                      y={yTop - 5}
                      width={b.width + 6}
                      height={7}
                      rx={2}
                      fill={b.shadeColor}
                    />
                  )}

                  {b.roof === "slanted" ? (
                    <>
                      <polygon
                        points={`${b.x},${yTop + 18} ${b.x + b.width},${yTop} ${b.x + b.width},${GROUND_Y + 20} ${b.x},${GROUND_Y + 20}`}
                        fill={b.bodyColor}
                      />
                      <polygon
                        points={`${b.x + b.width - b.shadeWidth},${yTop + 4} ${b.x + b.width},${yTop} ${b.x + b.width},${GROUND_Y + 20} ${b.x + b.width - b.shadeWidth},${GROUND_Y + 20}`}
                        fill={b.shadeColor}
                      />
                    </>
                  ) : (
                    <>
                      <rect
                        x={b.x}
                        y={yTop}
                        width={b.width}
                        height={b.height + 20}
                        rx={3}
                        fill={b.bodyColor}
                      />
                      <rect
                        x={b.x + b.width - b.shadeWidth}
                        y={yTop}
                        width={b.shadeWidth}
                        height={b.height + 20}
                        rx={2}
                        fill={b.shadeColor}
                      />
                    </>
                  )}

                  {renderWindows(b, isLit, idx, dark && !isHovered)}

                  {b.layer === "front" && (
                    <rect
                      x={b.x + (b.width - b.shadeWidth) / 2 - 10}
                      y={GROUND_Y - 18}
                      width={20}
                      height={18}
                      rx={2}
                      fill={isLit ? "#fef08a" : "#1d292f"}
                      fillOpacity={isLit ? 0.9 : 0.65}
                    />
                  )}
                </motion.g>
              );
            })}

            {/* Minimalist Cypress & Rounded Trees stay rooted permanently on the ground baseline */}
            {TREES.map((t, idx) => (
              <motion.g
                key={idx}
                initial={reduced ? false : { y: t.h + 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{
                  type: "spring",
                  stiffness: 220,
                  damping: 18,
                  delay: t.delay * 0.72,
                }}
              >
                {t.type === "pine" ? (
                  <polygon
                    points={`${t.x},${GROUND_Y - t.h} ${t.x - t.h * 0.3},${GROUND_Y} ${t.x + t.h * 0.3},${GROUND_Y}`}
                    className="fill-[#25363b] dark:fill-[#49695d]"
                  />
                ) : (
                  <g>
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
                )}
              </motion.g>
            ))}
          </g>

          {/* Crisp Architectural Ground Baseline */}
          <motion.line
            x1="44"
            y1={GROUND_Y}
            x2="916"
            y2={GROUND_Y}
            strokeWidth="2.5"
            strokeLinecap="round"
            className="stroke-[#26353c] dark:stroke-[#587066]"
            initial={reduced ? false : { pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          />
        </svg>

        {/* Frosted Glassmorphism Clouds Overlay — real backdrop-blur diffusing Sun & Moon behind them */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 overflow-visible"
        >
          {GLASS_CLOUDS.map((cloud) => (
            <motion.div
              key={cloud.id}
              initial={{ x: 0, opacity: 0 }}
              animate={
                reduced
                  ? { opacity: 1 }
                  : {
                      x: [0, cloud.drift, 0],
                      opacity: 1,
                    }
              }
              transition={{
                x: {
                  duration: cloud.duration,
                  repeat: Infinity,
                  ease: "easeInOut",
                },
                opacity: { duration: 0.7 },
              }}
              style={{
                left: cloud.left,
                top: cloud.top,
                width: cloud.width,
              }}
              className="absolute aspect-[102/42] will-change-transform"
            >
              {/* True Frosted Glass Fill clipped cleanly to the flat-bottomed cloud silhouette */}
              <div
                style={{
                  WebkitMaskImage: CLOUD_MASK_URI,
                  maskImage: CLOUD_MASK_URI,
                  WebkitMaskSize: "100% 100%",
                  maskSize: "100% 100%",
                  WebkitMaskRepeat: "no-repeat",
                  maskRepeat: "no-repeat",
                  backdropFilter: dark
                    ? "blur(12px) brightness(1.18) saturate(145%)"
                    : "blur(10px) saturate(140%)",
                  WebkitBackdropFilter: dark
                    ? "blur(12px) brightness(1.18) saturate(145%)"
                    : "blur(10px) saturate(140%)",
                  background: dark
                    ? "linear-gradient(180deg, rgba(214, 232, 242, 0.14) 0%, rgba(155, 188, 198, 0.05) 100%)"
                    : "linear-gradient(180deg, rgba(255, 255, 255, 0.68) 0%, rgba(220, 230, 228, 0.46) 100%)",
                  transition: "background 500ms ease",
                }}
                className="h-full w-full"
              />
              {/* Delicate frosted glass rim stroke with top specular catchlight */}
              <svg
                viewBox="0 0 102 42"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <defs>
                  <linearGradient
                    id={`cloud-rim-${cloud.id}`}
                    x1="0%"
                    y1="0%"
                    x2="0%"
                    y2="100%"
                  >
                    <stop
                      offset="0%"
                      stopColor={
                        dark
                          ? "rgba(226, 242, 252, 0.30)"
                          : "rgba(255, 255, 255, 0.90)"
                      }
                    />
                    <stop
                      offset="100%"
                      stopColor={
                        dark
                          ? "rgba(214, 234, 248, 0.06)"
                          : "rgba(255, 255, 255, 0.35)"
                      }
                    />
                  </linearGradient>
                </defs>
                <path
                  d={CLOUD_PATH}
                  fill="none"
                  stroke={`url(#cloud-rim-${cloud.id})`}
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
