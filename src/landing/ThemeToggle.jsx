import React from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "./utils";
import { useTheme } from "./ThemeProvider";

export function ThemeToggle({
  variant = "segmented",
  showLabels = false,
  className,
}) {
  const { theme, resolvedTheme, setTheme, cycleTheme, mounted } = useTheme();

  if (variant === "compact") {
    const Icon =
      !mounted || theme === "system"
        ? Monitor
        : resolvedTheme === "dark"
          ? Moon
          : Sun;

    const label = !mounted
      ? "Switch theme"
      : `Theme: ${theme} (${resolvedTheme}). Click to switch.`;

    return (
      <button
        type="button"
        onClick={cycleTheme}
        aria-label={label}
        title={label}
        className={cn(
          "inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs transition-all hover:scale-105 hover:border-[var(--border-strong)] active:scale-95",
          className,
        )}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </button>
    );
  }

  const options = [
    { value: "light", label: "Light", Icon: Sun },
    { value: "dark", label: "Dark", Icon: Moon },
    { value: "system", label: "System", Icon: Monitor },
  ];

  return (
    <div
      role="group"
      aria-label="Theme preference"
      className={cn(
        "inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-glass)] p-1 backdrop-blur-xl",
        className,
      )}
    >
      {options.map(({ value, label, Icon }) => {
        const isActive = mounted && theme === value;
        return (
          <button
            key={value}
            type="button"
            onClick={() => setTheme(value)}
            aria-pressed={isActive}
            aria-label={`${label} theme`}
            title={`${label} theme`}
            className={cn(
              "relative inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium transition-colors",
              isActive
                ? "text-[var(--text-primary)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
            )}
          >
            {isActive && (
              <motion.span
                layoutId="mango-theme-pill"
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-full bg-[var(--bg-surface)] shadow-xs ring-1 ring-[var(--border-subtle)]"
              />
            )}
            <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
            {showLabels && <span className="relative z-10">{label}</span>}
          </button>
        );
      })}
    </div>
  );
}
