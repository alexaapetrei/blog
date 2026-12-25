import type { CubMode } from "./contract.ts";
import type { SpaceChaseController } from "./space-chase-scene.ts";

const currentCubMode = (): CubMode =>
  document.documentElement.dataset.theme === "day" ? "day" : "night";

const isLowPowerDevice = (): boolean => {
  const nav = navigator as Navigator & { readonly deviceMemory?: number };
  return (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 2;
};

const prefersReducedMotion = (): boolean =>
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const noop = (): void => {
  void 0;
};

export const mountSpaceChase = (root: HTMLElement): (() => void) => {
  const placeholder = root.querySelector<HTMLCanvasElement>(
    "[data-chase-canvas]"
  );
  if (
    placeholder === null ||
    typeof IntersectionObserver !== "function" ||
    typeof ResizeObserver !== "function"
  ) {
    return noop;
  }

  let controller: SpaceChaseController | undefined;
  let stopped = false;
  let started = false;
  let visible = false;

  const syncActive = () => {
    controller?.setActive(visible && document.visibilityState === "visible");
  };

  const handleFailure = () => {
    root.dataset.chaseReady = "false";
    controller?.dispose();
    controller = undefined;
  };

  const start = async () => {
    started = true;
    const module = await import("./space-chase-scene.ts");
    if (stopped) {
      return;
    }
    const acquired = await module.acquireSpaceChase(placeholder, {
      mode: currentCubMode(),
      reducedMotion: prefersReducedMotion(),
      lowPower: isLowPowerDevice(),
    });
    if (stopped) {
      acquired.detach();
      return;
    }
    controller = acquired;
    root.dataset.chaseReady = "true";
    syncActive();
  };

  const intersection = new IntersectionObserver(
    (entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      if (visible && !started) {
        start().catch(handleFailure);
      }
      syncActive();
    },
    { rootMargin: "240px" }
  );
  intersection.observe(root);

  const themeObserver = new MutationObserver(() => {
    controller?.setMode(currentCubMode());
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });

  const onBeforePreparation = () => {
    controller?.setActive(false);
  };

  document.addEventListener("visibilitychange", syncActive);
  document.addEventListener("astro:before-preparation", onBeforePreparation);

  return () => {
    stopped = true;
    intersection.disconnect();
    themeObserver.disconnect();
    document.removeEventListener("visibilitychange", syncActive);
    document.removeEventListener(
      "astro:before-preparation",
      onBeforePreparation
    );
    controller?.detach();
    controller = undefined;
  };
};
