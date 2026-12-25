import { Group, PerspectiveCamera, Scene, WebGLRenderer } from "three";

import type { CubMode } from "./contract.ts";
import {
  createBearPose,
  createGlbBearRig,
  loadBearSkinTextures,
  loadBearTemplate,
  loadRoastChickenTemplate,
  setupBearStudio,
} from "./glb-bear.ts";
import type { BearExpression } from "./glb-bear.ts";
import { sampleSpaceChasePose } from "./procedural.ts";

export interface SpaceChaseOptions {
  readonly mode: CubMode;
  readonly reducedMotion: boolean;
  readonly lowPower: boolean;
}

export interface SpaceChaseController {
  readonly canvas: HTMLCanvasElement;
  readonly attach: (
    placeholder: HTMLCanvasElement,
    options: SpaceChaseOptions
  ) => void;
  readonly detach: () => void;
  readonly boost: () => void;
  readonly setMode: (mode: CubMode) => void;
  readonly setActive: (active: boolean) => void;
  readonly dispose: () => void;
}

const PASS_DURATION = 12;
const CHICKEN_SCALE = 1.68;
const CUB_SCALE = 0.92;
const SPACING = 2.2;

let sharedChase: Promise<SpaceChaseController> | undefined;

const createSharedChase = async (
  ownedCanvas: HTMLCanvasElement,
  options: SpaceChaseOptions
): Promise<SpaceChaseController> => {
  try {
    return await createSpaceChase(ownedCanvas, options);
  } catch (error) {
    sharedChase = undefined;
    throw error;
  }
};

export const acquireSpaceChase = async (
  placeholder: HTMLCanvasElement,
  options: SpaceChaseOptions
): Promise<SpaceChaseController> => {
  if (sharedChase === undefined) {
    const ownedCanvas = document.createElement("canvas");
    sharedChase = createSharedChase(ownedCanvas, options);
  }
  const controller = await sharedChase;
  controller.attach(placeholder, options);
  return controller;
};

const makeCenterPivot = (child: Group): Group => {
  const pivot = new Group();
  child.position.set(0, -1, 0);
  pivot.add(child);
  return pivot;
};

const createSpaceChase = async (
  canvas: HTMLCanvasElement,
  initialOptions: SpaceChaseOptions
): Promise<SpaceChaseController> => {
  const [bearTemplate, runaTextures, alfTextures, chickenTemplate] =
    await Promise.all([
      loadBearTemplate(),
      loadBearSkinTextures("runa"),
      loadBearSkinTextures("alf"),
      loadRoastChickenTemplate(),
    ]);

  let options = initialOptions;

  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: !options.lowPower,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0x00_00_00, 0);
  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio || 1, options.lowPower ? 1.25 : 1.75)
  );

  const scene = new Scene();
  const studio = setupBearStudio(renderer, scene, options.mode);

  const runaRig = createGlbBearRig(bearTemplate, options.mode);
  runaRig.setSkinTextures(runaTextures);
  const runaPivot = makeCenterPivot(runaRig.root);
  runaPivot.rotation.order = "YXZ";
  runaPivot.scale.setScalar(CUB_SCALE);

  const alfRig = createGlbBearRig(bearTemplate, options.mode);
  alfRig.setSkinTextures(alfTextures);
  const alfPivot = makeCenterPivot(alfRig.root);
  alfPivot.rotation.order = "YXZ";
  alfPivot.scale.setScalar(CUB_SCALE);

  const chickenModel = chickenTemplate.clone(true);
  chickenModel.position.set(0, -0.22, 0);
  const chickenPivot = new Group();
  chickenPivot.add(chickenModel);
  chickenPivot.scale.setScalar(CHICKEN_SCALE);

  scene.add(chickenPivot, runaPivot, alfPivot);

  const camera = new PerspectiveCamera(24, 4, 0.1, 40);
  camera.position.set(0, 0.1, 9.2);
  camera.lookAt(0, 0, 0);

  const runaPose = createBearPose("bigSmile");
  const alfPose = createBearPose("wink");
  const frameInterval = options.lowPower ? 1 / 30 : 0;

  let halfSpan = 5.5;
  let raf = 0;
  let active = false;
  let disposed = false;
  let last = 0;
  let clock = PASS_DURATION * 0.58;
  let boostTimer = 0;

  const updateWorld = (time: number) => {
    const passIndex = Math.floor(time / PASS_DURATION);
    const u = (time % PASS_DURATION) / PASS_DURATION;
    const dir = passIndex % 2 === 0 ? 1 : -1;
    const swapOrder = passIndex % 2 === 1;

    const travel = halfSpan + SPACING * 2.55;
    const leadX = dir * (-travel + u * travel * 2);

    const firstChaser = swapOrder ? alfPivot : runaPivot;
    const secondChaser = swapOrder ? runaPivot : alfPivot;

    const chickenX = leadX;
    const firstX = leadX - dir * SPACING;
    const secondX = leadX - dir * (SPACING * 2.02);

    chickenPivot.position.set(
      chickenX,
      Math.sin(time * 2.6) * 0.24,
      Math.cos(time * 1.9) * 0.22
    );
    chickenPivot.rotation.set(
      time * 1.35 * dir,
      time * 1.85,
      time * 0.95 * dir
    );

    const facingYaw = dir > 0 ? Math.PI * 0.38 : -Math.PI * 0.38;
    const rollSpin = Math.sin(time * 0.9) * 0.16;
    const barrelPhase = (time * 0.55) % 1;
    const alfBarrel =
      barrelPhase > 0.72
        ? ((barrelPhase - 0.72) / 0.28) * Math.PI * 2 * dir
        : 0;

    firstChaser.position.set(
      firstX,
      Math.sin(time * 2.6 - 0.85) * 0.22,
      Math.cos(time * 1.7 - 0.6) * 0.18
    );
    firstChaser.rotation.set(
      0.92 + Math.sin(time * 2.1) * 0.1,
      facingYaw,
      rollSpin
    );

    secondChaser.position.set(
      secondX,
      Math.sin(time * 2.6 - 1.7) * 0.24,
      Math.cos(time * 1.7 - 1.3) * 0.18
    );
    secondChaser.rotation.set(
      0.96 + Math.sin(time * 2.1 + 1.1) * 0.12,
      facingYaw,
      -rollSpin + (swapOrder ? 0 : alfBarrel)
    );

    const runaExpr: BearExpression =
      boostTimer > 0 || Math.sin(time * 0.9) > 0.45 ? "shocked" : "bigSmile";
    const alfExpr: BearExpression =
      boostTimer === 0 && Math.sin(time * 0.8 + 1.4) > 0.5
        ? "wink"
        : "bigSmile";

    const runaBlink =
      runaExpr === "shocked" && time % 3.8 > 3.55
        ? ((time % 3.8) - 3.55) / 0.25
        : 0;

    sampleSpaceChasePose(time + 0.1, runaPose, runaExpr, runaBlink, 1.08);
    sampleSpaceChasePose(time + 0.9, alfPose, alfExpr, 0, 0.96);
    runaRig.applyPose(runaPose);
    alfRig.applyPose(alfPose);
  };

  const render = () => {
    renderer.render(scene, camera);
  };

  const resize = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) {
      return;
    }
    renderer.setSize(width, height, false);
    const aspect = width / height;
    camera.aspect = aspect;
    camera.position.z = aspect < 2.6 ? 9.8 : 7.8;
    camera.updateProjectionMatrix();
    const vFovRad = (camera.fov * Math.PI) / 180;
    const halfH = Math.tan(vFovRad / 2) * camera.position.z;
    halfSpan = Math.max(3.2, halfH * aspect + 0.9);
    if (!active || options.reducedMotion) {
      updateWorld(options.reducedMotion ? PASS_DURATION * 0.58 : clock);
      render();
    }
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = last === 0 ? 0 : Math.min(0.05, (now - last) / 1000);
    if (last !== 0 && dt < frameInterval) {
      return;
    }
    last = now;
    const speed = boostTimer > 0 ? 2.15 : 1;
    if (boostTimer > 0) {
      boostTimer = Math.max(0, boostTimer - dt);
    }
    clock += dt * speed;
    updateWorld(clock);
    render();
  };

  const observer = new ResizeObserver(resize);

  const onCanvasClick = () => {
    boostTimer = 1.4;
  };

  const setActive = (next: boolean) => {
    if (disposed || next === active) {
      return;
    }
    active = next;
    if (options.reducedMotion) {
      return;
    }
    if (active) {
      last = 0;
      raf = requestAnimationFrame(frame);
      canvas.addEventListener("click", onCanvasClick);
    } else {
      cancelAnimationFrame(raf);
      canvas.removeEventListener("click", onCanvasClick);
    }
  };

  const detach = () => {
    setActive(false);
    observer.disconnect();
  };

  const attach = (
    placeholder: HTMLCanvasElement,
    nextOptions: SpaceChaseOptions
  ) => {
    if (disposed) {
      return;
    }
    detach();
    options = nextOptions;
    canvas.className = placeholder.className;
    const ariaLabel = placeholder.getAttribute("aria-label");
    if (ariaLabel !== null) {
      canvas.setAttribute("aria-label", ariaLabel);
    }
    canvas.dataset.chaseCanvas = "";
    placeholder.replaceWith(canvas);

    studio.setMode(options.mode);
    runaRig.setMode(options.mode);
    alfRig.setMode(options.mode);

    observer.observe(canvas);
    resize();
    updateWorld(options.reducedMotion ? PASS_DURATION * 0.58 : clock);
    render();
  };

  return {
    canvas,
    attach,
    detach,
    boost: onCanvasClick,
    setMode: (mode) => {
      studio.setMode(mode);
      runaRig.setMode(mode);
      alfRig.setMode(mode);
      if (!active || options.reducedMotion) {
        render();
      }
    },
    setActive,
    dispose: () => {
      if (disposed) {
        return;
      }
      detach();
      disposed = true;
      runaRig.dispose();
      alfRig.dispose();
      studio.dispose();
      renderer.dispose();
      sharedChase = undefined;
    },
  };
};
