import { Suspense } from "react";

import PageLoader from "@/components/ui/PageLoader";
import { OrganizationPoliciesPage } from "@/features/policies/components/OrganizationPoliciesPage";

export default function OrganizationPoliciesRoute() {
    return (
        <Suspense fallback={<PageLoader message="Loading policies…" />}>
            <OrganizationPoliciesPage />
        </Suspense>
    );
}
