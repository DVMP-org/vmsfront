"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, QrCode, X } from "lucide-react";
import { Button } from "@/components/ui/Button";

function QrCameraScanner({ onCode }: { onCode: (value: string) => void }) {
  const scannerRef = useRef<{
    stop: () => Promise<void>;
    clear: () => void;
  } | null>(null);
  const [active, setActive] = useState(false);
  const [error, setError] = useState("");

  useEffect(
    () => () => {
      void scannerRef.current?.stop().catch(() => undefined);
      scannerRef.current?.clear();
      scannerRef.current = null;
    },
    [],
  );

  async function start() {
    setError("");
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const scanner = new Html5Qrcode("checkpoint-qr-reader");
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decoded) => {
          onCode(decoded);
          setActive(false);
          void scanner.stop().catch(() => undefined);
        },
        () => undefined,
      );
      setActive(true);
    } catch {
      scannerRef.current?.clear();
      scannerRef.current = null;
      setActive(false);
      setError(
        "The camera could not start. Enter the invitation ID or badge code instead.",
      );
    }
  }

  async function stop() {
    await scannerRef.current?.stop().catch(() => undefined);
    scannerRef.current?.clear();
    scannerRef.current = null;
    setActive(false);
  }

  return (
    <div className="checkpoint-camera">
      <div id="checkpoint-qr-reader" className="checkpoint-camera-reader" />
      {!active ? (
        <div className="checkpoint-camera-placeholder">
          <span>
            <QrCode aria-hidden="true" />
          </span>
          <strong>Scan an invitation or badge</strong>
          <p>
            Use the device camera when the credential is available as a QR code.
          </p>
          <Button type="button" size="sm" onClick={() => void start()}>
            <Camera aria-hidden="true" />
            Start camera
          </Button>
        </div>
      ) : (
        <Button
          type="button"
          size="sm"
          variant="light-outlined"
          className="checkpoint-camera-stop"
          onClick={() => void stop()}
        >
          Stop camera
        </Button>
      )}
      {error ? (
        <p className="checkpoint-camera-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Full-screen scanner with a moving beam so the operator can tell at a glance
 * that the camera is live. Any decoded value lands in the credential field.
 */
export function ScannerOverlay({
  onClose,
  onCode,
}: {
  onClose: () => void;
  onCode: (value: string) => void;
}) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Scan access credential"
        className="w-full max-w-sm rounded-[var(--vms-radius-overlay)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 shadow-[var(--vms-shadow-overlay)]"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--vms-ink)]">
              Scan QR code
            </h2>
            <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
              Point the camera at the invitation or badge code.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner"
            className="grid h-8 w-8 place-items-center rounded-md text-[var(--vms-ink-muted)] transition hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
        <div className="checkpoint-scan-frame mt-3">
          <QrCameraScanner onCode={onCode} />
          <span aria-hidden="true" className="checkpoint-scan-corner tl" />
          <span aria-hidden="true" className="checkpoint-scan-corner tr" />
          <span aria-hidden="true" className="checkpoint-scan-corner bl" />
          <span aria-hidden="true" className="checkpoint-scan-corner br" />
          <span aria-hidden="true" className="checkpoint-scan-beam" />
        </div>
        <p className="mt-3 text-center text-[11px] text-[var(--vms-ink-muted)]">
          Codes are read automatically — no need to press anything.
        </p>
      </div>
    </div>
  );
}
