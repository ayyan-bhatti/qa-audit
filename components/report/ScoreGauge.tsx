"use client";

import { useEffect, useRef, useState } from "react";
import { animate, motion, useInView, useReducedMotion } from "framer-motion";

import { cn } from "@/lib/utils";
import { getScoreColor } from "@/lib/report/score-color";

interface ScoreGaugeProps {
  /** 0-100, or null for an unavailable score. */
  value: number | null;
  size?: number;
  strokeWidth?: number;
  label?: string;
  showTier?: boolean;
  /** Still being measured — renders a pulsing track, never a number. */
  pending?: boolean;
  className?: string;
}

export function ScoreGauge({
  value,
  size = 180,
  strokeWidth = 12,
  label,
  showTier = false,
  pending = false,
  className,
}: ScoreGaugeProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const reduce = useReducedMotion();
  const [display, setDisplay] = useState(0);

  const unavailable = value === null;
  const clamped = unavailable ? 0 : Math.max(0, Math.min(100, Math.round(value)));
  const color = getScoreColor(clamped);

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference * (1 - clamped / 100);

  const numberSize = Math.round(size * 0.28);
  const labelSize = Math.max(10, Math.round(size * 0.09));

  useEffect(() => {
    if (unavailable || pending) return;
    if (reduce || !inView) {
      setDisplay(clamped);
      return;
    }
    const controls = animate(0, clamped, {
      duration: 1.1,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setDisplay(Math.round(v)),
    });
    return () => controls.stop();
  }, [clamped, inView, reduce, unavailable, pending]);

  const showRing = !unavailable && !pending;

  return (
    <div
      ref={ref}
      className={cn("relative inline-flex items-center justify-center", className)}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="hsl(var(--border))"
          strokeWidth={strokeWidth}
          className={pending ? "animate-pulse-soft" : undefined}
        />
        {showRing && (
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color.hex}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={inView || reduce ? { strokeDashoffset: targetOffset } : {}}
            transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
            style={{ filter: `drop-shadow(0 0 5px ${color.glow})` }}
          />
        )}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {pending ? (
          <span
            className="font-semibold tabular-nums text-fg-muted/60"
            style={{ fontSize: numberSize }}
            aria-hidden
          >
            —
          </span>
        ) : unavailable ? (
          <span
            className="font-semibold text-fg-muted"
            style={{ fontSize: labelSize + 2 }}
          >
            N/A
          </span>
        ) : (
          <span
            className={cn("font-bold leading-none tabular-nums", color.text)}
            style={{ fontSize: numberSize }}
          >
            {display}
          </span>
        )}
        {label && (
          <span
            className="mt-1 font-medium uppercase tracking-wide text-fg-muted"
            style={{ fontSize: labelSize }}
          >
            {label}
          </span>
        )}
        {/* The tier word is the non-color encoding for the red/amber pair, which
            is nearly indistinguishable under deuteranopia. */}
        {showTier && showRing && (
          <span
            className={cn("mt-0.5 font-semibold", color.text)}
            style={{ fontSize: labelSize }}
          >
            {color.label}
          </span>
        )}
      </div>
    </div>
  );
}
