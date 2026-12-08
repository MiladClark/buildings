"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";

interface BlurTextProps {
  text: string;
  className?: string;
  delay?: number;
  stagger?: number;
  as?: "h1" | "h2" | "h3" | "p" | "span";
}

/**
 * React Bits-style BlurText adapted for Persian/RTL typography:
 * animates strictly word-by-word so Arabic/Persian cursive ligatures never break.
 */
export function BlurText({
  text,
  className = "",
  delay = 0,
  stagger = 0.055,
  as = "h1",
}: BlurTextProps) {
  const reduced = useReducedMotion();
  const words = React.useMemo(() => text.trim().split(/\s+/), [text]);
  const Tag = motion[as];

  if (reduced) {
    const Plain = as;
    return <Plain className={className}>{text}</Plain>;
  }

  return (
    <Tag className={className}>
      {words.map((word, index) => (
        <motion.span
          key={`${word}-${index}`}
          initial={{ opacity: 0, y: 18, filter: "blur(10px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{
            duration: 0.65,
            delay: delay + index * stagger,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="inline-block will-change-transform"
        >
          {word}
          {index < words.length - 1 ? "\u00A0" : ""}
        </motion.span>
      ))}
    </Tag>
  );
}
