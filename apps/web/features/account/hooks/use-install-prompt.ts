"use client";

import { useCallback, useEffect, useState } from "react";

/** The event Chrome and Edge fire when the page may be installed, which Safari never does. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Where the browser is on installing Norish: it cannot say, it may be asked, or it is installed. */
export type InstallState =
  | { kind: "installed" }
  /** The browser offers no install prompt: iOS Safari and Firefox do not, and the reader is told how. */
  | { kind: "noPrompt"; phone: boolean }
  | { kind: "prompt"; install: () => Promise<void> };

function isInstalled(): boolean {
  if (typeof window === "undefined") return false;

  // `standalone` is Chrome's answer; iOS Safari has only the old `navigator.standalone`.
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches ?? false;
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone ?? false;

  return standalone || iosStandalone;
}

/** Where adding to the home screen lives differs by device, so the instructions differ too. */
function isPhone(): boolean {
  if (typeof window === "undefined") return false;

  return window.matchMedia?.("(pointer: coarse)").matches ?? false;
}

/**
 * Whether this browser can install Norish, and how. The event arrives once,
 * early, and is lost if nothing listens for it, so it is captured on the first
 * mount and kept until the reader asks; a prompt is spent once and cannot be
 * replayed, so it is dropped after use.
 *
 * Neither a home screen nor a coarse pointer exists on the server, so both are
 * read in an effect rather than during the first render: the server and the
 * browser agree on what to draw, and the card corrects itself one paint later.
 */
export function useInstallPrompt(): InstallState {
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [phone, setPhone] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      setInstalled(isInstalled());
      setPhone(isPhone());
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      // Chrome shows its own banner if the event is left alone.
      event.preventDefault();
      setPrompt(event as InstallPromptEvent);
    };
    const onInstalled = () => setInstalled(true);

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    const event = prompt;

    if (!event) return;
    // Spent either way: the browser will not answer a second call.
    setPrompt(null);
    await event.prompt();
    await event.userChoice;
  }, [prompt]);

  if (installed) return { kind: "installed" };
  if (!prompt) return { kind: "noPrompt", phone };

  return { kind: "prompt", install };
}
