import {
  ACESFilmicToneMapping,
  CanvasTexture,
  Color,
  DirectionalLight,
  Euler,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NearestFilter,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  TextureLoader,
} from "three";
import type {
  AnimationClip,
  Bone,
  Material,
  Object3D,
  Scene,
  Texture,
  Vector3,
  WebGLRenderer,
} from "three";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";

import type { CubMode } from "./contract.ts";

export const BEAR_MODEL_URL = "/models/bear.glb";
export const ROAST_CHICKEN_MODEL_URL = "/models/roast_chicken.glb";
export const DRACO_DECODER_PATH = "/draco/";

export type BearSkin = "classic" | "runa" | "alf";

export const BEAR_EXPRESSIONS = [
  "neutral",
  "bigSmile",
  "shocked",
  "tired",
  "wink",
  "sad",
] as const;

export type BearExpression = (typeof BEAR_EXPRESSIONS)[number];

export const BEAR_BONES = [
  "hips",
  "spine",
  "chest",
  "neck",
  "head",
  "tail",
  "shoulderL",
  "upperArmL",
  "forearmL",
  "handL",
  "shoulderR",
  "upperArmR",
  "forearmR",
  "handR",
  "thighL",
  "shinL",
  "footL",
  "thighR",
  "shinR",
  "footR",
] as const;

export type BearBoneKey = (typeof BEAR_BONES)[number];

export interface BearPose {
  readonly rotation: Float32Array;
  readonly rootOffset: Float32Array;
  expression: BearExpression;
  blink: number;
}

export const BEAR_BONE_COUNT = BEAR_BONES.length;
export const BEAR_ROT_LEN = BEAR_BONE_COUNT * 3;

export const BEAR_BONE_INDEX: Readonly<Record<BearBoneKey, number>> = {
  hips: 0,
  spine: 1,
  chest: 2,
  neck: 3,
  head: 4,
  tail: 5,
  shoulderL: 6,
  upperArmL: 7,
  forearmL: 8,
  handL: 9,
  shoulderR: 10,
  upperArmR: 11,
  forearmR: 12,
  handR: 13,
  thighL: 14,
  shinL: 15,
  footL: 16,
  thighR: 17,
  shinR: 18,
  footR: 19,
};

const GLB_BONE_NAMES: Readonly<Record<BearBoneKey, string>> = {
  hips: "Hips",
  spine: "Spine",
  chest: "Chest",
  neck: "Neck",
  head: "Head",
  tail: "Tail",
  shoulderL: "Shoulder.L",
  upperArmL: "UpperArm.L",
  forearmL: "Forearm.L",
  handL: "Hand.L",
  shoulderR: "Shoulder.R",
  upperArmR: "UpperArm.R",
  forearmR: "Forearm.R",
  handR: "Hand.R",
  thighL: "Thigh.L",
  shinL: "Shin.L",
  footL: "Foot.L",
  thighR: "Thigh.R",
  shinR: "Shin.R",
  footR: "Foot.R",
};

const BODY_MATERIAL_NAMES = new Set(["Mat_Bear_Body", "Mat_Bear_Body_New"]);
const PAW_PAD_MATERIAL_NAME = "Mat_Bear_PawPad";
const HEAD_BASE_MATERIAL_NAME = "Mat_Head_Base";
const EYES_MATERIAL_NAME = "Mat_Bear_Eyes";
const DETAILS_MATERIAL_NAME = "Mat_Bear_Details";
const NOSE_MATERIAL_NAME = "Mat_Bear_Nose";

export const BEAR_MORPH_TARGETS = [
  "Blink_L",
  "Blink_R",
  "HappyWink_L",
  "HappyWink_R",
  "SleepyLids",
  "HappyBrows",
  "SadBrows",
  "AngryBrows",
  "SnoutBigSmile",
  "JawOpen",
  "SnoutDroop",
] as const;

export type BearMorphTarget = (typeof BEAR_MORPH_TARGETS)[number];

export interface BearSkinTextures {
  readonly body: Texture;
  readonly head: Texture;
  readonly eyes: Texture;
  readonly details: Texture;
  readonly noseColor: number;
  readonly pawPadColor: number;
}

export const BEAR_SKIN_TEXTURE_URLS: Readonly<
  Record<
    Exclude<BearSkin, "classic">,
    {
      readonly body: string;
      readonly head: string;
      readonly eyes: string;
      readonly details: string;
    }
  >
> = {
  runa: {
    body: "/models/skins/runa/body.webp",
    head: "/models/skins/runa/head.webp",
    eyes: "/models/skins/runa/eyes.webp",
    details: "/models/skins/runa/details.webp",
  },
  alf: {
    body: "/models/skins/alf/body.webp",
    head: "/models/skins/alf/head.webp",
    eyes: "/models/skins/alf/eyes.webp",
    details: "/models/skins/alf/details.webp",
  },
};

export const BEAR_SKIN_SOLID_COLORS: Readonly<
  Record<
    Exclude<BearSkin, "classic">,
    { readonly nose: number; readonly pawPad: number }
  >
> = {
  runa: { nose: 0xea_8d_a1, pawPad: 0xec_98_ae },
  alf: { nose: 0xea_8d_a1, pawPad: 0xec_98_ae },
};

const skinTextureCache = new Map<
  Exclude<BearSkin, "classic">,
  Promise<BearSkinTextures>
>();

const BEAR_TEXTURE_ANISOTROPY = 8;

const applyTextureAnisotropy = (tex: Texture | null): void => {
  if (tex === null) {
    return;
  }
  tex.anisotropy = BEAR_TEXTURE_ANISOTROPY;
  tex.needsUpdate = true;
};

const applyNearestFilter = (tex: Texture | null): void => {
  if (tex === null) {
    return;
  }
  tex.minFilter = NearestFilter;
  tex.magFilter = NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
};

const configureSkinTexture = (tex: Texture, nearest = false): Texture => {
  tex.flipY = false;
  tex.colorSpace = SRGBColorSpace;
  if (nearest) {
    applyNearestFilter(tex);
  } else {
    tex.anisotropy = BEAR_TEXTURE_ANISOTROPY;
    tex.needsUpdate = true;
  }
  return tex;
};

const fetchSkinTextures = async (
  skin: Exclude<BearSkin, "classic">
): Promise<BearSkinTextures> => {
  const urls = BEAR_SKIN_TEXTURE_URLS[skin];
  const colors = BEAR_SKIN_SOLID_COLORS[skin];
  const loader = new TextureLoader();
  try {
    const [body, head, eyes, details] = await Promise.all([
      loader.loadAsync(urls.body),
      loader.loadAsync(urls.head),
      loader.loadAsync(urls.eyes),
      loader.loadAsync(urls.details),
    ]);
    return {
      body: configureSkinTexture(body),
      head: configureSkinTexture(head),
      eyes: configureSkinTexture(eyes),
      details: configureSkinTexture(details, true),
      noseColor: colors.nose,
      pawPadColor: colors.pawPad,
    };
  } catch (error) {
    skinTextureCache.delete(skin);
    throw error;
  }
};

export const loadBearSkinTextures = async (
  skin: BearSkin
): Promise<BearSkinTextures | null> => {
  if (skin === "classic") {
    return null;
  }
  const cached = skinTextureCache.get(skin);
  if (cached !== undefined) {
    return await cached;
  }
  const pending = fetchSkinTextures(skin);
  skinTextureCache.set(skin, pending);
  return await pending;
};

type MorphWeights = Readonly<Record<BearMorphTarget, number>>;

const ZERO_MORPHS: MorphWeights = {
  Blink_L: 0,
  Blink_R: 0,
  HappyWink_L: 0,
  HappyWink_R: 0,
  SleepyLids: 0,
  HappyBrows: 0,
  SadBrows: 0,
  AngryBrows: 0,
  SnoutBigSmile: 0,
  JawOpen: 0,
  SnoutDroop: 0,
};

const morphPreset = (
  overrides: Partial<Record<BearMorphTarget, number>>
): MorphWeights => ({
  ...ZERO_MORPHS,
  ...overrides,
});

export const BEAR_EXPRESSION_MORPHS: Readonly<
  Record<BearExpression, MorphWeights>
> = {
  neutral: morphPreset({}),
  bigSmile: morphPreset({
    HappyWink_L: 1,
    HappyWink_R: 1,
    HappyBrows: 0.75,
    SnoutBigSmile: 1,
  }),
  shocked: morphPreset({
    HappyBrows: 1,
    JawOpen: 1,
  }),
  tired: morphPreset({
    SleepyLids: 1,
    SadBrows: 0.45,
    JawOpen: 0.95,
  }),
  wink: morphPreset({
    HappyWink_L: 1,
    HappyBrows: 0.6,
    SnoutBigSmile: 0.85,
  }),
  sad: morphPreset({
    SadBrows: 1,
    SnoutDroop: 1,
  }),
};

const BLINK_PERIOD = 4.2;
const BLINK_DURATION = 0.285;

export const sampleBearBlink = (time: number): number => {
  if (time <= 0) {
    return 0;
  }
  const local = time % BLINK_PERIOD;
  const start = BLINK_PERIOD - BLINK_DURATION;
  if (local < start) {
    return 0;
  }
  return Math.min(1, Math.max(0, (local - start) / BLINK_DURATION));
};

export const createBearPose = (
  expression: BearExpression = "neutral"
): BearPose => ({
  rotation: new Float32Array(BEAR_ROT_LEN),
  rootOffset: new Float32Array(3),
  expression,
  blink: 0,
});

export const resetBearPose = (
  out: BearPose,
  expression: BearExpression = "neutral"
): void => {
  out.rotation.fill(0);
  out.rootOffset.fill(0);
  out.expression = expression;
  out.blink = 0;
};

export const setBearBoneRot = (
  pose: BearPose,
  bone: BearBoneKey,
  rx: number,
  ry: number,
  rz: number
): void => {
  const base = BEAR_BONE_INDEX[bone] * 3;
  pose.rotation[base] = rx;
  pose.rotation[base + 1] = ry;
  pose.rotation[base + 2] = rz;
};

export const addBearBoneRot = (
  pose: BearPose,
  bone: BearBoneKey,
  rx: number,
  ry: number,
  rz: number
): void => {
  const base = BEAR_BONE_INDEX[bone] * 3;
  pose.rotation[base] = (pose.rotation[base] ?? 0) + rx;
  pose.rotation[base + 1] = (pose.rotation[base + 1] ?? 0) + ry;
  pose.rotation[base + 2] = (pose.rotation[base + 2] ?? 0) + rz;
};

export const blendBearPose = (
  a: BearPose,
  b: BearPose,
  t: number,
  out: BearPose
): void => {
  const c = Math.min(1, Math.max(0, t));
  const alpha = c * c * (3 - 2 * c);
  for (let i = 0; i < BEAR_ROT_LEN; i += 1) {
    const va = a.rotation[i] ?? 0;
    const vb = b.rotation[i] ?? 0;
    out.rotation[i] = va + (vb - va) * alpha;
  }
  for (let i = 0; i < 3; i += 1) {
    const va = a.rootOffset[i] ?? 0;
    const vb = b.rootOffset[i] ?? 0;
    out.rootOffset[i] = va + (vb - va) * alpha;
  }
  out.expression = alpha < 0.5 ? a.expression : b.expression;
  out.blink = a.blink + (b.blink - a.blink) * alpha;
};

export interface BearTemplate {
  readonly scene: Object3D;
  readonly animations: readonly AnimationClip[];
}

const templateCache = new Map<string, Promise<BearTemplate>>();

const isBone = (node: Object3D): node is Bone =>
  "isBone" in node && node.isBone === true;

const normalizeBoneName = (name: string): string => name.replaceAll(".", "");

const isMesh = (node: Object3D): node is Mesh =>
  "isMesh" in node && node.isMesh === true;

const canBlinkExpression = (expression: BearExpression): boolean =>
  expression === "neutral" || expression === "shocked" || expression === "sad";

const simplifyMaterial = (material: Material): Material => {
  if (
    !(material instanceof MeshStandardMaterial) ||
    material.type === "MeshStandardMaterial"
  ) {
    return material;
  }
  const standard = new MeshStandardMaterial({
    name: material.name,
    color: material.color.clone(),
    map: material.map,
    normalMap: material.normalMap,
    normalScale: material.normalScale.clone(),
    roughnessMap: material.roughnessMap,
    metalnessMap: material.metalnessMap,
    aoMap: material.aoMap,
    aoMapIntensity: material.aoMapIntensity,
    roughness: material.roughness,
    metalness: material.metalness,
    side: material.side,
  });
  material.dispose();
  return standard;
};

const optimizeTemplateMaterials = (root: Object3D): void => {
  root.traverse((node) => {
    if (!isMesh(node)) {
      return;
    }
    node.material = Array.isArray(node.material)
      ? node.material.map(simplifyMaterial)
      : simplifyMaterial(node.material);
  });
};

const parseGltf = async (
  url: string,
  dracoPath: string
): Promise<BearTemplate> => {
  const loader = new GLTFLoader();
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath(dracoPath);
  loader.setDRACOLoader(dracoLoader);

  try {
    const gltf = await loader.loadAsync(url);
    optimizeTemplateMaterials(gltf.scene);
    return {
      scene: gltf.scene,
      animations: gltf.animations,
    };
  } finally {
    dracoLoader.dispose();
  }
};

const loadAndCacheTemplate = async (
  key: string,
  url: string,
  dracoPath: string
): Promise<BearTemplate> => {
  try {
    return await parseGltf(url, dracoPath);
  } catch (error) {
    templateCache.delete(key);
    throw error;
  }
};

export const loadBearTemplate = async (
  url = BEAR_MODEL_URL,
  dracoPath = DRACO_DECODER_PATH
): Promise<BearTemplate> => {
  const key = `${url}|${dracoPath}`;
  const cached = templateCache.get(key);
  if (cached !== undefined) {
    return await cached;
  }
  const pending = loadAndCacheTemplate(key, url, dracoPath);
  templateCache.set(key, pending);
  return await pending;
};

export const loadRoastChickenTemplate = async (
  dracoPath = DRACO_DECODER_PATH
): Promise<Object3D> => {
  const template = await loadBearTemplate(ROAST_CHICKEN_MODEL_URL, dracoPath);
  return template.scene;
};

interface BoneBinding {
  readonly bone: Bone;
  readonly restPos: Vector3;
  readonly restQuat: Quaternion;
  readonly worldRestQuat: Quaternion;
  readonly worldRestInv: Quaternion;
}

const buildShadowTexture = (): Texture | null => {
  if (typeof document === "undefined") {
    return null;
  }
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx === null) {
    return null;
  }
  const half = size / 2;
  const gradient = ctx.createRadialGradient(half, half, 4, half, half, half);
  gradient.addColorStop(0, "rgba(0, 0, 0, 0.34)");
  gradient.addColorStop(0.55, "rgba(0, 0, 0, 0.14)");
  gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
};

const createContactShadow = (
  mode: CubMode
): {
  readonly mesh: Mesh;
  readonly setMode: (next: CubMode) => void;
  readonly dispose: () => void;
} => {
  const texture = buildShadowTexture();
  const geometry = new PlaneGeometry(1.18, 0.92);
  geometry.rotateX(-Math.PI / 2);
  const material = new MeshBasicMaterial({
    color: new Color(mode === "night" ? "#03070f" : "#6c6358"),
    map: texture,
    transparent: true,
    opacity: mode === "night" ? 0 : 0.16,
    depthWrite: false,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = "bearContactShadow";
  mesh.position.set(0, 0.004, -0.02);
  mesh.visible = false;
  mesh.renderOrder = -1;

  return {
    mesh,
    setMode: (next) => {
      material.color.set(next === "night" ? "#03070f" : "#6c6358");
      material.opacity = next === "night" ? 0 : 0.16;
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
      texture?.dispose();
    },
  };
};

export interface GlbBearRig {
  readonly root: Group;
  readonly model: Object3D;
  readonly setExpression: (expression: BearExpression, blink?: number) => void;
  readonly setBodyVisible: (visible: boolean) => void;
  readonly setMode: (mode: CubMode) => void;
  readonly setSkinTextures: (textures: BearSkinTextures | null) => void;
  readonly applyPose: (pose: BearPose) => void;
  readonly resetRest: () => void;
  readonly dispose: () => void;
}

const tempEuler = new Euler(0, 0, 0, "XYZ");
const tempDelta = new Quaternion();
const tempLocal = new Quaternion();

const PLUSH_ROUGHNESS = 0.84;
const PAW_PAD_ROUGHNESS = 0.72;

export const createGlbBearRig = (
  template: BearTemplate,
  mode: CubMode = "night"
): GlbBearRig => {
  const model = cloneSkinned(template.scene);
  const root = new Group();
  root.name = "glbBearRoot";
  root.add(model);

  const shadow = createContactShadow(mode);
  root.add(shadow.mesh);

  model.updateMatrixWorld(true);

  const bonesByName = new Map<string, Bone>();
  const bodyMeshes = new Set<Mesh>();
  const morphMeshes: Mesh[] = [];
  const clonedMaterials: Material[] = [];
  const bodyMaterialSlots: {
    readonly mat: MeshStandardMaterial;
    readonly defaultMap: Texture | null;
  }[] = [];
  const headBaseMaterialSlots: {
    readonly mat: MeshStandardMaterial;
    readonly defaultMap: Texture | null;
  }[] = [];
  const eyesMaterialSlots: {
    readonly mat: MeshStandardMaterial;
    readonly defaultMap: Texture | null;
  }[] = [];
  const detailsMaterialSlots: {
    readonly mat: MeshStandardMaterial;
    readonly defaultMap: Texture | null;
  }[] = [];
  const noseMaterialSlots: {
    readonly mat: MeshStandardMaterial;
    readonly defaultColor: Color;
  }[] = [];
  const pawPadMaterialSlots: {
    readonly mat: MeshStandardMaterial;
    readonly defaultColor: Color;
  }[] = [];

  const registerClonedMaterial = (node: Mesh, source: Material): Material => {
    if (!(source instanceof MeshStandardMaterial)) {
      return source;
    }
    const cloned = source.clone();
    clonedMaterials.push(cloned);

    if (cloned.name === DETAILS_MATERIAL_NAME) {
      cloned.roughness = PLUSH_ROUGHNESS;
      applyNearestFilter(cloned.map);
      detailsMaterialSlots.push({ mat: cloned, defaultMap: cloned.map });
      return cloned;
    }

    applyTextureAnisotropy(cloned.map);
    applyTextureAnisotropy(cloned.normalMap);
    applyTextureAnisotropy(cloned.roughnessMap);
    applyTextureAnisotropy(cloned.metalnessMap);
    applyTextureAnisotropy(cloned.aoMap);

    if (BODY_MATERIAL_NAMES.has(cloned.name)) {
      cloned.roughness = PLUSH_ROUGHNESS;
      bodyMeshes.add(node);
      bodyMaterialSlots.push({ mat: cloned, defaultMap: cloned.map });
    } else if (cloned.name === PAW_PAD_MATERIAL_NAME) {
      cloned.roughness = PAW_PAD_ROUGHNESS;
      bodyMeshes.add(node);
      pawPadMaterialSlots.push({
        mat: cloned,
        defaultColor: cloned.color.clone(),
      });
    } else if (cloned.name === HEAD_BASE_MATERIAL_NAME) {
      cloned.roughness = PLUSH_ROUGHNESS;
      headBaseMaterialSlots.push({ mat: cloned, defaultMap: cloned.map });
    } else if (cloned.name === EYES_MATERIAL_NAME) {
      eyesMaterialSlots.push({ mat: cloned, defaultMap: cloned.map });
    } else if (cloned.name === NOSE_MATERIAL_NAME) {
      noseMaterialSlots.push({
        mat: cloned,
        defaultColor: cloned.color.clone(),
      });
    }
    return cloned;
  };

  model.traverse((node) => {
    if (isBone(node)) {
      bonesByName.set(normalizeBoneName(node.name), node);
    }
    if (isMesh(node)) {
      node.frustumCulled = false;
      if (
        node.morphTargetDictionary !== undefined &&
        node.morphTargetInfluences !== undefined
      ) {
        morphMeshes.push(node);
      }
      node.material = Array.isArray(node.material)
        ? node.material.map((mat) => registerClonedMaterial(node, mat))
        : registerClonedMaterial(node, node.material);
    }
  });

  const bindings: (BoneBinding | null)[] = BEAR_BONES.map((key) => {
    const bone = bonesByName.get(normalizeBoneName(GLB_BONE_NAMES[key]));
    if (bone === undefined) {
      return null;
    }
    const worldRestQuat = new Quaternion();
    bone.getWorldQuaternion(worldRestQuat);
    return {
      bone,
      restPos: bone.position.clone(),
      restQuat: bone.quaternion.clone(),
      worldRestQuat,
      worldRestInv: worldRestQuat.clone().invert(),
    };
  });

  const hipsBinding = bindings[BEAR_BONE_INDEX.hips] ?? null;
  let activeExpression: BearExpression | null = null;
  let activeBlink = -1;
  let bodyVisible = true;

  const applyMorphTargets = (
    expression: BearExpression,
    blink: number
  ): void => {
    const weights = BEAR_EXPRESSION_MORPHS[expression];
    const blinkWeight =
      blink > 0 && canBlinkExpression(expression)
        ? Math.sin(Math.min(1, Math.max(0, blink)) * Math.PI)
        : 0;
    for (const mesh of morphMeshes) {
      const dict = mesh.morphTargetDictionary;
      const inf = mesh.morphTargetInfluences;
      if (dict === undefined || inf === undefined) {
        continue;
      }
      for (const name of BEAR_MORPH_TARGETS) {
        const idx = dict[name];
        if (idx === undefined) {
          continue;
        }
        const base = weights[name];
        inf[idx] =
          name === "Blink_L" || name === "Blink_R"
            ? Math.min(1, base + (1 - base) * blinkWeight)
            : base;
      }
    }
  };

  const setExpression = (expression: BearExpression, blink = 0): void => {
    if (expression === activeExpression && blink === activeBlink) {
      return;
    }
    activeExpression = expression;
    activeBlink = blink;
    applyMorphTargets(expression, blink);
  };

  const setBodyVisible = (visible: boolean): void => {
    if (visible === bodyVisible) {
      return;
    }
    bodyVisible = visible;
    for (const mesh of bodyMeshes) {
      mesh.visible = visible;
    }
    if (!visible) {
      shadow.mesh.visible = false;
    }
  };

  const resetRest = (): void => {
    for (const binding of bindings) {
      if (binding === null) {
        continue;
      }
      binding.bone.position.copy(binding.restPos);
      binding.bone.quaternion.copy(binding.restQuat);
    }
  };

  const applyPose = (pose: BearPose): void => {
    setExpression(pose.expression, pose.blink);
    for (let i = 0; i < BEAR_BONE_COUNT; i += 1) {
      const binding = bindings[i];
      if (binding === null) {
        continue;
      }
      const base = i * 3;
      const rx = pose.rotation[base] ?? 0;
      const ry = pose.rotation[base + 1] ?? 0;
      const rz = pose.rotation[base + 2] ?? 0;
      if (rx === 0 && ry === 0 && rz === 0) {
        binding.bone.quaternion.copy(binding.restQuat);
      } else {
        tempEuler.set(rx, ry, rz, "XYZ");
        tempDelta.setFromEuler(tempEuler);
        tempLocal
          .copy(binding.worldRestInv)
          .multiply(tempDelta)
          .multiply(binding.worldRestQuat);
        binding.bone.quaternion.copy(binding.restQuat).multiply(tempLocal);
      }
    }
    if (hipsBinding !== null) {
      hipsBinding.bone.position.set(
        hipsBinding.restPos.x + (pose.rootOffset[0] ?? 0),
        hipsBinding.restPos.y + (pose.rootOffset[1] ?? 0),
        hipsBinding.restPos.z + (pose.rootOffset[2] ?? 0)
      );
    }
  };

  const setSkinTextures = (textures: BearSkinTextures | null): void => {
    for (const slot of bodyMaterialSlots) {
      slot.mat.map = textures?.body ?? slot.defaultMap;
      slot.mat.needsUpdate = true;
    }
    for (const slot of headBaseMaterialSlots) {
      slot.mat.map = textures?.head ?? slot.defaultMap;
      slot.mat.needsUpdate = true;
    }
    for (const slot of eyesMaterialSlots) {
      slot.mat.map = textures?.eyes ?? slot.defaultMap;
      slot.mat.needsUpdate = true;
    }
    for (const slot of detailsMaterialSlots) {
      slot.mat.map = textures?.details ?? slot.defaultMap;
      slot.mat.needsUpdate = true;
    }
    for (const slot of noseMaterialSlots) {
      if (textures === null) {
        slot.mat.color.copy(slot.defaultColor);
      } else {
        slot.mat.color.setHex(textures.noseColor);
      }
    }
    for (const slot of pawPadMaterialSlots) {
      if (textures === null) {
        slot.mat.color.copy(slot.defaultColor);
      } else {
        slot.mat.color.setHex(textures.pawPadColor);
      }
    }
  };

  setExpression("neutral", 0);

  return {
    root,
    model,
    setExpression,
    setBodyVisible,
    setMode: shadow.setMode,
    setSkinTextures,
    applyPose,
    resetRest,
    dispose: () => {
      for (const mat of clonedMaterials) {
        mat.dispose();
      }
      shadow.dispose();
    },
  };
};

interface StudioPalette {
  readonly exposure: number;
  readonly keyColor: number;
  readonly keyIntensity: number;
  readonly fillColor: number;
  readonly fillIntensity: number;
  readonly rimColor: number;
  readonly rimIntensity: number;
  readonly hemiSky: number;
  readonly hemiGround: number;
  readonly hemiIntensity: number;
}

const STUDIO_PALETTES: Readonly<Record<CubMode, StudioPalette>> = {
  day: {
    exposure: 1,
    keyColor: 0xff_fb_f5,
    keyIntensity: 1.65,
    fillColor: 0xf4_f7_ff,
    fillIntensity: 0.95,
    rimColor: 0xf6_f8_ff,
    rimIntensity: 0.95,
    hemiSky: 0xff_ff_ff,
    hemiGround: 0xa4_a8_b2,
    hemiIntensity: 1.25,
  },
  night: {
    exposure: 0.94,
    keyColor: 0xe6_ef_ff,
    keyIntensity: 1.45,
    fillColor: 0xa6_be_e2,
    fillIntensity: 0.85,
    rimColor: 0xf2_c8_7d,
    rimIntensity: 1.12,
    hemiSky: 0xd8_e4_f7,
    hemiGround: 0x4b_58_72,
    hemiIntensity: 1.05,
  },
};

export interface BearStudio {
  readonly setMode: (mode: CubMode) => void;
  readonly dispose: () => void;
}

export const setupBearStudio = (
  renderer: WebGLRenderer,
  scene: Scene,
  mode: CubMode
): BearStudio => {
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;

  const keyLight = new DirectionalLight(0xff_fb_f5, 1.85);
  keyLight.position.set(-1.9, 3.1, 3.4);
  scene.add(keyLight);

  const fillLight = new DirectionalLight(0xf2_f6_ff, 0.95);
  fillLight.position.set(2.5, 2.2, 2.8);
  scene.add(fillLight);

  const rimLight = new DirectionalLight(0xf6_f8_ff, 1.05);
  rimLight.position.set(-1.2, 2.8, -3.2);
  scene.add(rimLight);

  const hemiLight = new HemisphereLight(0xf8_f9_fc, 0x62_65_6e, 1.05);
  scene.add(hemiLight);

  const setMode = (next: CubMode): void => {
    const palette = STUDIO_PALETTES[next];
    renderer.toneMappingExposure = palette.exposure;
    keyLight.color.setHex(palette.keyColor);
    keyLight.intensity = palette.keyIntensity;
    fillLight.color.setHex(palette.fillColor);
    fillLight.intensity = palette.fillIntensity;
    rimLight.color.setHex(palette.rimColor);
    rimLight.intensity = palette.rimIntensity;
    hemiLight.color.setHex(palette.hemiSky);
    hemiLight.groundColor.setHex(palette.hemiGround);
    hemiLight.intensity = palette.hemiIntensity;
  };

  setMode(mode);

  return {
    setMode,
    dispose: () => {
      scene.remove(keyLight, fillLight, rimLight, hemiLight);
    },
  };
};
