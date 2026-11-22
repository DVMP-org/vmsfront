"use client";

import { useParams } from "next/navigation";
import { BillingWorkspace } from "@/features/hospitality/BillingWorkspace";

export default function HospitalityBillingDetailPage() {
  const { stayId } = useParams<{ stayId: string }>();
  return <BillingWorkspace stayId={stayId} />;
}
