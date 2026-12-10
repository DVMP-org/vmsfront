import type { LeaseAgreement } from "./api";

export type LeaseStepKey =
  | "review"
  | "cadence"
  | "documents"
  | "activate"
  | "active"
  | "closed";

export interface LeaseStep {
  key: LeaseStepKey;
  label: string;
  detail: string;
  cta: string;
  /** 1-4 for the four-step lease journey. */
  stage: number;
}

function documentsPending(lease: LeaseAgreement) {
  return (lease.documents ?? []).some(
    (document) =>
      document.requires_acknowledgement && !document.acknowledged_at,
  );
}

/**
 * The single next action for a lease.
 *
 * The Party reviews the offer, optionally chooses a coarser cadence, accepts,
 * acknowledges documents and activates. Once active, the same page becomes the
 * lease record. Kept pure so the home summary and the lease workspace cannot
 * disagree.
 */
export function leaseStep(lease: LeaseAgreement): LeaseStep {
  if (lease.status === "active" || lease.status === "expiring") {
    return {
      key: "active",
      label: "Lease active",
      detail: "Your terms and charge schedule are available below.",
      cta: "View lease details",
      stage: 4,
    };
  }

  if (lease.status === "pending_signature") {
    const accepted = Boolean(lease.accepted_at);
    if (!accepted) {
      const selectable =
        lease.cadence_selection === "party_selectable" &&
        lease.charge_lines.some((line) => line.recurrence !== "one_time");
      if (documentsPending(lease)) {
        return {
          key: "documents",
          label: "Acknowledge the agreement documents",
          detail: "Open each required document before accepting the offer.",
          cta: "Review documents",
          stage: 1,
        };
      }
      if (selectable) {
        return {
          key: "cadence",
          label: "Choose your payment cadence",
          detail:
            "Pick the same or a longer cycle than the administrator’s baseline.",
          cta: "Choose cadence",
          stage: 2,
        };
      }
      return {
        key: "review",
        label: "Review and accept the offer",
        detail: "Check the rent, term and charge schedule before accepting.",
        cta: "Review lease",
        stage: 1,
      };
    }
    if (documentsPending(lease)) {
      return {
        key: "documents",
        label: "Acknowledge the updated documents",
        detail: "A required document changed before activation.",
        cta: "Review documents",
        stage: 2,
      };
    }
    return {
      key: "activate",
      label: "Activate your lease",
      detail:
        lease.activation_payment_requirement === "first_installment_required"
          ? "Pay the first installment for each lease charge in My charges, then activate."
          : lease.activation_payment_requirement === "due_charges_required"
            ? "Settle charges already due in My charges, then activate."
            : "No prepayment is required. Activate when you are ready.",
      cta: "Activate lease",
      stage: 3,
    };
  }

  return {
    key: "closed",
    label: "Lease not active",
    detail: "This lease is not awaiting your action.",
    cta: "View lease",
    stage: 4,
  };
}
