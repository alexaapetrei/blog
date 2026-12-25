import type { CubClip, CubMode } from "./contract.ts";
import type { ObservatoryController } from "./observatory-scene.ts";

const CLIP_LABELS: Readonly<Record<CubClip, string>> = {
  idle: "STARGAZING",
  jump: "BOUNCING",
  wink: "WINKING",
  smile: "SMILING",
};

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

export const mountCubStage = (root: HTMLElement): (() => void) => {
  const placeholder =
    root.querySelector<HTMLCanvasElement>("[data-cub-canvas]");
  const status = root.querySelector<HTMLElement>("[data-cub-status]");
  const trigger = root.querySelector<HTMLButtonElement>("[data-cub-trigger]");
  const video = root.querySelector<HTMLVideoElement>("[data-space-video]");
  const variant = root.dataset.cubVariant === "compact" ? "compact" : "hero";

  const syncVideo = () => {
    if (video === null) {
      return;
    }
    const shouldPlay =
      !prefersReducedMotion() &&
      currentCubMode() === "night" &&
      document.visibilityState === "visible";
    if (shouldPlay) {
      video.play().catch(() => {
        void 0;
      });
    } else {
      video.pause();
    }
  };
  syncVideo();

  if (
    placeholder === null ||
    typeof IntersectionObserver !== "function" ||
    typeof ResizeObserver !== "function"
  ) {
    return noop;
  }

  let controller: ObservatoryController | undefined;
  let boundCanvas: HTMLCanvasElement | undefined;
  let stopped = false;
  let started = false;
  let visible = false;

  const syncActive = () => {
    syncVideo();
    controller?.setActive(visible && document.visibilityState === "visible");
  };

  const setStatus = (clip: CubClip) => {
    if (status !== null) {
      status.textContent = CLIP_LABELS[clip];
    }
  };

  const setHover = (hovering: boolean) => {
    if (boundCanvas !== undefined) {
      boundCanvas.style.cursor = hovering ? "pointer" : "";
    }
  };

  const handleFailure = () => {
    root.dataset.cubReady = "false";
    controller?.dispose();
    controller = undefined;
    boundCanvas = undefined;
  };

  const onContextLost = (event: Event) => {
    event.preventDefault();
    handleFailure();
  };

  const start = async () => {
    started = true;
    const module = await import("./observatory-scene.ts");
    if (stopped) {
      return;
    }
    const acquired = await module.acquireObservatory(placeholder, {
      mode: currentCubMode(),
      variant,
      reducedMotion: prefersReducedMotion(),
      lowPower: isLowPowerDevice(),
      onClipChange: setStatus,
      onHoverCub: setHover,
    });
    if (stopped) {
      acquired.detach();
      return;
    }
    controller = acquired;
    boundCanvas = acquired.canvas;
    boundCanvas.addEventListener("webglcontextlost", onContextLost);
    root.dataset.cubReady = "true";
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
    { rootMargin: "200px" }
  );
  intersection.observe(root);

  const themeObserver = new MutationObserver(() => {
    syncVideo();
    controller?.setMode(currentCubMode());
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });

  const onTrigger = () => {
    controller?.poke();
  };

  const onBeforePreparation = () => {
    video?.pause();
    controller?.setActive(false);
  };

  trigger?.addEventListener("click", onTrigger);
  document.addEventListener("visibilitychange", syncActive);
  document.addEventListener("astro:before-preparation", onBeforePreparation);

  return () => {
    stopped = true;
    video?.pause();
    intersection.disconnect();
    themeObserver.disconnect();
    trigger?.removeEventListener("click", onTrigger);
    boundCanvas?.removeEventListener("webglcontextlost", onContextLost);
    document.removeEventListener("visibilitychange", syncActive);
    document.removeEventListener(
      "astro:before-preparation",
      onBeforePreparation
    );
    controller?.detach();
    controller = undefined;
    boundCanvas = undefined;
  };
};
