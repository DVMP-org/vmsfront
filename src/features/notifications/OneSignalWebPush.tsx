"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAppStore } from "@/store/app-store";
import { useAuthStore } from "@/store/auth-store";
import {
  getPushConfig,
  registerWebPushDevice,
  revokeWebPushDevice,
  type WebPushDeviceRegistration,
} from "./api";
import {
  initializeOneSignal,
  type OneSignalForegroundNotificationEvent,
  type OneSignalSubscriptionState,
} from "./onesignal-web";

export type WebPushState =
  | "checking"
  | "unavailable"
  | "not-subscribed"
  | "subscribed"
  | "blocked"
  | "unsupported"
  | "error";

type PushSubscriptionSnapshot = Pick<OneSignalSubscriptionState, "id" | "optedIn">;

type WebPushContextValue = {
  state: WebPushState;
  requesting: boolean;
  requestPermission: () => Promise<void>;
};

const WebPushContext = createContext<WebPushContextValue>({
  state: "checking",
  requesting: false,
  requestPermission: async () => undefined,
});

export function useWebPush() {
  return useContext(WebPushContext);
}

/** Initializes org push only after authentication and the organization are known. */
export function OneSignalWebPush({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state._hasHydrated);
  const organizationSlug = useAppStore((state) => state.organization?.slug);
  const [pushState, setPushState] = useState<WebPushState>("checking");
  const [requesting, setRequesting] = useState(false);
  const [initializationAttempt, setInitializationAttempt] = useState(0);
  const sdkRef = useRef<Awaited<ReturnType<typeof initializeOneSignal>> | null>(null);
  const syncDeviceRef = useRef<(() => Promise<boolean>) | null>(null);
  const registeredDevice = useRef<{
    id: string;
    token: string;
    userId: string;
    organizationSlug: string;
  } | null>(null);

  const requestPermission = useCallback(async () => {
    const sdk = sdkRef.current;
    if (requesting) return;
    if (!sdk) {
      setPushState("checking");
      setInitializationAttempt((attempt) => attempt + 1);
      return;
    }
    const isPermissionDenied = () =>
      sdk.Notifications.permissionNative === "denied";
    if (isPermissionDenied()) {
      setPushState("blocked");
      return;
    }
    setRequesting(true);
    try {
      // Keep permission prompts inside a user gesture; browsers can suppress
      // prompts initiated automatically during page load.
      await sdk.Slidedown.promptPush({ force: true });
      const registered = await syncDeviceRef.current?.();
      setPushState(
        registered &&
          sdk.User.PushSubscription.optedIn &&
          sdk.User.PushSubscription.id
          ? "subscribed"
          : sdk.User.PushSubscription.optedIn && sdk.User.PushSubscription.id
            ? "error"
          : isPermissionDenied()
            ? "blocked"
            : "not-subscribed",
      );
    } catch (error) {
      console.error("Could not request browser push permission", error);
      setPushState("error");
    } finally {
      setRequesting(false);
    }
  }, [requesting]);

  useEffect(() => {
    if (!hasHydrated) {
      setPushState("checking");
      return;
    }
    if (!token || !user?.id || !organizationSlug) {
      setPushState("unavailable");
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
          setPushState("unavailable");
          if (process.env.NODE_ENV !== "production") {
            console.warn(
              `Web push config unavailable: provider=${config.provider ?? "null"}, appId=${Boolean(config.app_id)}`,
            );
          }
          return;
        }

        console.log("Initializing OneSignal for organization:", organizationSlug);

        const sdk = await initializeOneSignal(config.app_id);
        sdkRef.current = sdk;
        const isBrowserPermissionDenied = () =>
          sdk.Notifications.permissionNative === "denied";
        sdkLogout = () => {
          void sdk.logout().catch((error) =>
            console.error("Could not clear the OneSignal user session", error),
          );
        };
        if (!active) return;
        if (!sdk.Notifications.isPushSupported()) {
          setPushState("unsupported");
          return;
        }
        const onForegroundPush = (event: OneSignalForegroundNotificationEvent) => {
          const title = event.notification?.title?.trim() || "New notification";
          const body = event.notification?.body?.trim();
          const isVisible = document.visibilityState === "visible";
          if (process.env.NODE_ENV !== "production") {
            console.info(
              "OneSignal push reached the foreground page",
              {
                title: event.notification?.title,
                hasBody: Boolean(body),
                permission: sdk.Notifications.permissionNative,
                visibility: document.visibilityState,
              },
            );
          }
          if (isVisible) {
            // Replace the native foreground banner with an in-app alert so the
            // message is visible while the user is already working in VMS.
            // Background pushes continue through OneSignal's service worker.
            event.preventDefault();
            toast.message(title, {
              description: body || "Open notifications to view the latest update.",
              duration: 8000,
              action: {
                label: "View",
                onClick: () => window.location.assign("/notifications"),
              },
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
          subscription: PushSubscriptionSnapshot = sdk.User.PushSubscription,
        ) => {
          if (!active) return false;
          const current = registeredDevice.current;
          if (!subscription.optedIn || !subscription.id) {
            if (
              current?.userId === String(user.id) &&
              current.organizationSlug === organizationSlug
            ) {
              await revokeRegisteredDevice();
            }
            return false;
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
              return false;
            }
            registeredDevice.current = {
              id: device.id,
              token: subscription.id,
              userId: String(user.id),
              organizationSlug,
            };
            return true;
          } catch (error) {
            console.error("Could not register this browser for push", error);
            return false;
          }
        };

        const updatePushState = async (
          subscription: PushSubscriptionSnapshot = sdk.User.PushSubscription,
        ) => {
          const registered = await syncDevice(subscription);
          if (!active) return registered;
          setPushState(
            subscription.optedIn && subscription.id
              ? registered
                ? "subscribed"
                : "error"
              : isBrowserPermissionDenied()
                ? "blocked"
                : "not-subscribed",
          );
          return registered;
        };
        syncDeviceRef.current = updatePushState;
        const onSubscriptionChange = (event: {
          current: { id: string | null | undefined; optedIn: boolean | undefined };
        }) => {
          void updatePushState(event.current);
        };
        sdk.User.PushSubscription.addEventListener("change", onSubscriptionChange);
        const removeSubscriptionListener = () =>
          sdk.User.PushSubscription.removeEventListener("change", onSubscriptionChange);
        const removeNotificationListeners = sdkCleanup;
        sdkCleanup = () => {
          removeSubscriptionListener();
          removeNotificationListeners?.();
        };

        await updatePushState();
      } catch (error) {
        setPushState("error");
        console.error("Could not initialize OneSignal for this organization", error);
      }
    };

    void start();
    return () => {
      active = false;
      sdkCleanup?.();
      sdkRef.current = null;
      syncDeviceRef.current = null;
      window.removeEventListener("vms:auth-clearing", onAuthClearing);
      void revokeRegisteredDevice();
    };
  }, [hasHydrated, initializationAttempt, organizationSlug, queryClient, token, user?.id]);

  return (
    <WebPushContext.Provider
      value={{ state: pushState, requesting, requestPermission }}
    >
      {children}
    </WebPushContext.Provider>
  );
}
