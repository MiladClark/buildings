"use client";

import * as React from "react";

/**
 * React Bits-style ShinyText: restrained metallic specular sheen for
 * editorial eyebrows without loud gradients.
 */
export function ShinyText({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  return (
    <span className={`shiny-text inline-block ${className}`}>{text}</span>
  );
}
