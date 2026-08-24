import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge Tailwind class names, resolving conflicts (shadcn/ui convention). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Turn an item index into a capped stagger delay (seconds). Lives here (not in
 * the "use client" motion module) so server components can call it directly.
 */
export function staggerDelay(index: number, step = 0.07, max = 0.5) {
  return Math.min(index * step, max);
}
