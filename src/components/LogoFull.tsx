import { EnfoldWordmark } from "@/components/brand/EnfoldBrand";

interface LogoProps {
  width?: number;
  height?: number;
  className?: string;
}

/**
 * Compatibility facade for existing brand placements. New UI should use
 * EnfoldWordmark directly so the mark and label stay in one atomic component.
 */
export function LogoFull({ width, height = 40, className }: LogoProps) {
  return (
    <EnfoldWordmark
      className={className}
      size={height >= 48 ? "lg" : height <= 32 ? "sm" : "md"}
      width={width}
      alt="Enfold"
    />
  );
}
