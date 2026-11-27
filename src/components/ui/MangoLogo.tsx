import React from "react";
import { cn } from "@/lib/utils";

interface MangoLogoProps {
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: { box: "h-7 w-7", text: "text-sm" },
  md: { box: "h-8 w-8", text: "text-base" },
  lg: { box: "h-10 w-10", text: "text-lg" },
} as const;

export function MangoLogo({
  size = "md",
  showWordmark = true,
  className,
}: MangoLogoProps) {
  const { box, text } = SIZE_MAP[size];

  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <span
        className={cn(
          "relative inline-flex shrink-0 items-center justify-center rounded-xl shadow-sm",
          box
        )}
        style={{
          background:
            "linear-gradient(135deg, #FFB340 0%, #FF9F0A 32%, #FF6B4A 68%, #FF375F 100%)",
          boxShadow: "0 6px 18px -6px rgba(255, 107, 74, 0.55)",
        }}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-[62%] w-[62%] text-white"
          aria-hidden="true"
        >
          <path
            d="M14.5 3.5c1.8 0 3.2.9 3.8 2.1-1.7.4-3.1-.1-3.8-2.1Z"
            fill="currentColor"
            fillOpacity="0.9"
          />
          <path
            d="M12.3 6.2c3.5 0 6.2 2.4 6.2 6.2 0 4.2-3.1 7.9-7 7.9-2.8 0-4.9-1.7-5.6-4.2-.8-2.7.5-6.1 2.7-8.1 1-.9 2.3-1.8 3.7-1.8Z"
            fill="currentColor"
          />
          <circle cx="14.2" cy="11.2" r="1.4" fill="#FF6B4A" fillOpacity="0.55" />
        </svg>
      </span>
      {showWordmark && (
        <span
          className={cn(
            "font-semibold tracking-[-0.02em] text-[var(--text-primary)]",
            text
          )}
        >
          Mango People
        </span>
      )}
    </span>
  );
}
