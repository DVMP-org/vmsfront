"use client";

import { useState } from "react";
import Link from "next/link";
import { useForgotPassword } from "@/hooks/use-auth";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Mail, ArrowLeft, CheckCircle2 } from "lucide-react";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { motion, AnimatePresence } from "framer-motion";
import { parseApiError } from "@/lib/error-utils";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const forgotPassword = useForgotPassword();

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (forgotPassword.isError) forgotPassword.reset();

    if (!email) {
      setFieldErrors({
        email: "Please enter the email associated with your account.",
      });
      return;
    }
    setFieldErrors({});

    forgotPassword.mutate(
      { email },
      {
        onSuccess: () => {
          setSubmitted(true);
        },
        onError: (err: unknown) => {
          const parsed = parseApiError(err);
          const serverFieldErrors = parsed.fieldErrors;
          const knownFields = ["email"];
          const hasUnmapped = Object.keys(serverFieldErrors).some(
            (field) => !knownFields.includes(field),
          );
          setSubmitted(false);
          setFieldErrors(
            Object.fromEntries(
              Object.entries(serverFieldErrors).filter(([field]) =>
                knownFields.includes(field),
              ),
            ),
          );
          setError(
            Object.keys(serverFieldErrors).length === 0 || hasUnmapped
              ? parsed.message
              : null,
          );
        },
      },
    );
  };

  return (
    <AuthLayout
      title="Reset password"
      description="Enter your email to receive a secure reset link"
    >
      <AnimatePresence mode="wait">
        {submitted ? (
          <motion.div
            key="success"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-8 space-y-6"
          >
            <div className="mx-auto w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center">
              <CheckCircle2 className="h-10 w-10 text-[var(--vms-success)]" />
            </div>
            <div className="space-y-2">
              <h3 className="text-xl font-bold">Check your email</h3>
              <p className="text-muted-foreground">
                We&apos;ve sent a password reset link to{" "}
                <span className="font-semibold text-foreground">{email}</span>.
              </p>
            </div>
            <Link
              href="/auth/login"
              className="group mt-8 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--vms-action)] hover:underline"
            >
              <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
              Back to login
            </Link>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onSubmit={handleSubmit}
            className="space-y-6"
          >
            {error ? <InlineAlert tone="danger">{error}</InlineAlert> : null}

            <Input
              type="email"
              label="Email Address"
              placeholder="you@example.com"
              icon={Mail}
              value={email}
              error={fieldErrors.email}
              onChange={(event) => {
                setEmail(event.target.value);
                setError(null);
                if (fieldErrors.email) setFieldErrors({});
                if (forgotPassword.isError) forgotPassword.reset();
              }}
              required
              className="h-12"
            />

            <Button
              type="submit"
              className="w-full h-12 text-base font-semibold shadow-lg shadow-primary/20 transition-all active:scale-[0.98]"
              isLoading={forgotPassword.isPending}
            >
              Send Reset Link
            </Button>

            <div className="text-center pt-2">
              <Link
                href="/auth/login"
                className="group inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--vms-ink-muted)] transition-colors hover:text-[var(--vms-ink)]"
              >
                <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
                Back to login
              </Link>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </AuthLayout>
  );
}
