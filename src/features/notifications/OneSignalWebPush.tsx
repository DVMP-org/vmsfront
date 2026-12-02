"use client";

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAppStore } from "@/store/app-store";
import { useAuthStore } from "@/store/auth-store";
import {
  getPushConfig,
  registerWebPushDevice,
  revokeWebPushDevice,
  type WebPushDeviceRegistration,
} from "./api";
import { initializeOneSignal } from "./onesignal-web";

/** Initializes org push only after authentication and the organization are known. */
export function OneSignalWebPush() {
  const queryClient = useQueryClient();
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state._hasHydrated);
  const organizationSlug = useAppStore((state) => state.organization?.slug);
  const registeredDevice = useRef<{
    id: string;
    token: string;
    userId: string;
    organizationSlug: string;
  } | null>(null);

  useEffect(() => {
    if (!hasHydrated) return;
    if (!token || !user?.id || !organizationSlug) {
      if (process.env.NODE_ENV !== "production") {
        console.debug(
          `Web push waiting for session context: hydrated=${hasHydrated}, authenticated=${Boolean(token)}, user=${Boolean(user?.id)}, organization=${Boolean(organizationSlug)}`,
        );
      }
      return;
    }
    let active = true;
    let sdkCleanup: (() => void) | undefined;
    let sdkLogout: (() => void) | undefined;

    const revokeRegisteredDevice = async (authToken?: string) => {
      const current = registeredDevice.current;
      if (!current || current.userId !== String(user.id)) return;
      registeredDevice.current = null;
      try {
        await revokeWebPushDevice(current.id, authToken);
      } catch (error) {
        console.error("Could not revoke this browser's push registration", error);
      }
    };

    const onAuthClearing = (event: Event) => {
      const detail = (event as CustomEvent<{ userId?: string; token?: string }>).detail;
      if (detail?.userId !== String(user.id)) return;
      void revokeRegisteredDevice(detail.token);
      sdkLogout?.();
    };
    window.addEventListener("vms:auth-clearing", onAuthClearing);

    const start = async () => {
      try {
        const config = await getPushConfig();
        if (!active) return;
        if (config.provider?.toLowerCase() !== "onesignal" || !config.app_id) {
          if (process.env.NODE_ENV !== "production") {
            console.warn(
              `Web push config unavailable: provider=${config.provider ?? "null"}, appId=${Boolean(config.app_id)}`,
            );
          }
          return;
        }

        console.log("Initializing OneSignal for organization:", organizationSlug);

        const sdk = await initializeOneSignal(config.app_id);
        sdkLogout = () => {
          void sdk.logout().catch((error) =>
            console.error("Could not clear the OneSignal user session", error),
          );
        };
        if (!active || !sdk.Notifications.isPushSupported()) return;
        const onForegroundPush = (event: {
          notification?: { title?: string; body?: string };
        }) => {
          if (process.env.NODE_ENV !== "production") {
            console.info("OneSignal push received by this browser", {
              title: event.notification?.title,
            });
          }
          void queryClient.invalidateQueries({ queryKey: ["notifications"] });
        };
        const onPushClick = () => {
          void queryClient.invalidateQueries({ queryKey: ["notifications"] });
        };
        sdk.Notifications.addEventListener(
          "foregroundWillDisplay",
          onForegroundPush,
        );
        sdk.Notifications.addEventListener("click", onPushClick);
        sdkCleanup = () => {
          sdk.Notifications.removeEventListener(
            "foregroundWillDisplay",
            onForegroundPush,
          );
          sdk.Notifications.removeEventListener("click", onPushClick);
        };
        const externalId = String(user.id);
        if (sdk.User.externalId !== externalId) {
          try {
            await sdk.login(externalId);
          } catch (error) {
            // OneSignal can respond with a 409 while resolving an external ID
            // that already belongs to an existing User. Its SDK normally
            // switches to that User; accept the response only if the SDK
            // confirms that the requested identity is now active.
            if (sdk.User.externalId !== externalId) throw error;
          }
        }

        const syncDevice = async (
          subscription: {
            id: string | null | undefined;
            optedIn: boolean | undefined;
          } = sdk.User.PushSubscription,
        ) => {
          if (!active) return;
          const current = registeredDevice.current;
          if (!subscription.optedIn || !subscription.id) {
            if (
              current?.userId === String(user.id) &&
              current.organizationSlug === organizationSlug
            ) {
              await revokeRegisteredDevice();
            }
            return;
          }
          if (
            current &&
            (current.token !== subscription.id ||
              current.organizationSlug !== organizationSlug ||
              current.userId !== String(user.id))
          ) {
            await revokeRegisteredDevice();
          }
          const body: WebPushDeviceRegistration = {
            token: subscription.id,
            platform: "web",
            device_name: navigator.platform.slice(0, 120) || "Web browser",
            app_version: process.env.NEXT_PUBLIC_APP_VERSION || "web",
          };
          try {
            const device = await registerWebPushDevice(body);
            if (!active) {
              await revokeWebPushDevice(device.id);
              return;
            }
            registeredDevice.current = {
              id: device.id,
              token: subscription.id,
              userId: String(user.id),
              organizationSlug,
            };
          } catch (error) {
            console.error("Could not register this browser for push", error);
          }
        };

        const onSubscriptionChange = (event: {
          current: { id: string | null | undefined; optedIn: boolean | undefined };
        }) => {
          void syncDevice(event.current);
        };
        sdk.User.PushSubscription.addEventListener("change", onSubscriptionChange);
        const removeSubscriptionListener = () =>
          sdk.User.PushSubscription.removeEventListener("change", onSubscriptionChange);
        const removeNotificationListeners = sdkCleanup;
        sdkCleanup = () => {
          removeSubscriptionListener();
          removeNotificationListeners?.();
        };

        await syncDevice();
        if (
          active &&
          !sdk.User.PushSubscription.optedIn &&
          sdk.Notifications.permissionNative !== "denied"
        ) {
          // OneSignal's soft prompt leads to the native browser permission prompt.
          // `force` lets an enabled organization show its prompt again on reload.
          await sdk.Slidedown.promptPush({ force: true });
          await syncDevice();
        }
      } catch (error) {
        console.error("Could not initialize OneSignal for this organization", error);
      }
    };

    void start();
    return () => {
      active = false;
      sdkCleanup?.();
      window.removeEventListener("vms:auth-clearing", onAuthClearing);
      void revokeRegisteredDevice();
    };
  }, [hasHydrated, organizationSlug, queryClient, token, user?.id]);

  return null;
}
