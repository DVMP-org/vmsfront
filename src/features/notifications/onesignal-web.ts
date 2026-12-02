"use client";

export interface OneSignalSubscriptionState {
  id: string | null | undefined;
  token: string | null | undefined;
  optedIn: boolean | undefined;
}

export interface OneSignalForegroundNotificationEvent {
  notification: {
    title?: string;
    body?: string;
    additionalData?: Record<string, unknown> | null;
    display(): void;
  };
  preventDefault(): void;
}

export interface OneSignalNotificationClickEvent {
  notification: {
    title?: string;
    body?: string;
    additionalData?: Record<string, unknown> | null;
  };
}

export interface OneSignalWebSdk {
  init(options: {
    appId: string;
    serviceWorkerPath: string;
    serviceWorkerParam: { scope: string };
    promptOptions: { slidedown: { prompts: Array<{ type: "push"; autoPrompt: false }> } };
  }): Promise<void>;
  login(externalId: string): Promise<void>;
  logout(): Promise<void>;
  Notifications: {
    isPushSupported(): boolean;
    permissionNative: NotificationPermission;
    addEventListener(
      event: "foregroundWillDisplay",
      listener: (event: OneSignalForegroundNotificationEvent) => void,
    ): void;
    addEventListener(
      event: "click",
      listener: (event: OneSignalNotificationClickEvent) => void,
    ): void;
    removeEventListener(
      event: "foregroundWillDisplay",
      listener: (event: OneSignalForegroundNotificationEvent) => void,
    ): void;
    removeEventListener(
      event: "click",
      listener: (event: OneSignalNotificationClickEvent) => void,
    ): void;
  };
  Slidedown: {
    promptPush(options?: { force?: boolean }): Promise<void>;
  };
  User: {
    externalId: string | null | undefined;
    PushSubscription: {
      id: string | null | undefined;
      optedIn: boolean | undefined;
      addEventListener(
        event: "change",
        listener: (state: {
          current: OneSignalSubscriptionState;
          previous: OneSignalSubscriptionState;
        }) => void,
      ): void;
      removeEventListener(
        event: "change",
        listener: (state: {
          current: OneSignalSubscriptionState;
          previous: OneSignalSubscriptionState;
        }) => void,
      ): void;
    };
  };
}

declare global {
  interface Window {
    OneSignalDeferred?: Array<(sdk: OneSignalWebSdk) => void>;
  }
}

let sdkPromise: Promise<OneSignalWebSdk> | null = null;
let sdkAppId: string | null = null;

/** Load and initialize the OneSignal browser SDK once for this page origin. */
export function initializeOneSignal(appId: string): Promise<OneSignalWebSdk> {
  if (sdkPromise) {
    if (sdkAppId !== appId) {
      return Promise.reject(
        new Error("Only one OneSignal app can be initialized per website origin."),
      );
    }
    return sdkPromise;
  }

  sdkAppId = appId;
  sdkPromise = new Promise<OneSignalWebSdk>((resolve, reject) => {
    window.OneSignalDeferred = window.OneSignalDeferred || [];
    window.OneSignalDeferred.push(async (sdk) => {
      try {
        await sdk.init({
          appId,
          // Always resolve from the site root. A relative path is interpreted
          // under the current route (for example /workspace/{placeId}/).
          serviceWorkerPath: "/OneSignalSDKWorker.js",
          serviceWorkerParam: { scope: "/" },
          promptOptions: {
            slidedown: {
              prompts: [{ type: "push", autoPrompt: false }],
            },
          },
        });
        resolve(sdk);
      } catch (error) {
        sdkPromise = null;
        sdkAppId = null;
        reject(error);
      }
      console.log("OneSignal web SDK initialized for appId:", appId);
    });

    let script = document.querySelector<HTMLScriptElement>(
      'script[data-onesignal-web-sdk="true"]',
    );
    if (!script) {
      script = document.createElement("script");
      script.src = "https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js";
      script.async = true;
      script.dataset.onesignalWebSdk = "true";
      script.onerror = () => {
        sdkPromise = null;
        sdkAppId = null;
        reject(new Error("OneSignal web SDK failed to load."));
      };
      document.head.appendChild(script);
    }
  });

  return sdkPromise;
}
