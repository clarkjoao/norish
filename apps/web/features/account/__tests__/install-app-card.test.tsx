/**
 * The install card: the browser's own install button where it offers one, the
 * browser's instructions where it does not, and a plain word once Norish is
 * already installed.
 */
import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import "@testing-library/jest-dom";

import InstallAppCard from "@/features/account/components/install-app-card";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
}));

/** A stand-in for the event Chrome fires, which no test can make a browser fire. */
function installEvent(outcome: "accepted" | "dismissed" = "accepted") {
  const prompt = vi.fn().mockResolvedValue(undefined);
  const event = new Event("beforeinstallprompt") as Event & {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: string }>;
  };

  event.prompt = prompt;
  event.userChoice = Promise.resolve({ outcome });

  return { event, prompt };
}

function setDisplayMode(mode: "standalone" | "browser") {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: query.includes("display-mode: standalone") ? mode === "standalone" : false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  });
}

describe("InstallAppCard", () => {
  it("offers the browser's own install button once the browser says it may be asked", async () => {
    setDisplayMode("browser");
    const { event } = installEvent();

    render(<InstallAppCard />);
    // Nothing to press until the browser says so, and instructions until then.
    expect(screen.queryByTestId("install-button")).not.toBeInTheDocument();

    await act(async () => {
      window.dispatchEvent(event);
    });

    expect(screen.getByTestId("install-button")).toHaveTextContent("button");
    expect(screen.queryByTestId("install-instructions")).not.toBeInTheDocument();
  });

  it("says nothing more after the install is accepted", async () => {
    setDisplayMode("browser");
    const { event, prompt } = installEvent("accepted");

    render(<InstallAppCard />);
    await act(async () => {
      window.dispatchEvent(event);
    });
    await act(async () => {
      screen.getByTestId("install-button").click();
    });

    expect(prompt).toHaveBeenCalledOnce();
    // The prompt is spent, and the browser offers no second one.
    expect(screen.queryByTestId("install-button")).not.toBeInTheDocument();
  });

  it("tells the reader where the browser has no prompt to offer", () => {
    setDisplayMode("browser");

    render(<InstallAppCard />);

    // iOS Safari and Firefox never fire the event, so the card explains the taps.
    expect(screen.getByTestId("install-instructions")).toHaveTextContent("desktopInstructions");
  });

  it("says Norish is installed, and offers nothing, from inside the installed app", async () => {
    setDisplayMode("standalone");

    render(<InstallAppCard />);

    await act(async () => {
      await new Promise(requestAnimationFrame);
    });

    expect(screen.getByTestId("install-installed")).toHaveTextContent("installed");
    expect(screen.queryByTestId("install-button")).not.toBeInTheDocument();
  });
});
