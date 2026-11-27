"use client";

import React from "react";
import Link, { type LinkProps } from "next/link";
import { motion, type HTMLMotionProps } from "motion/react";
import { cn } from "@/lib/utils";

export type PillButtonVariant =
  | "primary"
  | "mango"
  | "glass"
  | "outline"
  | "ghost";
export type PillButtonSize = "sm" | "md" | "lg";

const VARIANT_CLASSES: Record<PillButtonVariant, string> = {
  primary:
    "bg-[#1D1D1F] text-[#F5F5F7] hover:bg-[#2C2C30] dark:bg-[#F5F5F7] dark:text-[#0B0B0F] dark:hover:bg-white shadow-sm",
  mango:
    "text-white bg-gradient-to-r from-[#FF9F0A] via-[#FF6B4A] to-[#FF375F] hover:brightness-105 shadow-[0_10px_28px_-10px_rgba(255,107,74,0.65)]",
  glass:
    "bg-[var(--bg-glass)] text-[var(--text-primary)] border border-[var(--border-subtle)] backdrop-blur-xl hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface)]",
  outline:
    "bg-transparent text-[var(--text-primary)] border border-[var(--border-strong)] hover:bg-[var(--bg-surface-elevated)]",
  ghost:
    "bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--border-subtle)]",
};

const SIZE_CLASSES: Record<PillButtonSize, string> = {
  sm: "h-8 px-3.5 text-xs gap-1.5",
  md: "h-10 px-5 text-sm gap-2",
  lg: "h-12 px-7 text-base gap-2.5",
};

export function pillButtonClasses({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: PillButtonVariant;
  size?: PillButtonSize;
  className?: string;
} = {}): string {
  return cn(
    "inline-flex items-center justify-center rounded-full font-medium tracking-[-0.01em] transition-all select-none",
    "disabled:pointer-events-none disabled:opacity-50",
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    className
  );
}

export interface PillButtonProps extends HTMLMotionProps<"button"> {
  variant?: PillButtonVariant;
  size?: PillButtonSize;
}

export function PillButton({
  variant = "primary",
  size = "md",
  type = "button",
  className,
  children,
  ...props
}: PillButtonProps) {
  return (
    <motion.button
      type={type}
      whileHover={{ scale: 1.015 }}
      whileTap={{ scale: 0.97 }}
      transition={{ type: "spring", stiffness: 450, damping: 28 }}
      className={pillButtonClasses({ variant, size, className })}
      {...props}
    >
      {children}
    </motion.button>
  );
}

export interface PillLinkProps extends LinkProps {
  variant?: PillButtonVariant;
  size?: PillButtonSize;
  className?: string;
  children: React.ReactNode;
  target?: string;
  rel?: string;
  "aria-label"?: string;
}

export function PillLink({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: PillLinkProps) {
  return (
    <Link
      className={cn(
        pillButtonClasses({ variant, size }),
        "active:scale-[0.97]",
        className
      )}
      {...props}
    >
      {children}
    </Link>
  );
}
