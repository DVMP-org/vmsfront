"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useOnboard } from "@/hooks/use-auth";
import { authService } from "@/services/auth-service";
import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/Card";
import {
  Building2,
  Loader2,
  ShieldCheck,
  Mail,
  User,
  Phone,
  MapPin,
  Lock,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
} from "lucide-react";
import { useAuthStore } from "@/store/auth-store";
import { useAppStore } from "@/store/app-store";
import { PasswordInput } from "@/components/ui/password-input";
import { LogoFull } from "@/components/LogoFull";
import { cn } from "@/lib/utils";
import { parseApiError } from "@/lib/error-utils";
import { InlineAlert } from "@/components/ui/InlineAlert";
import type { CurrentUserContext } from "@/types";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";

import {
  invitationSummary,
  type InvitationSummary,
} from "./invitation-context";

const ACTIVATION_STEPS = [
  { number: 1, label: "Profile" },
  { number: 2, label: "Security" },
] as const;

const onboardingSchema = z
  .object({
    first_name: z.string().min(1, "First name is required"),
    last_name: z.string().min(1, "Last name is required"),
    phone: z.string().min(1, "Phone number is required"),
    // Address requiredness is the domain's decision; see the profile below.
    address: z.string().optional(),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirm_password: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

type OnboardingValues = z.infer<typeof onboardingSchema>;

type OnboardingDomain =
  "residential" | "commercial" | "mixed_use" | "hospitality";

interface OnboardingProfile {
  stepTitle: string;
  stepDescription: string;
  securityDescription: string;
  addressLabel: string;
  addressPlaceholder: string;
  addressDescription: string;
  addressRequired: boolean;
  addressRequiredMessage: string;
}

const DEFAULT_ONBOARDING_PROFILE: OnboardingProfile = {
  stepTitle: "Your Profile",
  stepDescription:
    "Let's start with your basic information to get your account ready.",
  securityDescription: "Secure your account and add an optional address.",
  addressLabel: "Address",
  addressPlaceholder: "Street, city, country",
  addressDescription: "Optional",
  addressRequired: false,
  addressRequiredMessage: "",
};

const ONBOARDING_PROFILES: Record<OnboardingDomain, OnboardingProfile> = {
  residential: {
    stepTitle: "Personal Profile",
    stepDescription:
      "Let's start with your basic information to get your account ready.",
    securityDescription:
      "Secure your account and provide your residence details.",
    addressLabel: "Residence Address",
    addressPlaceholder: "Block A, Residency 7, Example Estate",
    addressDescription: "Required for your resident record.",
    addressRequired: true,
    addressRequiredMessage: "Residence address is required",
  },
  hospitality: {
    stepTitle: "Guest Profile",
    stepDescription:
      "Tell us who is staying so we can prepare your guest workspace.",
    securityDescription:
      "Secure your account and add an optional contact address.",
    addressLabel: "Your Address",
    addressPlaceholder: "Street, city, country",
    addressDescription:
      "Optional — helpful for your guest profile, but not required.",
    addressRequired: false,
    addressRequiredMessage: "",
  },
  commercial: {
    stepTitle: "Business Contact",
    stepDescription:
      "Tell us who we should contact for this business workspace.",
    securityDescription:
      "Secure your account and add an optional business address.",
    addressLabel: "Business Address",
    addressPlaceholder: "Suite, building, street, city",
    addressDescription: "Optional — used only for this workspace.",
    addressRequired: false,
    addressRequiredMessage: "",
  },
  mixed_use: {
    stepTitle: "Your Profile",
    stepDescription:
      "Tell us who you are so we can set up the right workspace.",
    securityDescription: "Secure your account and add an optional address.",
    addressLabel: "Address",
    addressPlaceholder: "Street, city, country",
    addressDescription: "Optional",
    addressRequired: false,
    addressRequiredMessage: "",
  },
};

/** The domain is a UI hint in the token; unknown/legacy tokens stay optional. */
function decodeOnboardingDomain(token: string | null): OnboardingDomain | null {
  if (!token) return null;
  try {
    const segment = token.split(".")[1];
    if (!segment) return null;
    const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
    const claims = JSON.parse(atob(padded)) as { domain?: unknown };
    return typeof claims.domain === "string" &&
      claims.domain in ONBOARDING_PROFILES
      ? (claims.domain as OnboardingDomain)
      : null;
  } catch {
    return null;
  }
}

const OCCUPANCY_ROLES = new Set([
  "resident",
  "resident_of",
  "owner",
  "tenant",
  "member",
  "member_of",
  "household_member",
]);
const GUEST_ROLES = new Set(["guest", "guest_of"]);

/**
 * The workspace the invitation is for.
 *
 * Parties are shared across a tenant, so the same person can be a resident at
 * one property and a hotel guest at another. A hospitality invitation must open
 * the guest stay, never whichever relationship happens to come first.
 */
function onboardingDestination(
  context: CurrentUserContext | null,
  domain: OnboardingDomain | null,
): string {
  const relationships = context?.workspaces ?? [];
  const findPlace = (roles: Set<string>) =>
    relationships.find(
      (relationship) =>
        roles.has(relationship.role.toLowerCase()) && relationship.place?.id,
    );
  const occupancy = findPlace(OCCUPANCY_ROLES);
  const guest = findPlace(GUEST_ROLES);
  const chosen =
    domain === "hospitality"
      ? (guest ?? occupancy ?? relationships[0])
      : (occupancy ?? guest ?? relationships[0]);
  return chosen?.place?.id ? `/workspace/${chosen.place.id}` : "/lobby";
}

function InvitationDetails({ summary }: { summary: InvitationSummary }) {
  const details = [
    {
      label: "Organization",
      value: summary.organizationName || "Not specified",
      Icon: Building2,
    },
    {
      label: "Site",
      value: summary.siteName || "Not specified",
      Icon: MapPin,
    },
    {
      label: "Role",
      value: summary.roleName || "Not specified",
      Icon: User,
    },
  ];

  return (
    <section
      aria-labelledby="invitation-details-heading"
      className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-4 text-left"
    >
      <h2
        id="invitation-details-heading"
        className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--vms-ink-muted)]"
      >
        Invitation details
      </h2>
      <dl className="mt-3 grid gap-3 sm:grid-cols-3">
        {details.map(({ label, value, Icon }) => (
          <div key={label} className="flex min-w-0 items-start gap-2">
            <Icon
              aria-hidden="true"
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vms-ink-muted)]"
            />
            <div className="min-w-0">
              <dt className="text-[11px] font-medium text-[var(--vms-ink-muted)]">
                {label}
              </dt>
              <dd className="mt-0.5 break-words text-sm font-semibold text-[var(--vms-ink)]">
                {value}
              </dd>
            </div>
          </div>
        ))}
      </dl>
    </section>
  );
}

function ActivationSteps({ step }: { step: number }) {
  return (
    <ol
      aria-label="Account activation progress"
      className="grid grid-cols-2 gap-2 pt-2 text-left"
    >
      {ACTIVATION_STEPS.map(({ number, label }) => {
        const active = step === number;
        const complete = step > number;
        return (
          <li
            key={number}
            aria-current={active ? "step" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-2 rounded-[var(--vms-radius-control)] border px-3 py-2 text-sm",
              active
                ? "border-[var(--vms-action)] bg-[var(--vms-surface-subtle)] font-semibold text-[var(--vms-ink)]"
                : "border-[var(--vms-line)] text-[var(--vms-ink-muted)]",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-semibold",
                active
                  ? "bg-[var(--vms-action)] text-[var(--vms-on-action)]"
                  : complete
                    ? "bg-[var(--vms-success-subtle)] text-[var(--vms-success)]"
                    : "bg-[var(--vms-surface)] text-[var(--vms-ink-muted)] ring-1 ring-[var(--vms-line)]",
              )}
            >
              {complete ? <CheckCircle2 className="h-3.5 w-3.5" /> : number}
            </span>
            <span className="min-w-0 truncate">{label}</span>
            {active ? (
              <span className="sr-only"> (current step)</span>
            ) : complete ? (
              <span className="sr-only"> (completed)</span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

export default function OnboardingPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams?.get("token");
  const domain = useMemo(() => decodeOnboardingDomain(token), [token]);
  const profile = domain
    ? ONBOARDING_PROFILES[domain]
    : DEFAULT_ONBOARDING_PROFILE;

  const [loading, setLoading] = useState(true);
  const [contextData, setContextData] = useState<CurrentUserContext | null>(
    null,
  );
  const userData = contextData?.user ?? null;
  const invitation = useMemo(
    () => invitationSummary(contextData),
    [contextData],
  );
  const [step, setStep] = useState(1);
  const [destination, setDestination] = useState("/lobby");

  const onboardMutation = useOnboard(destination);
  const parsedOnboardError = onboardMutation.isError
    ? parseApiError(onboardMutation.error)
    : null;
  const serverFieldErrors = parsedOnboardError?.fieldErrors ?? {};
  const knownOnboardingFields = [
    "first_name",
    "last_name",
    "phone",
    "address",
    "password",
    "confirm_password",
  ];
  const hasUnmappedOnboardingError = Object.keys(serverFieldErrors).some(
    (field) => !knownOnboardingFields.includes(field),
  );
  const onboardError =
    parsedOnboardError &&
    (Object.keys(serverFieldErrors).length === 0 ||
      hasUnmappedOnboardingError)
      ? parsedOnboardError.message
      : null;
  const { clearAuth, setAuth } = useAuthStore();

  const {
    register,
    handleSubmit,
    formState: { errors },
    setError,
    setValue,
    trigger,
    watch,
  } = useForm<OnboardingValues>({
    resolver: zodResolver(onboardingSchema),
    mode: "onBlur",
  });

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    const verify = async () => {
      try {
        clearAuth();
        apiClient.setToken(token);
        const response = await authService.verifyToken();
        const context = response.data;
        setContextData(context);
        setDestination(onboardingDestination(context, domain));

        // The link is an invitation, not a second registration. Somebody who
        // already has an account should be signed in and taken to the workspace
        // the invitation is for, rather than asked to create a password the
        // server will refuse.
        if (context.user.onboarded) {
          const login = await authService.onboardingLogin(token);
          useAppStore.getState().resetTenantContext();
          setAuth(login.data.user, login.data.token);
          apiClient.setToken(login.data.token);
          router.replace(onboardingDestination(context, domain));
          return;
        }

        // Pre-fill form
        setValue("first_name", context.user.first_name || "");
        setValue("last_name", context.user.last_name || "");
        setValue("phone", context.user.phone || "");
        setValue("address", context.user.address || "");
      } catch {
        // The invitation card below explains the invalid link.
      } finally {
        setLoading(false);
      }
    };

    verify();
  }, [token, router, setValue, clearAuth, setAuth, domain]);

  const nextStep = async () => {
    // Address is rendered on the security step, so it is validated at submit.
    const isValid = await trigger(["first_name", "last_name", "phone"]);
    if (isValid) {
      setStep(2);
    }
  };

  const prevStep = () => {
    setStep(1);
  };

  const onSubmit = (data: OnboardingValues) => {
    const address = data.address?.trim() || null;
    if (profile.addressRequired && !address) {
      setError("address", {
        type: "manual",
        message: profile.addressRequiredMessage,
      });
      return;
    }
    onboardMutation.mutate({
      ...data,
      address: address || undefined,
      email: userData?.email,
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-10 w-10 animate-spin text-[var(--vms-action)] motion-reduce:animate-none" />
          <p className="text-muted-foreground animate-pulse motion-reduce:animate-none">
            Verifying your invitation...
          </p>
        </div>
      </div>
    );
  }

  if (!token || !userData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md border-dashed">
          <CardHeader className="text-center">
            <div className="mx-auto bg-destructive/10 w-12 h-12 rounded-full flex items-center justify-center mb-4">
              <ShieldCheck className="h-6 w-6 text-destructive" />
            </div>
            <CardTitle>Invalid Invitation</CardTitle>
            <CardDescription>
              This invitation link is invalid or has expired. Please contact
              your estate administrator.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button
              className="w-full"
              onClick={() => router.push("/auth/login")}
            >
              Go to Login
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--vms-canvas)] px-4 py-12 text-[var(--vms-ink)]">
      <div className="relative z-10 mb-10">
        <LogoFull width={220} height={66} />
      </div>

      <Card className="relative z-10 w-full max-w-xl">
        <CardHeader className="space-y-4 border-b border-[var(--vms-line)] px-6 pb-8 pt-8 text-center sm:px-8 sm:pt-10">
          <div className="flex justify-center">
            <div className="rounded-[var(--vms-radius-surface)] bg-[var(--vms-action)] p-4 text-[var(--vms-on-action)]">
              <ShieldCheck className="h-8 w-8" />
            </div>
          </div>
          <div>
            <CardTitle className="text-[28px] font-semibold tracking-[-0.035em]">
              {step === 1 ? profile.stepTitle : "Security Setup"}
            </CardTitle>
            <CardDescription className="text-base mt-2 max-w-xs mx-auto">
              {step === 1
                ? profile.stepDescription
                : profile.securityDescription}
            </CardDescription>
          </div>

          <InvitationDetails summary={invitation} />
          <ActivationSteps step={step} />
        </CardHeader>

        <CardContent className="pt-10 px-8 pb-10">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
            {onboardError ? (
              <InlineAlert tone="danger">{onboardError}</InlineAlert>
            ) : null}
            {step === 1 ? (
              <div className="space-y-6 animate-in slide-in-from-right-8 duration-500 motion-reduce:animate-none">
                <div className="grid grid-cols-2 gap-5">
                  <Input
                    id="first_name"
                    label="First Name"
                    {...register("first_name")}
                    error={
                      errors.first_name?.message ||
                      serverFieldErrors.first_name
                    }
                    placeholder="John"
                    icon={User}
                  />
                  <Input
                    id="last_name"
                    label="Last Name"
                    {...register("last_name")}
                    error={
                      errors.last_name?.message ||
                      serverFieldErrors.last_name
                    }
                    placeholder="Doe"
                    icon={User}
                  />
                </div>
                <Input
                  label="Email Address"
                  value={userData.email || ""}
                  readOnly={true}
                  disabled={true}
                  className="bg-muted/40 cursor-not-allowed border-dashed"
                  icon={Mail}
                  description="Your registered email address"
                />
                <Input
                  id="phone"
                  label="Phone Number"
                  {...register("phone")}
                  error={errors.phone?.message || serverFieldErrors.phone}
                  placeholder="+234..."
                  icon={Phone}
                />

                <Button
                  type="button"
                  onClick={nextStep}
                  className="w-full h-14 text-lg font-semibold group"
                >
                  Continue to Security
                  <ChevronRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
                </Button>
              </div>
            ) : (
              <div className="space-y-6 animate-in slide-in-from-right-8 duration-500 motion-reduce:animate-none">
                <Input
                  id="address"
                  label={profile.addressLabel}
                  {...register("address")}
                  error={
                    errors.address?.message || serverFieldErrors.address
                  }
                  placeholder={profile.addressPlaceholder}
                  description={profile.addressDescription}
                  icon={MapPin}
                />
                <div className="space-y-4">
                  <PasswordInput
                    id="password"
                    label="Create Password"
                    {...register("password")}
                    error={
                      errors.password?.message || serverFieldErrors.password
                    }
                    placeholder="Min 8 characters"
                  />
                  <PasswordInput
                    id="confirm_password"
                    label="Confirm Password"
                    {...register("confirm_password")}
                    error={
                      errors.confirm_password?.message ||
                      serverFieldErrors.confirm_password ||
                      serverFieldErrors.password
                    }
                    placeholder="Repeat your password"
                  />
                </div>

                <div className="flex gap-4 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={prevStep}
                    aria-label="Previous activation step"
                    className="h-14 px-6 border-muted-foreground/20 hover:bg-muted"
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </Button>
                  <Button
                    type="submit"
                    className="flex-1 h-14 text-lg font-bold "
                    isLoading={onboardMutation.isPending}
                  >
                    {onboardMutation.isPending
                      ? "Activating..."
                      : "Complete Activation"}
                    {!onboardMutation.isPending && (
                      <CheckCircle2 className="ml-2 h-5 w-5" />
                    )}
                  </Button>
                </div>
              </div>
            )}

            <p className="text-center text-xs text-muted-foreground/80 leading-relaxed px-4">
              By activating your account, you agree to our{" "}
              <span className="font-medium text-[var(--vms-action)]">
                Terms of Service
              </span>{" "}
              and{" "}
              <span className="font-medium text-[var(--vms-action)]">
                Privacy Policy
              </span>
              .
            </p>
          </form>
        </CardContent>
      </Card>

      <div className="relative z-10 mt-10 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] px-6 py-3 text-center text-sm text-[var(--vms-ink-muted)]">
        Need help?{" "}
        <span className="font-semibold text-[var(--vms-action)]">
          Contact Support
        </span>
        <span className="mx-3 opacity-30">|</span>
        Already active?{" "}
        <button
          onClick={() => {
            clearAuth();
            router.push("/auth/login");
          }}
          className="font-semibold text-[var(--vms-action)] hover:underline"
        >
          Sign In
        </button>
      </div>
    </div>
  );
}
