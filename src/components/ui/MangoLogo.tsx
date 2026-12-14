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
            "linear-gradient(135deg, #FFB340 0%, #FF9F0A 35%, #FF6B4A 72%, #FF375F 100%)",
          boxShadow: "0 6px 18px -6px rgba(255, 107, 74, 0.55)",
        }}
      >
        <svg
          viewBox="0 0 64 64"
          fill="none"
          className="h-[72%] w-[72%]"
          aria-hidden="true"
        >
          <path
            d="M14 48V22c0-2.1 2.5-3.2 4.1-1.7L32 33.4l13.9-13.1c1.6-1.5 4.1-.4 4.1 1.7V48"
            stroke="#FFFFFF"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M36 10c4.2 0 7.6 2 9.1 5.1-4 1-7.4-.2-9.1-5.1Z"
            fill="#FFFFFF"
            fillOpacity="0.95"
          />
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
