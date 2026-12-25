import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  NormalBlending,
  PerspectiveCamera,
  Points,
  Raycaster,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";

import type { CubClip, CubMode } from "./contract.ts";
import {
  addBearBoneRot,
  blendBearPose,
  createBearPose,
  createGlbBearRig,
  loadBearTemplate,
  setupBearStudio,
} from "./glb-bear.ts";
import type { BearExpression } from "./glb-bear.ts";
import {
  createProceduralIdle,
  createZeroGravityTwirl,
  sampleProceduralIdleRest,
  sampleZeroGravityTwirlPose,
} from "./procedural.ts";

const FACING_HERO_WIDE = -0.22;
const FACING_HERO_PORTRAIT = -0.04;
const FACING_COMPACT = -0.14;
const EXPRESSION_HOLD_SEC = 1.6;
const REDUCED_HOLD_MS = 1400;

interface DipperStar {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly size: number;
  readonly warm: number;
  readonly phase: number;
}

const MEGREZ: DipperStar = {
  x: -0.58,
  y: 1.05,
  z: -5.4,
  size: 12,
  warm: 0.14,
  phase: 3.8,
};
const MERAK: DipperStar = {
  x: 1.72,
  y: 0.04,
  z: -5,
  size: 16,
  warm: 0.12,
  phase: 5.7,
};

const DIPPER_STARS: readonly DipperStar[] = [
  { x: -4.45, y: 2.15, z: -4.9, size: 15, warm: 0, phase: 0.2 },
  { x: -3.05, y: 1.88, z: -5.2, size: 16, warm: 0.08, phase: 1.4 },
  { x: -1.82, y: 1.38, z: -4.8, size: 17, warm: 0.05, phase: 2.6 },
  MEGREZ,
  { x: -0.18, y: -0.22, z: -5.2, size: 15, warm: 0.08, phase: 4.9 },
  MERAK,
  { x: 2.18, y: 1.62, z: -4.7, size: 21, warm: 0.92, phase: 0.8 },
];

const STAR_VERT = `
attribute float aSize;
attribute float aPhase;
attribute float aWarm;
uniform float uTime;
uniform float uPixelRatio;
uniform float uNight;
varying float vWarm;
varying float vTwinkle;
varying float vNight;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float wave = 0.5 + 0.5 * sin(uTime * 1.45 + aPhase);
  float shimmer = mix(0.62, 1.0, wave * wave);
  vWarm = aWarm;
  vTwinkle = shimmer;
  vNight = uNight;
  float distScale = 11.5 / max(1.0, -mv.z);
  gl_PointSize = aSize * distScale * uPixelRatio * (0.72 + 0.28 * uNight);
  gl_Position = projectionMatrix * mv;
}
`;

const STAR_FRAG = `
precision mediump float;
uniform vec3 uCoolNight;
uniform vec3 uWarmNight;
uniform vec3 uCoolDay;
uniform vec3 uWarmDay;
varying float vWarm;
varying float vTwinkle;
varying float vNight;
void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float r = length(uv);
  if (r > 0.5) discard;
  float core = smoothstep(0.22, 0.0, r);
  float halo = exp(-r * 6.8) * 0.52;
  float alpha = clamp((core + halo) * vTwinkle * 0.88, 0.0, 1.0);
  vec3 nightCol = mix(uCoolNight, uWarmNight, vWarm);
  vec3 dayCol = mix(uCoolDay, uWarmDay, vWarm);
  vec3 col = mix(dayCol, nightCol, vNight);
  float dayAlpha = clamp((core * 0.55 + halo * 0.16), 0.0, 1.0);
  gl_FragColor = vec4(col, mix(dayAlpha, alpha, vNight));
}
`;

const seeded = (index: number): number => {
  const x = Math.sin(index * 127.1 + 311.7) * 43_758.5453;
  return x - Math.floor(x);
};

interface SkyBackdrop {
  readonly group: Group;
  readonly setMode: (mode: CubMode) => void;
  readonly update: (time: number) => void;
  readonly dispose: () => void;
}

const buildSkyBackdrop = (mode: CubMode): SkyBackdrop => {
  const group = new Group();
  const fieldCount = 44;
  const totalStars = DIPPER_STARS.length + fieldCount;
  const positions = new Float32Array(totalStars * 3);
  const sizes = new Float32Array(totalStars);
  const phases = new Float32Array(totalStars);
  const warms = new Float32Array(totalStars);

  let cursor = 0;
  const pushStar = (
    x: number,
    y: number,
    z: number,
    size: number,
    warm: number,
    phase: number
  ) => {
    positions[cursor * 3] = x;
    positions[cursor * 3 + 1] = y;
    positions[cursor * 3 + 2] = z;
    sizes[cursor] = size;
    warms[cursor] = warm;
    phases[cursor] = phase;
    cursor += 1;
  };

  for (const star of DIPPER_STARS) {
    pushStar(star.x, star.y, star.z, star.size, star.warm, star.phase);
  }

  for (let i = 0; i < fieldCount; i += 1) {
    const x = (seeded(i * 3 + 1) - 0.5) * 18;
    const y = (seeded(i * 3 + 2) - 0.42) * 10;
    const z = -7 - seeded(i * 3 + 3) * 8;
    const size = 3 + seeded(i * 5 + 7) * 5;
    const warm = seeded(i * 7 + 11) > 0.82 ? 0.78 : 0.08;
    const phase = seeded(i * 11 + 13) * Math.PI * 2;
    pushStar(x, y, z, size, warm, phase);
  }

  const starGeom = new BufferGeometry();
  starGeom.setAttribute("position", new BufferAttribute(positions, 3));
  starGeom.setAttribute("aSize", new BufferAttribute(sizes, 1));
  starGeom.setAttribute("aPhase", new BufferAttribute(phases, 1));
  starGeom.setAttribute("aWarm", new BufferAttribute(warms, 1));

  const uTime = { value: 0 };
  const uNight = { value: mode === "night" ? 1 : 0 };

  const starMat = new ShaderMaterial({
    vertexShader: STAR_VERT,
    fragmentShader: STAR_FRAG,
    transparent: true,
    depthWrite: false,
    blending: mode === "night" ? AdditiveBlending : NormalBlending,
    uniforms: {
      uTime,
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uNight,
      uCoolNight: { value: new Color("#cfe0fa") },
      uWarmNight: { value: new Color("#f5c976") },
      uCoolDay: { value: new Color("#3b5582") },
      uWarmDay: { value: new Color("#9b6216") },
    },
  });
  const starsMesh = new Points(starGeom, starMat);
  group.add(starsMesh);

  const setMode = (next: CubMode) => {
    const night = next === "night";
    uNight.value = night ? 1 : 0;
    starMat.blending = night ? AdditiveBlending : NormalBlending;
    starMat.needsUpdate = true;
  };

  const update = (time: number) => {
    uTime.value = time;
  };

  const dispose = () => {
    starGeom.dispose();
    starMat.dispose();
  };

  return { group, setMode, update, dispose };
};

export interface ObservatoryOptions {
  readonly mode: CubMode;
  readonly variant: "hero" | "compact";
  readonly reducedMotion: boolean;
  readonly lowPower: boolean;
  readonly onClipChange?: (clip: CubClip) => void;
  readonly onHoverCub?: (hovering: boolean) => void;
}

export interface ObservatoryController {
  readonly canvas: HTMLCanvasElement;
  readonly attach: (
    placeholder: HTMLCanvasElement,
    options: ObservatoryOptions
  ) => void;
  readonly detach: () => void;
  readonly poke: () => void;
  readonly setMode: (mode: CubMode) => void;
  readonly setActive: (active: boolean) => void;
  readonly dispose: () => void;
}

const POKE_SEQUENCE: readonly CubClip[] = ["jump", "wink", "smile"];

let sharedObservatory: Promise<ObservatoryController> | undefined;

const createSharedObservatory = async (
  ownedCanvas: HTMLCanvasElement,
  options: ObservatoryOptions
): Promise<ObservatoryController> => {
  try {
    return await createObservatory(ownedCanvas, options);
  } catch (error) {
    sharedObservatory = undefined;
    throw error;
  }
};

export const acquireObservatory = async (
  placeholder: HTMLCanvasElement,
  options: ObservatoryOptions
): Promise<ObservatoryController> => {
  if (sharedObservatory === undefined) {
    const ownedCanvas = document.createElement("canvas");
    sharedObservatory = createSharedObservatory(ownedCanvas, options);
  }
  const controller = await sharedObservatory;
  controller.attach(placeholder, options);
  return controller;
};

export const createObservatory = async (
  canvas: HTMLCanvasElement,
  initialOptions: ObservatoryOptions
): Promise<ObservatoryController> => {
  const template = await loadBearTemplate();

  let options = initialOptions;

  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: !options.lowPower,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0x00_00_00, 0);
  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio || 1, options.lowPower ? 1.5 : 2)
  );

  const scene = new Scene();
  const studio = setupBearStudio(renderer, scene, options.mode);
  const sky = buildSkyBackdrop(options.mode);
  scene.add(sky.group);

  const rig = createGlbBearRig(template, options.mode);
  const cubPivot = new Group();
  rig.root.position.set(0, -1, 0);
  cubPivot.add(rig.root);

  const cubStage = new Group();
  cubStage.add(cubPivot);
  scene.add(cubStage);

  const camera = new PerspectiveCamera(26, 1, 0.1, 60);
  const baseCam = new Vector3(0, 1.85, 7.6);
  const baseLook = new Vector3(0, 1.05, 0.1);

  const idle = createProceduralIdle();
  const twirl = createZeroGravityTwirl();
  const idlePose = createBearPose("neutral");
  const twirlPose = createBearPose("neutral");
  const finalPose = createBearPose("neutral");

  sampleProceduralIdleRest(finalPose, "neutral");
  rig.applyPose(finalPose);

  const raycaster = new Raycaster();
  const pointerNdc = new Vector2();
  const frameInterval = options.lowPower ? 1 / 32 : 0;

  const cubAnchor = new Vector3(1.5, 1.08, 0.2);
  let cubBaseYaw =
    options.variant === "hero" ? FACING_HERO_WIDE : FACING_COMPACT;
  let driftSpanX = 0.52;
  let driftSpanY = 0.16;
  let driftSpanZ = 0.16;

  let raf = 0;
  let active = false;
  let last = 0;
  let elapsedClock = 0;
  let pending = 0;
  let disposed = false;
  let shownClip: CubClip = "idle";
  let pokeCount = 0;
  let expressionHold = 0;
  let heldExpression: BearExpression = "neutral";
  let rect: DOMRect | null = null;
  let targetCamX = 0;
  let targetCamY = 0;
  let smoothCamX = 0;
  let smoothCamY = 0;
  let targetGazeYaw = 0;
  let targetGazePitch = 0;
  let smoothGazeYaw = 0;
  let smoothGazePitch = 0;
  let hoveringCub = false;

  const showClip = (clip: CubClip) => {
    if (clip !== shownClip) {
      shownClip = clip;
      canvas.dataset.clip = clip;
      options.onClipChange?.(clip);
    }
  };
  canvas.dataset.clip = shownClip;
  options.onClipChange?.(shownClip);

  const applyCamera = () => {
    camera.position.set(
      baseCam.x + smoothCamX,
      baseCam.y + smoothCamY,
      baseCam.z
    );
    camera.lookAt(
      baseLook.x + smoothCamX * 0.25,
      baseLook.y + smoothCamY * 0.2,
      baseLook.z
    );
  };

  const render = () => {
    applyCamera();
    renderer.render(scene, camera);
  };

  const layoutScene = (width: number, height: number) => {
    const aspect = width / height;
    if (options.variant === "hero" && aspect > 1.2) {
      const offsetX = Math.min(1.85, Math.max(1.18, (aspect - 0.9) * 1.4));
      cubAnchor.set(offsetX, 1.12, 0.18);
      cubBaseYaw = FACING_HERO_WIDE;
      driftSpanX = Math.min(0.68, Math.max(0.36, (aspect - 1.1) * 0.55));
      driftSpanY = 0.18;
      driftSpanZ = 0.2;
      cubStage.position.copy(cubAnchor);
      cubPivot.rotation.set(0.34, cubBaseYaw, -0.08);
      cubStage.scale.setScalar(1.1);
      sky.group.position.set(-0.2, 0.25, 0);
      baseCam.set(0, 1.75, 8.3);
      baseLook.set(0, 1.1, 0.1);
    } else if (options.variant === "hero") {
      cubAnchor.set(0, 1.08, 0.15);
      cubBaseYaw = FACING_HERO_PORTRAIT;
      driftSpanX = Math.min(0.84, Math.max(0.46, aspect * 0.68));
      driftSpanY = 0.15;
      driftSpanZ = 0.16;
      cubStage.position.copy(cubAnchor);
      cubPivot.rotation.set(0.3, cubBaseYaw, -0.06);
      cubStage.scale.setScalar(1.1);
      sky.group.position.set(0.3, 0.4, -0.4);
      baseCam.set(0, 1.72, 7.6);
      baseLook.set(0, 1.08, 0.1);
    } else {
      cubAnchor.set(0, 1.08, 0);
      cubBaseYaw = FACING_COMPACT;
      driftSpanX = 0.42;
      driftSpanY = 0.14;
      driftSpanZ = 0.14;
      cubStage.position.copy(cubAnchor);
      cubPivot.rotation.set(0.28, cubBaseYaw, -0.06);
      cubStage.scale.setScalar(1.06);
      sky.group.position.set(0.4, 0.3, -0.5);
      baseCam.set(0, 1.7, 7.5);
      baseLook.set(0, 1.06, 0.1);
    }
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  };

  const resize = () => {
    rect = null;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) {
      return;
    }
    renderer.setSize(width, height, false);
    layoutScene(width, height);
    if (!active || options.reducedMotion) {
      render();
    }
  };

  const hitTestCub = (clientX: number, clientY: number): boolean => {
    rect ??= canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      return false;
    }
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return false;
    }
    pointerNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(pointerNdc, camera);
    return raycaster.intersectObject(cubStage, true).length > 0;
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = last === 0 ? 0 : Math.min(0.05, (now - last) / 1000);
    if (last !== 0 && dt < frameInterval) {
      return;
    }
    last = now;
    elapsedClock += dt;
    const ease = 1 - Math.exp(-dt * 4.5);
    smoothCamX += (targetCamX - smoothCamX) * ease;
    smoothCamY += (targetCamY - smoothCamY) * ease;
    smoothGazeYaw += (targetGazeYaw - smoothGazeYaw) * ease;
    smoothGazePitch += (targetGazePitch - smoothGazePitch) * ease;

    if (expressionHold > 0) {
      expressionHold = Math.max(0, expressionHold - dt);
      if (expressionHold === 0) {
        heldExpression = "neutral";
      }
    }

    sky.update(elapsedClock);
    idle.step(dt);
    const twirlState = twirl.step(dt);

    const driftAngle = elapsedClock * 0.26;
    const driftX = Math.sin(driftAngle) * driftSpanX;
    const driftVx = Math.cos(driftAngle);
    const driftY =
      Math.sin(elapsedClock * 0.58 + 0.6) * driftSpanY +
      Math.sin(elapsedClock * 0.23) * (driftSpanY * 0.35);
    const driftZ = Math.cos(elapsedClock * 0.21 + 0.4) * driftSpanZ;

    const swimWave = 0.5 + 0.5 * Math.sin(elapsedClock * 0.22 - 0.3);
    const slowAxialSpin = elapsedClock * 0.16;
    const bellyPitch = -0.18 + swimWave * 1.12;
    const lazyRoll =
      -driftVx * 0.22 + Math.sin(elapsedClock * 0.31 + 1.1) * 0.28;

    cubStage.position.set(
      cubAnchor.x + driftX,
      cubAnchor.y + driftY,
      cubAnchor.z + driftZ
    );
    cubPivot.rotation.set(
      bellyPitch,
      cubBaseYaw + slowAxialSpin + driftVx * 0.24 + twirlState.spinAngle,
      lazyRoll
    );

    idle.sample(idlePose, heldExpression, swimWave);
    addBearBoneRot(
      idlePose,
      "neck",
      smoothGazePitch * 0.35,
      smoothGazeYaw * 0.35,
      0
    );
    addBearBoneRot(
      idlePose,
      "head",
      smoothGazePitch * 0.65,
      smoothGazeYaw * 0.65,
      0
    );

    if (twirlState.active && twirlState.weight > 0.001) {
      sampleZeroGravityTwirlPose(twirlState.phase, twirlPose);
      blendBearPose(idlePose, twirlPose, twirlState.weight, finalPose);
      rig.applyPose(finalPose);
      showClip("jump");
    } else {
      rig.applyPose(idlePose);
      if (heldExpression === "wink") {
        showClip("wink");
      } else if (heldExpression === "bigSmile") {
        showClip("smile");
      } else {
        showClip("idle");
      }
    }

    render();
  };

  const forgetRect = () => {
    rect = null;
  };

  const onPointerMove = (event: PointerEvent) => {
    rect ??= canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      return;
    }
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    targetCamX = Math.max(-1, Math.min(1, nx)) * 0.34;
    targetCamY = Math.max(-1, Math.min(1, -ny)) * 0.18;

    const cubCenterX =
      options.variant === "hero" && rect.width / rect.height > 1.2
        ? rect.left + rect.width * 0.72
        : rect.left + rect.width * 0.5;
    const cubCenterY = rect.top + rect.height * 0.44;
    const dx = (event.clientX - cubCenterX) / (rect.width * 1.4);
    const dy = (event.clientY - cubCenterY) / (rect.height * 1.4);
    targetGazeYaw = Math.max(-1, Math.min(1, dx)) * 0.42;
    targetGazePitch = Math.max(-1, Math.min(1, dy)) * 0.22;

    const hit = hitTestCub(event.clientX, event.clientY);
    if (hit !== hoveringCub) {
      hoveringCub = hit;
      options.onHoverCub?.(hit);
    }
  };

  const poke = () => {
    if (disposed) {
      return;
    }
    const next = POKE_SEQUENCE[pokeCount % POKE_SEQUENCE.length] ?? "jump";
    pokeCount += 1;

    if (options.reducedMotion) {
      const expr: BearExpression = next === "wink" ? "wink" : "bigSmile";
      sampleProceduralIdleRest(finalPose, expr);
      rig.applyPose(finalPose);
      showClip(next);
      render();
      window.clearTimeout(pending);
      pending = window.setTimeout(() => {
        if (disposed) {
          return;
        }
        sampleProceduralIdleRest(finalPose, "neutral");
        rig.applyPose(finalPose);
        showClip("idle");
        render();
      }, REDUCED_HOLD_MS);
      return;
    }

    if (next === "jump") {
      twirl.trigger();
      heldExpression = "neutral";
      expressionHold = 0;
    } else if (next === "wink") {
      heldExpression = "wink";
      expressionHold = EXPRESSION_HOLD_SEC;
    } else {
      heldExpression = "bigSmile";
      expressionHold = EXPRESSION_HOLD_SEC;
    }
  };

  const onCanvasClick = (event: MouseEvent) => {
    if (hitTestCub(event.clientX, event.clientY)) {
      poke();
    }
  };

  const observer = new ResizeObserver(resize);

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
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("scroll", forgetRect, { passive: true });
      canvas.addEventListener("click", onCanvasClick);
    } else {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("scroll", forgetRect);
      canvas.removeEventListener("click", onCanvasClick);
    }
  };

  const detach = () => {
    setActive(false);
    window.clearTimeout(pending);
    canvas.removeEventListener("click", onCanvasClick);
    observer.disconnect();
    hoveringCub = false;
    rect = null;
  };

  const attach = (
    placeholder: HTMLCanvasElement,
    nextOptions: ObservatoryOptions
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
    canvas.dataset.cubCanvas = "";
    canvas.dataset.clip = shownClip;
    placeholder.replaceWith(canvas);

    studio.setMode(options.mode);
    rig.setMode(options.mode);
    sky.setMode(options.mode);
    options.onClipChange?.(shownClip);

    observer.observe(canvas);
    resize();
    render();
    if (options.reducedMotion) {
      canvas.addEventListener("click", onCanvasClick);
    }
  };

  return {
    canvas,
    attach,
    detach,
    poke,
    setMode: (mode) => {
      studio.setMode(mode);
      rig.setMode(mode);
      sky.setMode(mode);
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
      sky.dispose();
      rig.dispose();
      studio.dispose();
      renderer.dispose();
      sharedObservatory = undefined;
    },
  };
};
