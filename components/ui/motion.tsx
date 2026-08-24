"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

const EASE_EXPO = [0.16, 1, 0.3, 1] as const;

interface RevealProps {
  children: ReactNode;
  /** Stagger delay in seconds. */
  delay?: number;
  /** Vertical travel distance in px. */
  y?: number;
  /** Animate every time it enters the viewport instead of once. */
  repeat?: boolean;
  className?: string;
}

/**
 * Scroll-triggered entrance: subtle fade + rise, ~450ms, expo-out.
 * Honors prefers-reduced-motion by rendering the content statically.
 */
export function Reveal({
  children,
  delay = 0,
  y = 14,
  repeat = false,
  className,
}: RevealProps) {
  const reduce = useReducedMotion();

  if (reduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: !repeat, margin: "-60px" }}
      transition={{ duration: 0.45, ease: EASE_EXPO, delay }}
    >
      {children}
    </motion.div>
  );
}
