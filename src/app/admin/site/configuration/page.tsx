import { Suspense } from "react";

import PageLoader from "@/components/ui/PageLoader";
import { SiteConfiguration } from "@/features/site-configuration/SiteConfiguration";

export default function SiteConfigurationPage() {
  return (
    <Suspense fallback={<PageLoader message="Loading site configuration…" />}>
      <SiteConfiguration />
    </Suspense>
  );
}
