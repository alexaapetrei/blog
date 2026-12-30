import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  Bone,
  BufferGeometry,
  Color,
  Group,
  Mesh,
  MeshStandardMaterial,
  NearestFilter,
  Quaternion,
  Texture,
  Vector3,
} from "three";
import type { Object3D } from "three";

import {
  BEAR_EXPRESSIONS,
  BEAR_EXPRESSION_MORPHS,
  BEAR_MORPH_TARGETS,
  BEAR_SKIN_SOLID_COLORS,
  BEAR_SKIN_TEXTURE_URLS,
  blendBearPose,
  createBearPose,
  createGlbBearRig,
  sampleBearBlink,
  setBearBoneRot,
} from "./glb-bear.ts";
import type { BearMorphTarget, BearTemplate } from "./glb-bear.ts";

const HEAD_PLUSH_MORPHS: readonly BearMorphTarget[] = [
  "HappyWink_L",
  "HappyWink_R",
  "HappyBrows",
  "SnoutBigSmile",
  "JawOpen",
  "SnoutDroop",
];

const makeMorphDict = (
  names: readonly BearMorphTarget[]
): Record<string, number> =>
  Object.fromEntries(names.map((name, index) => [name, index]));

interface NimbleStubMaps {
  readonly body: Texture;
  readonly head: Texture;
  readonly eyes: Texture;
  readonly details: Texture;
  readonly noseColor: Color;
  readonly pawPadColor: Color;
}

const buildNimbleStubTemplate = (): {
  readonly template: BearTemplate;
  readonly defaults: NimbleStubMaps;
} => {
  const scene = new Group();
  const root = new Bone();
  root.name = "Root";
  const hips = new Bone();
  hips.name = "Hips";
  hips.position.set(0, 0.34, -0.015);
  const spine = new Bone();
  spine.name = "Spine";
  spine.position.set(0, 0.16, 0);
  const chest = new Bone();
  chest.name = "Chest";
  chest.position.set(0, 0.16, 0);
  const neck = new Bone();
  neck.name = "Neck";
  neck.position.set(0, 0.17, 0);
  const head = new Bone();
  head.name = "Head";
  head.position.set(0, 0.11, 0);

  const upperArmL = new Bone();
  upperArmL.name = "UpperArm.L";
  upperArmL.position.set(0.36, 0.04, 0);
  upperArmL.quaternion.setFromAxisAngle(new Vector3(0, 0, 1), -Math.PI / 2);

  const defaults: NimbleStubMaps = {
    body: new Texture(),
    head: new Texture(),
    eyes: new Texture(),
    details: new Texture(),
    noseColor: new Color(0x2d_1b_14),
    pawPadColor: new Color(0xdc_a3_9d),
  };

  const headPlush = new Mesh(
    new BufferGeometry(),
    new MeshStandardMaterial({ name: "Mat_Head_Base", map: defaults.head })
  );
  headPlush.name = "Bear_Head_Plush";
  headPlush.morphTargetDictionary = makeMorphDict(HEAD_PLUSH_MORPHS);
  headPlush.morphTargetInfluences = HEAD_PLUSH_MORPHS.map(() => 0);

  const faceDetails = new Mesh(
    new BufferGeometry(),
    new MeshStandardMaterial({
      name: "Mat_Bear_Details",
      map: defaults.details,
    })
  );
  faceDetails.name = "Bear_Face_Details";
  faceDetails.morphTargetDictionary = makeMorphDict(BEAR_MORPH_TARGETS);
  faceDetails.morphTargetInfluences = BEAR_MORPH_TARGETS.map(() => 0);

  const eyesMesh = new Mesh(
    new BufferGeometry(),
    new MeshStandardMaterial({ name: "Mat_Bear_Eyes", map: defaults.eyes })
  );
  eyesMesh.name = "Bear_Eyes";

  const noseMesh = new Mesh(
    new BufferGeometry(),
    new MeshStandardMaterial({
      name: "Mat_Bear_Nose",
      color: defaults.noseColor.clone(),
    })
  );
  noseMesh.name = "Bear_Nose";

  head.add(headPlush, faceDetails, eyesMesh, noseMesh);

  const bodyGroup = new Group();
  bodyGroup.name = "Bear_Body";
  const bodyPlush = new Mesh(
    new BufferGeometry(),
    new MeshStandardMaterial({ name: "Mat_Bear_Body_New", map: defaults.body })
  );
  bodyPlush.name = "Bear_Body_1";
  const pawPads = new Mesh(
    new BufferGeometry(),
    new MeshStandardMaterial({
      name: "Mat_Bear_PawPad",
      color: defaults.pawPadColor.clone(),
    })
  );
  pawPads.name = "Bear_Body_2";
  bodyGroup.add(bodyPlush, pawPads);

  neck.add(head);
  chest.add(neck, upperArmL);
  spine.add(chest);
  hips.add(spine);
  root.add(hips);
  scene.add(bodyGroup, root);

  return { template: { scene, animations: [] }, defaults };
};

const materialOf = (
  root: Group,
  name: string
): MeshStandardMaterial | undefined => {
  const node = root.getObjectByName(name);
  if (!(node instanceof Mesh)) {
    return undefined;
  }
  const mat: unknown = Array.isArray(node.material)
    ? node.material[0]
    : node.material;
  return mat instanceof MeshStandardMaterial ? mat : undefined;
};

const readMorphWeight = (
  node: Object3D | undefined,
  name: BearMorphTarget
): number | undefined => {
  if (!(node instanceof Mesh)) {
    return undefined;
  }
  const idx = node.morphTargetDictionary?.[name];
  return idx === undefined ? undefined : node.morphTargetInfluences?.[idx];
};

await describe("glb-bear", async () => {
  await it("drives all 11 morph targets across head meshes and applies the blink curve", () => {
    const { template } = buildNimbleStubTemplate();
    const rig = createGlbBearRig(template, "day");
    const faceDetails = rig.model.getObjectByName("Bear_Face_Details");
    const headPlush = rig.model.getObjectByName("Bear_Head_Plush");

    for (const expr of BEAR_EXPRESSIONS) {
      rig.setExpression(expr, 0);
      const expected = BEAR_EXPRESSION_MORPHS[expr];
      assert.deepStrictEqual(
        BEAR_MORPH_TARGETS.map((name) => readMorphWeight(faceDetails, name)),
        BEAR_MORPH_TARGETS.map((name) => expected[name])
      );
      assert.deepStrictEqual(
        HEAD_PLUSH_MORPHS.map((name) => readMorphWeight(headPlush, name)),
        HEAD_PLUSH_MORPHS.map((name) => expected[name])
      );
    }

    rig.setExpression("neutral", 0.5);
    assert.deepStrictEqual(
      [
        readMorphWeight(faceDetails, "Blink_L"),
        readMorphWeight(faceDetails, "Blink_R"),
      ],
      [1, 1]
    );

    rig.setExpression("bigSmile", 0.5);
    assert.deepStrictEqual(
      [
        readMorphWeight(faceDetails, "Blink_L"),
        readMorphWeight(faceDetails, "Blink_R"),
      ],
      [0, 0]
    );

    rig.setExpression("tired", 0.5);
    assert.deepStrictEqual(
      [
        readMorphWeight(faceDetails, "Blink_L"),
        readMorphWeight(faceDetails, "Blink_R"),
      ],
      [0, 0]
    );

    assert.deepStrictEqual(
      [sampleBearBlink(0), sampleBearBlink(4.05) > 0],
      [0, true]
    );

    rig.dispose();
  });

  await it("keeps rigid head children parented to each cloned Head bone with isolated materials and morphs", () => {
    const { template } = buildNimbleStubTemplate();
    const runaRig = createGlbBearRig(template, "night");
    const alfRig = createGlbBearRig(template, "night");

    const runaHead = runaRig.model.getObjectByName("Head");
    const alfHead = alfRig.model.getObjectByName("Head");
    assert.notStrictEqual(runaHead, alfHead);

    for (const name of [
      "Bear_Head_Plush",
      "Bear_Face_Details",
      "Bear_Eyes",
      "Bear_Nose",
    ]) {
      assert.strictEqual(runaRig.model.getObjectByName(name)?.parent, runaHead);
      assert.strictEqual(alfRig.model.getObjectByName(name)?.parent, alfHead);
    }

    const headMatA = materialOf(runaRig.root, "Bear_Head_Plush");
    const headMatB = materialOf(alfRig.root, "Bear_Head_Plush");
    const bodyMatA = materialOf(runaRig.root, "Bear_Body_1");
    const pawPadMatA = materialOf(runaRig.root, "Bear_Body_2");
    const detailsMatA = materialOf(runaRig.root, "Bear_Face_Details");

    runaRig.setExpression("shocked");
    alfRig.setExpression("sad");

    const faceA = runaRig.model.getObjectByName("Bear_Face_Details");
    const faceB = alfRig.model.getObjectByName("Bear_Face_Details");

    assert.deepStrictEqual(
      {
        distinctMaterials: headMatA !== headMatB,
        bodyRoughness: bodyMatA?.roughness,
        headRoughness: headMatA?.roughness,
        detailsRoughness: detailsMatA?.roughness,
        pawPadRoughness: pawPadMatA?.roughness,
        detailsMinFilter: detailsMatA?.map?.minFilter,
        detailsMagFilter: detailsMatA?.map?.magFilter,
        detailsMipmaps: detailsMatA?.map?.generateMipmaps,
        runaJaw: readMorphWeight(faceA, "JawOpen"),
        alfJaw: readMorphWeight(faceB, "JawOpen"),
        alfDroop: readMorphWeight(faceB, "SnoutDroop"),
      },
      {
        distinctMaterials: true,
        bodyRoughness: 0.84,
        headRoughness: 0.84,
        detailsRoughness: 0.84,
        pawPadRoughness: 0.72,
        detailsMinFilter: NearestFilter,
        detailsMagFilter: NearestFilter,
        detailsMipmaps: false,
        runaJaw: 1,
        alfJaw: 0,
        alfDroop: 1,
      }
    );

    runaRig.dispose();
    alfRig.dispose();
  });

  await it("hides both body plush and paw pads in head-only framing", () => {
    const { template } = buildNimbleStubTemplate();
    const rig = createGlbBearRig(template, "day");
    const bodyPlush = rig.model.getObjectByName("Bear_Body_1");
    const pawPads = rig.model.getObjectByName("Bear_Body_2");
    const shadow = rig.root.getObjectByName("bearContactShadow");
    const headPlush = rig.model.getObjectByName("Bear_Head_Plush");
    const eyes = rig.model.getObjectByName("Bear_Eyes");
    const nose = rig.model.getObjectByName("Bear_Nose");

    rig.setBodyVisible(false);
    assert.deepStrictEqual(
      [
        bodyPlush?.visible,
        pawPads?.visible,
        shadow?.visible,
        headPlush?.visible,
        eyes?.visible,
        nose?.visible,
      ],
      [false, false, false, true, true, true]
    );

    rig.setBodyVisible(true);
    assert.deepStrictEqual(
      [
        bodyPlush?.visible,
        pawPads?.visible,
        shadow?.visible,
        headPlush?.visible,
      ],
      [true, true, false, true]
    );

    rig.dispose();
  });

  await it("swaps Runa and Alf textures and solid colors and restores Classic defaults on null", () => {
    assert.deepStrictEqual(BEAR_SKIN_TEXTURE_URLS, {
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
    });
    assert.deepStrictEqual(BEAR_SKIN_SOLID_COLORS, {
      runa: { nose: 0xea_8d_a1, pawPad: 0xec_98_ae },
      alf: { nose: 0xea_8d_a1, pawPad: 0xec_98_ae },
    });

    const { template, defaults } = buildNimbleStubTemplate();
    const rig = createGlbBearRig(template, "night");

    const runa = {
      body: new Texture(),
      head: new Texture(),
      eyes: new Texture(),
      details: new Texture(),
      noseColor: BEAR_SKIN_SOLID_COLORS.runa.nose,
      pawPadColor: BEAR_SKIN_SOLID_COLORS.runa.pawPad,
    };
    const alf = {
      body: new Texture(),
      head: new Texture(),
      eyes: new Texture(),
      details: new Texture(),
      noseColor: BEAR_SKIN_SOLID_COLORS.alf.nose,
      pawPadColor: BEAR_SKIN_SOLID_COLORS.alf.pawPad,
    };

    const snapshot = () => ({
      body: materialOf(rig.root, "Bear_Body_1")?.map,
      head: materialOf(rig.root, "Bear_Head_Plush")?.map,
      eyes: materialOf(rig.root, "Bear_Eyes")?.map,
      details: materialOf(rig.root, "Bear_Face_Details")?.map,
      noseHex: materialOf(rig.root, "Bear_Nose")?.color.getHex(),
      pawPadHex: materialOf(rig.root, "Bear_Body_2")?.color.getHex(),
    });

    rig.setSkinTextures(runa);
    assert.deepStrictEqual(snapshot(), {
      body: runa.body,
      head: runa.head,
      eyes: runa.eyes,
      details: runa.details,
      noseHex: 0xea_8d_a1,
      pawPadHex: 0xec_98_ae,
    });

    rig.setSkinTextures(alf);
    assert.deepStrictEqual(snapshot(), {
      body: alf.body,
      head: alf.head,
      eyes: alf.eyes,
      details: alf.details,
      noseHex: 0xea_8d_a1,
      pawPadHex: 0xec_98_ae,
    });

    rig.setSkinTextures(null);
    assert.deepStrictEqual(snapshot(), {
      body: defaults.body,
      head: defaults.head,
      eyes: defaults.eyes,
      details: defaults.details,
      noseHex: defaults.noseColor.getHex(),
      pawPadHex: defaults.pawPadColor.getHex(),
    });

    rig.dispose();
  });

  await it("applies character-space bone rotations, blends poses, and resets to rest", () => {
    const { template } = buildNimbleStubTemplate();
    const rig = createGlbBearRig(template, "day");

    const poseA = createBearPose("neutral");
    const poseB = createBearPose("wink");
    setBearBoneRot(poseB, "upperArmL", 0, 0, Math.PI / 2);
    poseB.rootOffset[1] = 0.16;

    const blended = createBearPose();
    blendBearPose(poseA, poseB, 0.5, blended);
    assert.strictEqual(blended.expression, "wink");
    assert.ok(Math.abs((blended.rootOffset[1] ?? 0) - 0.08) < 1e-4);

    rig.applyPose(blended);
    rig.root.updateMatrixWorld(true);

    const upperArm = rig.model.getObjectByName("UpperArm.L");
    const hips = rig.model.getObjectByName("Hips");
    const worldQuat = new Quaternion();
    upperArm?.getWorldQuaternion(worldQuat);
    const armAxis = new Vector3(0, 1, 0).applyQuaternion(worldQuat);

    assert.ok(Math.abs(armAxis.x - Math.SQRT1_2) < 1e-4);
    assert.ok(Math.abs(armAxis.y - Math.SQRT1_2) < 1e-4);
    assert.ok(Math.abs((hips?.position.y ?? 0) - 0.42) < 1e-4);

    rig.resetRest();
    assert.ok(Math.abs((hips?.position.y ?? 0) - 0.34) < 1e-4);

    rig.dispose();
  });
});
