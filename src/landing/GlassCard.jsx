import React from "react";
import { motion } from "motion/react";
import { cn } from "./utils";

const RADIUS_MAP = {
  md: "rounded-[20px]",
  lg: "rounded-[24px]",
  xl: "rounded-[28px]",
};

const PADDING_MAP = {
  none: "",
  sm: "p-4",
  md: "p-6",
  lg: "p-8",
};

const VARIANT_MAP = {
  default:
    "bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] backdrop-blur-2xl shadow-[var(--shadow-bento)]",
  elevated:
    "bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[var(--shadow-glass)]",
  dark: "bg-[#15151A]/90 text-[#F5F5F7] border border-white/10 backdrop-blur-2xl shadow-[0_24px_60px_-16px_rgba(0,0,0,0.72)]",
  iridescent:
    "bg-[var(--bg-surface-elevated)] border border-transparent mango-iridescent-ring backdrop-blur-2xl shadow-[var(--shadow-glass)]",
};

export function GlassCard({
  variant = "default",
  radius = "lg",
  padding = "md",
  interactive = false,
  className,
  children,
  ...props
}) {
  return (
    <motion.div
      whileHover={interactive ? { y: -2 } : undefined}
      transition={{ type: "spring", stiffness: 360, damping: 28 }}
      className={cn(
        "group relative overflow-hidden transition-[border-color,box-shadow] duration-300",
        RADIUS_MAP[radius],
        PADDING_MAP[padding],
        VARIANT_MAP[variant],
        interactive &&
          "hover:border-[rgba(255,159,10,0.34)] hover:shadow-[0_24px_60px_-20px_rgba(255,107,74,0.22)]",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-px opacity-0 transition-opacity duration-300",
          "bg-gradient-to-r from-[#FF9F0A]/0 via-[#FF6B4A]/70 to-[#AF52DE]/0",
          interactive ? "group-hover:opacity-100" : "opacity-40",
        )}
      />
      {children}
    </motion.div>
  );
}
