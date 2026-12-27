"use client";

import { useEffect, useRef } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import { useSocialCallback } from "@/hooks/use-auth";
import { motion } from "framer-motion";
import { titleCase } from "@/lib/strings";
import { consumeOAuthState } from "@/lib/oauth-state";
import { toast } from "sonner";

export default function SocialCallbackPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { mutate: handleCallback, isError } = useSocialCallback();
  const hasTriggered = useRef(false);

  useEffect(() => {
    const provider = params?.provider as string;
    const code = searchParams?.get("code");
    const state = searchParams?.get("state");
    const providerError = searchParams?.get("error");

    if (!provider || hasTriggered.current) return;
    hasTriggered.current = true;

    const expectedState = consumeOAuthState(provider);
    window.history.replaceState(null, "", window.location.pathname);

    if (providerError) {
      toast.error("Google sign-in was cancelled or could not be completed.");
      router.replace("/auth/login");
    } else if (code && state && expectedState && state === expectedState) {
      handleCallback({ provider, code, state });
    } else {
      toast.error("Google sign-in could not be verified. Please try again.");
      router.replace("/auth/login");
    }
  }, [params?.provider, searchParams, handleCallback, router]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full bg-card p-8 rounded-2xl border border-border shadow-xl text-center space-y-6"
      >
        <div className="relative w-20 h-20 mx-auto">
          <div className="absolute inset-0 rounded-full border-4 border-primary/20" />
          <motion.div
            className="absolute inset-0 rounded-full border-4 border-primary border-t-transparent"
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          />
        </div>

        <h1 className="text-2xl font-bold tracking-tight">Authenticating...</h1>

        <p className="text-muted-foreground">
          Please wait while we complete your sign-in with{" "}
          {titleCase(
            Array.isArray(params?.provider)
              ? params.provider[0]
              : params?.provider,
          )}
          .
        </p>

        {isError && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-destructive text-sm font-medium"
          >
            Something went wrong. Redirecting you back...
          </motion.p>
        )}
      </motion.div>
    </div>
  );
}
