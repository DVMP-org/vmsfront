import Image from "next/image";

import { cn } from "@/lib/utils";

export interface EnfoldMarkProps {
  className?: string;
  size?: number;
  variant?: "brand" | "reverse";
}

/** Enfold mark for compact product surfaces. */
export function EnfoldMark({
  className,
  size = 30,
  variant = "brand",
}: EnfoldMarkProps) {
  return (
    <Image
      aria-hidden="true"
      alt=""
      className={cn("shrink-0 object-contain", className)}
      src={`/brand/enfold-mark-${variant}.svg`}
      width={size}
      height={size}
      unoptimized
    />
  );
}

export interface EnfoldWordmarkProps {
  className?: string;
  markClassName?: string;
  size?: "sm" | "md" | "lg";
  compact?: boolean;
  width?: number;
  alt?: string;
  variant?: "brand" | "reverse";
}

const wordmarkWidths = { sm: 120, md: 138, lg: 168 };
const markSizes = { sm: 24, md: 30, lg: 42 };

/** Shared Enfold brand lockup used by the web app and public site. */
export function EnfoldWordmark({
  className,
  markClassName,
  size = "md",
  compact = false,
  width,
  alt = "",
  variant = "brand",
}: EnfoldWordmarkProps) {
  if (compact) {
    return (
      <span className={cn("inline-flex shrink-0 items-center", className)}>
        <EnfoldMark
          size={markSizes[size]}
          className={markClassName}
          variant={variant}
        />
      </span>
    );
  }

  const imageWidth = width ?? wordmarkWidths[size];

  return (
    <span className={cn("inline-flex min-w-0 items-center", className)}>
      <Image
        alt={alt}
        className="h-auto max-w-full object-contain"
        src={`/brand/enfold-horizontal-${variant}.svg`}
        width={imageWidth}
        height={Math.round(imageWidth / 3)}
        unoptimized
      />
    </span>
  );
}
