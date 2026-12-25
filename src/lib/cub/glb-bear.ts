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
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  ShaderChunk,
  TextureLoader,
  Vector2,
} from "three";
import type {
  AnimationClip,
  Bone,
  Material,
  Object3D,
  Scene,
  Texture,
  WebGLRenderer,
  Vector3,
} from "three";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";

import type { CubMode } from "./contract.ts";

export const BEAR_MODEL_URL = "/models/bear.glb";
export const ROAST_CHICKEN_MODEL_URL = "/models/roast_chicken.glb";
export const DRACO_DECODER_PATH = "/draco/";

export type BearSkin = "classic" | "runa" | "alf";

export interface BearSkinTextures {
  readonly body: Texture;
  readonly head: Texture;
  readonly face: Texture;
}

const BEAR_SKIN_TEXTURE_URLS: Readonly<
  Record<
    Exclude<BearSkin, "classic">,
    { readonly body: string; readonly head: string; readonly face: string }
  >
> = {
  runa: {
    body: "/models/skins/runa/body.webp",
    head: "/models/skins/runa/head.webp",
    face: "/models/skins/runa/face.webp",
  },
  alf: {
    body: "/models/skins/alf/body.webp",
    head: "/models/skins/alf/head.webp",
    face: "/models/skins/alf/face.webp",
  },
};

const skinTextureCache = new Map<
  Exclude<BearSkin, "classic">,
  Promise<BearSkinTextures>
>();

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

const HEAD_SWAP_BONE_NAMES: Readonly<Record<BearExpression, string>> = {
  neutral: "HeadSwap_Neutral",
  bigSmile: "HeadSwap_BigSmile",
  shocked: "HeadSwap_Shocked",
  tired: "HeadSwap_Tired",
  wink: "HeadSwap_Wink",
  sad: "HeadSwap_Sad",
};

const HEAD_MATERIAL_TO_EXPRESSION: Readonly<Record<string, BearExpression>> = {
  Mat_Head_Neutral: "neutral",
  Mat_Head_BigSmile: "bigSmile",
  Mat_Head_Shocked: "shocked",
  Mat_Head_Tired: "tired",
  Mat_Head_Wink: "wink",
  Mat_Head_Sad: "sad",
};

const BODY_MATERIAL_NAMES = new Set(["Mat_Bear_Body", "Mat_Bear_Body_New"]);
const HEAD_BASE_MATERIAL_NAME = "Mat_Head_Base";
const FACE_ATLAS_MATERIAL_NAME = "Mat_Bear_Face";
const BEAR_TEXTURE_ANISOTROPY = 8;

const applyTextureAnisotropy = (tex: Texture | null): void => {
  if (tex === null) {
    return;
  }
  tex.anisotropy = BEAR_TEXTURE_ANISOTROPY;
  tex.needsUpdate = true;
};

const configureSkinTexture = (tex: Texture): Texture => {
  tex.flipY = false;
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.offset.set(0, 0);
  tex.anisotropy = BEAR_TEXTURE_ANISOTROPY;
  tex.needsUpdate = true;
  return tex;
};

const fetchSkinTextures = async (
  skin: Exclude<BearSkin, "classic">
): Promise<BearSkinTextures> => {
  const urls = BEAR_SKIN_TEXTURE_URLS[skin];
  const loader = new TextureLoader();
  try {
    const [body, head, face] = await Promise.all([
      loader.loadAsync(urls.body),
      loader.loadAsync(urls.head),
      loader.loadAsync(urls.face),
    ]);
    return {
      body: configureSkinTexture(body),
      head: configureSkinTexture(head),
      face: configureSkinTexture(face),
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

const EXPRESSION_TILE: Readonly<Record<BearExpression, number>> = {
  neutral: 0,
  bigSmile: 1,
  shocked: 2,
  tired: 3,
  wink: 4,
  sad: 5,
};

const HALF_BLINK_TILE = 6;
const CLOSED_BLINK_TILE = 7;

interface MorphWeights {
  readonly SnoutBigSmile: number;
  readonly JawOpen: number;
  readonly SnoutDroop: number;
}

const EXPRESSION_MORPHS: Readonly<Record<BearExpression, MorphWeights>> = {
  neutral: { SnoutBigSmile: 0, JawOpen: 0, SnoutDroop: 0 },
  bigSmile: { SnoutBigSmile: 0.7, JawOpen: 0.1, SnoutDroop: 0 },
  shocked: { SnoutBigSmile: 0, JawOpen: 0.95, SnoutDroop: 0 },
  tired: { SnoutBigSmile: 0, JawOpen: 0.35, SnoutDroop: 0.65 },
  wink: { SnoutBigSmile: 0.25, JawOpen: 0, SnoutDroop: 0 },
  sad: { SnoutBigSmile: 0, JawOpen: 0, SnoutDroop: 0.9 },
};

const BLINK_DURATION = 0.285;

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

const firstMaterialName = (material: Material | Material[]): string => {
  const mat = Array.isArray(material) ? material[0] : material;
  return mat?.name ?? "";
};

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

interface FaceAtlasUniforms {
  readonly uEyeA: { value: Vector2 };
  readonly uEyeB: { value: Vector2 };
  readonly uEyeMix: { value: number };
  readonly uMouthA: { value: Vector2 };
  readonly uMouthB: { value: Vector2 };
  readonly uMouthMix: { value: number };
}

const setAtlasTile = (idx: number, out: Vector2): void => {
  const col = idx % 4;
  const row = Math.floor(idx / 4);
  out.set(col / 4, row / 2);
};

const patchFaceAtlasMaterial = (
  mat: MeshStandardMaterial
): FaceAtlasUniforms => {
  for (const tex of [
    mat.map,
    mat.normalMap,
    mat.roughnessMap,
    mat.metalnessMap,
    mat.aoMap,
  ]) {
    if (tex !== null) {
      tex.wrapS = RepeatWrapping;
      tex.wrapT = RepeatWrapping;
      tex.offset.set(0, 0);
    }
  }
  const uniforms: FaceAtlasUniforms = {
    uEyeA: { value: new Vector2(0, 0) },
    uEyeB: { value: new Vector2(0, 0) },
    uEyeMix: { value: 1 },
    uMouthA: { value: new Vector2(0, 0) },
    uMouthB: { value: new Vector2(0, 0) },
    uMouthMix: { value: 1 },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform vec2 uEyeA;
        uniform vec2 uEyeB;
        uniform float uEyeMix;
        uniform vec2 uMouthA;
        uniform vec2 uMouthB;
        uniform float uMouthMix;
        vec4 sampleFaceAtlas(sampler2D tex, vec2 baseUv) {
          float cellV = baseUv.y * 2.0;
          float regionMask = smoothstep(0.615, 0.655, cellV);
          vec4 eyeCol = mix(texture2D(tex, baseUv + uEyeA), texture2D(tex, baseUv + uEyeB), uEyeMix);
          vec4 mouthCol = mix(texture2D(tex, baseUv + uMouthA), texture2D(tex, baseUv + uMouthB), uMouthMix);
          return mix(eyeCol, mouthCol, regionMask);
        }`
      )
      .replace(
        "#include <map_fragment>",
        ShaderChunk.map_fragment.replaceAll(
          "texture2D( map, vMapUv )",
          "sampleFaceAtlas( map, vMapUv )"
        )
      )
      .replace(
        "#include <normal_fragment_maps>",
        ShaderChunk.normal_fragment_maps.replaceAll(
          "texture2D( normalMap, vNormalMapUv )",
          "sampleFaceAtlas( normalMap, vNormalMapUv )"
        )
      )
      .replace(
        "#include <roughnessmap_fragment>",
        ShaderChunk.roughnessmap_fragment.replaceAll(
          "texture2D( roughnessMap, vRoughnessMapUv )",
          "sampleFaceAtlas( roughnessMap, vRoughnessMapUv )"
        )
      )
      .replace(
        "#include <metalnessmap_fragment>",
        ShaderChunk.metalnessmap_fragment.replaceAll(
          "texture2D( metalnessMap, vMetalnessMapUv )",
          "sampleFaceAtlas( metalnessMap, vMetalnessMapUv )"
        )
      )
      .replace(
        "#include <aomap_fragment>",
        ShaderChunk.aomap_fragment.replaceAll(
          "texture2D( aoMap, vAoMapUv )",
          "sampleFaceAtlas( aoMap, vAoMapUv )"
        )
      );
  };
  mat.customProgramCacheKey = () => "bear_face_atlas_4x2_blend_v3";
  mat.needsUpdate = true;
  return uniforms;
};

const canBlinkExpression = (expression: BearExpression): boolean =>
  expression === "neutral" ||
  expression === "shocked" ||
  expression === "tired" ||
  expression === "sad";

const updateFaceAtlasUniforms = (
  uniforms: FaceAtlasUniforms,
  expression: BearExpression,
  blink: number
): void => {
  const baseTile = EXPRESSION_TILE[expression];
  setAtlasTile(baseTile, uniforms.uMouthA.value);
  setAtlasTile(baseTile, uniforms.uMouthB.value);
  uniforms.uMouthMix.value = 1;

  if (blink <= 0 || !canBlinkExpression(expression)) {
    setAtlasTile(baseTile, uniforms.uEyeA.value);
    setAtlasTile(baseTile, uniforms.uEyeB.value);
    uniforms.uEyeMix.value = 1;
    return;
  }

  const bt = Math.min(1, blink) * BLINK_DURATION;
  if (bt < 0.055) {
    setAtlasTile(baseTile, uniforms.uEyeA.value);
    setAtlasTile(HALF_BLINK_TILE, uniforms.uEyeB.value);
    uniforms.uEyeMix.value = bt / 0.055;
  } else if (bt < 0.115) {
    setAtlasTile(HALF_BLINK_TILE, uniforms.uEyeA.value);
    setAtlasTile(CLOSED_BLINK_TILE, uniforms.uEyeB.value);
    uniforms.uEyeMix.value = (bt - 0.055) / 0.06;
  } else if (bt < 0.165) {
    setAtlasTile(CLOSED_BLINK_TILE, uniforms.uEyeA.value);
    setAtlasTile(CLOSED_BLINK_TILE, uniforms.uEyeB.value);
    uniforms.uEyeMix.value = 1;
  } else if (bt < 0.225) {
    setAtlasTile(CLOSED_BLINK_TILE, uniforms.uEyeA.value);
    setAtlasTile(HALF_BLINK_TILE, uniforms.uEyeB.value);
    uniforms.uEyeMix.value = (bt - 0.165) / 0.06;
  } else {
    setAtlasTile(HALF_BLINK_TILE, uniforms.uEyeA.value);
    setAtlasTile(baseTile, uniforms.uEyeB.value);
    uniforms.uEyeMix.value = Math.min(1, (bt - 0.225) / 0.06);
  }
};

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
  readonly setMode: (mode: CubMode) => void;
  readonly setSkinTextures: (textures: BearSkinTextures | null) => void;
  readonly applyPose: (pose: BearPose) => void;
  readonly dispose: () => void;
}

const tempEuler = new Euler(0, 0, 0, "XYZ");
const tempDelta = new Quaternion();
const tempLocal = new Quaternion();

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
  const swapBones = new Map<BearExpression, Bone>();
  const headMeshes = new Map<BearExpression, Mesh[]>();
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
  const faceMaterialSlots: {
    readonly mat: MeshStandardMaterial;
    readonly defaultMap: Texture | null;
  }[] = [];
  let faceUniforms: FaceAtlasUniforms | null = null;

  const cloneStandardMaterial = (node: Mesh): MeshStandardMaterial | null => {
    const source = Array.isArray(node.material)
      ? node.material[0]
      : node.material;
    if (!(source instanceof MeshStandardMaterial)) {
      return null;
    }
    const cloned = source.clone();
    applyTextureAnisotropy(cloned.map);
    applyTextureAnisotropy(cloned.normalMap);
    applyTextureAnisotropy(cloned.roughnessMap);
    applyTextureAnisotropy(cloned.metalnessMap);
    applyTextureAnisotropy(cloned.aoMap);
    clonedMaterials.push(cloned);
    node.material = cloned;
    return cloned;
  };

  for (const expr of BEAR_EXPRESSIONS) {
    headMeshes.set(expr, []);
  }

  model.traverse((node) => {
    if (isBone(node)) {
      bonesByName.set(normalizeBoneName(node.name), node);
      for (const expr of BEAR_EXPRESSIONS) {
        if (node.name === HEAD_SWAP_BONE_NAMES[expr]) {
          swapBones.set(expr, node);
        }
      }
    }
    if (isMesh(node)) {
      node.frustumCulled = false;
      if (
        node.morphTargetDictionary !== undefined &&
        node.morphTargetInfluences !== undefined
      ) {
        morphMeshes.push(node);
      }
      const matName = firstMaterialName(node.material);
      if (BODY_MATERIAL_NAMES.has(matName)) {
        const cloned = cloneStandardMaterial(node);
        if (cloned !== null) {
          bodyMaterialSlots.push({ mat: cloned, defaultMap: cloned.map });
        }
      } else if (matName === HEAD_BASE_MATERIAL_NAME) {
        const cloned = cloneStandardMaterial(node);
        if (cloned !== null) {
          headBaseMaterialSlots.push({ mat: cloned, defaultMap: cloned.map });
        }
      } else if (matName === FACE_ATLAS_MATERIAL_NAME) {
        const cloned = cloneStandardMaterial(node);
        if (cloned !== null) {
          faceMaterialSlots.push({ mat: cloned, defaultMap: cloned.map });
          faceUniforms = patchFaceAtlasMaterial(cloned);
        }
      } else {
        const expr = HEAD_MATERIAL_TO_EXPRESSION[matName];
        if (expr !== undefined) {
          headMeshes.get(expr)?.push(node);
        }
      }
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

  const applyMorphTargets = (expression: BearExpression): void => {
    const weights = EXPRESSION_MORPHS[expression];
    for (const mesh of morphMeshes) {
      const dict = mesh.morphTargetDictionary;
      const inf = mesh.morphTargetInfluences;
      if (dict === undefined || inf === undefined) {
        continue;
      }
      const smileIdx = dict.SnoutBigSmile;
      if (smileIdx !== undefined) {
        inf[smileIdx] = weights.SnoutBigSmile;
      }
      const jawIdx = dict.JawOpen;
      if (jawIdx !== undefined) {
        inf[jawIdx] = weights.JawOpen;
      }
      const droopIdx = dict.SnoutDroop;
      if (droopIdx !== undefined) {
        inf[droopIdx] = weights.SnoutDroop;
      }
    }
  };

  const setExpression = (expression: BearExpression, blink = 0): void => {
    const exprChanged = expression !== activeExpression;
    const blinkChanged = blink !== activeBlink;
    if (!exprChanged && !blinkChanged) {
      return;
    }
    activeExpression = expression;
    activeBlink = blink;

    if (faceUniforms !== null) {
      updateFaceAtlasUniforms(faceUniforms, expression, blink);
    }
    if (exprChanged) {
      applyMorphTargets(expression);
      for (const expr of BEAR_EXPRESSIONS) {
        const isMatch = expr === expression;
        const swapBone = swapBones.get(expr);
        if (swapBone !== undefined) {
          const s = isMatch ? 1 : 0;
          swapBone.scale.set(s, s, s);
        }
        const meshes = headMeshes.get(expr);
        if (meshes !== undefined) {
          for (const mesh of meshes) {
            mesh.visible = isMatch;
          }
        }
      }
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
    for (const slot of faceMaterialSlots) {
      slot.mat.map = textures?.face ?? slot.defaultMap;
      slot.mat.needsUpdate = true;
    }
  };

  setExpression("neutral", 0);

  return {
    root,
    setMode: shadow.setMode,
    setSkinTextures,
    applyPose,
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
