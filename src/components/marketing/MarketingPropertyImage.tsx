import Image from "next/image";

export type PropertyImageKind =
  "residential" | "commercial" | "hospitality" | "mixed-use";

const imageByKind: Record<PropertyImageKind, { src: string; alt: string }> = {
  residential: {
    src: "/images/marketing/residential.jpg",
    alt: "Landscaped residential estate with apartment buildings and walkways",
  },
  commercial: {
    src: "/images/marketing/commercial.jpg",
    alt: "Contemporary commercial building with a landscaped forecourt",
  },
  hospitality: {
    src: "/images/marketing/hospitality.jpg",
    alt: "Prepared guest room with natural materials and daylight",
  },
  "mixed-use": {
    src: "/images/marketing/mixed-use.jpg",
    alt: "Mixed-use development with homes, shops and a shared courtyard",
  },
};

export function MarketingPropertyImage({
  kind,
  priority = false,
  className = "",
}: {
  kind: PropertyImageKind;
  priority?: boolean;
  className?: string;
}) {
  const image = imageByKind[kind];
  return (
    <div className={`mk-property-image ${className}`.trim()}>
      <Image
        src={image.src}
        alt={image.alt}
        fill
        priority={priority}
        sizes="(max-width: 760px) 100vw, 50vw"
      />
      <span className="mk-property-image-caption">
        {kind.replace("-", " ")}
      </span>
    </div>
  );
}
