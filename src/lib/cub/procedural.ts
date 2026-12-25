import { resetBearPose, setBearBoneRot } from "./glb-bear.ts";
import type { BearExpression, BearPose } from "./glb-bear.ts";

const BLINK_DURATION = 0.24;

const IDLE_GLANCE_PATTERN: readonly (readonly [number, number, number])[] = [
  [0.34, -0.06, 0.1],
  [0, -0.02, 0.02],
  [-0.36, -0.04, -0.1],
  [0.24, -0.12, -0.07],
  [0, 0.02, 0],
  [-0.26, 0.06, 0.08],
];

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

const smooth01 = (x: number): number => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};

interface IdleSnapshot {
  readonly t: number;
  readonly swimAmount: number;
  readonly yaw: number;
  readonly pitch: number;
  readonly roll: number;
  readonly gestureEnv: number;
  readonly gesturePhase: number;
  readonly gestureKind: number;
  readonly blink: number;
}

const writeZeroGravityPose = (
  snap: IdleSnapshot,
  out: BearPose,
  expression: BearExpression = "neutral"
): void => {
  resetBearPose(out, expression);
  out.blink = snap.blink;

  const {
    t,
    swimAmount,
    yaw,
    pitch,
    roll,
    gestureEnv,
    gesturePhase,
    gestureKind,
  } = snap;
  const swim = clamp01(swimAmount);
  const breath = Math.sin(t * 1.4);
  const floatWave = Math.sin(t * 0.88);
  const floatCos = Math.cos(t * 0.88);
  const armStrokeL = Math.sin(t * 1.35 + 0.3);
  const armStrokeR = Math.sin(t * 1.35 + 2.4);
  const legKickL = Math.sin(t * 1.45 + 0.2);
  const legKickR = Math.sin(t * 1.45 + Math.PI + 0.2);
  const handFlick = Math.sin(gesturePhase * Math.PI * 3) * gestureEnv;

  const rightWave = gestureKind === 0 ? gestureEnv * (1 - swim * 0.5) : 0;
  const starStretch = gestureKind === 1 ? gestureEnv : 0;
  const leftWave = gestureKind === 2 ? gestureEnv * (1 - swim * 0.5) : 0;

  out.rootOffset[0] = 0;
  out.rootOffset[1] = floatWave * 0.02;
  out.rootOffset[2] = 0;

  setBearBoneRot(
    out,
    "hips",
    -0.12 - swim * 0.14 + floatWave * 0.04,
    floatCos * 0.06,
    floatCos * 0.06
  );
  setBearBoneRot(
    out,
    "spine",
    -0.06 - swim * 0.14 + breath * 0.03,
    yaw * 0.07 + floatCos * 0.03,
    floatCos * 0.04
  );
  setBearBoneRot(
    out,
    "chest",
    -0.05 - swim * 0.16 + breath * 0.035 - starStretch * 0.06,
    yaw * 0.14,
    floatWave * 0.03
  );
  setBearBoneRot(
    out,
    "neck",
    0.06 - swim * 0.24 + pitch * 0.28 + breath * 0.015,
    yaw * 0.28,
    roll * 0.25 - floatCos * 0.03
  );
  setBearBoneRot(
    out,
    "head",
    0.08 - swim * 0.32 + pitch * 0.7 - floatWave * 0.03,
    yaw * 0.56,
    roll * 0.7 + starStretch * 0.06
  );
  setBearBoneRot(
    out,
    "tail",
    0.18 + swim * 0.16 + Math.sin(t * 1.8) * 0.12,
    Math.sin(t * 2.3) * 0.26,
    0
  );

  const armPitchSwim = -0.34 * swim;
  const armSweepSwim = 0.28 * swim;
  setBearBoneRot(
    out,
    "shoulderL",
    -0.08 + armPitchSwim * 0.4 + breath * 0.04 - starStretch * 0.08,
    -0.14 - armSweepSwim * 0.3 - leftWave * 0.08,
    0.22 + swim * 0.16 + armStrokeL * 0.1 + starStretch * 0.16 + leftWave * 0.12
  );
  setBearBoneRot(
    out,
    "upperArmL",
    -0.18 +
      armPitchSwim +
      armStrokeL * (0.16 + swim * 0.14) -
      starStretch * 0.14,
    -0.28 - armSweepSwim + armStrokeL * 0.16 - leftWave * 0.22,
    0.52 + swim * 0.34 + armStrokeL * 0.18 + starStretch * 0.3 + leftWave * 0.28
  );
  setBearBoneRot(
    out,
    "forearmL",
    -0.1 - swim * 0.12 + Math.sin(t * 1.35 - 0.35) * 0.14,
    -0.18 + Math.sin(t * 1.35 + 0.8) * 0.16 - leftWave * 0.24,
    0.18 + Math.sin(t * 1.35 - 0.5) * 0.14 + starStretch * 0.14 + leftWave * 0.2
  );
  setBearBoneRot(
    out,
    "handL",
    0.08 +
      Math.sin(t * 1.9) * 0.14 +
      starStretch * 0.16 +
      (gestureKind === 2 ? handFlick * 0.18 : 0),
    -0.06,
    0.1 +
      Math.sin(t * 1.35 + 1.1) * 0.14 +
      (gestureKind === 2 ? handFlick * 0.22 : 0)
  );

  setBearBoneRot(
    out,
    "shoulderR",
    -0.08 + armPitchSwim * 0.4 + breath * 0.04 - starStretch * 0.08,
    0.14 + armSweepSwim * 0.3 + rightWave * 0.08,
    -0.22 -
      swim * 0.16 -
      armStrokeR * 0.1 -
      starStretch * 0.16 -
      rightWave * 0.12
  );
  setBearBoneRot(
    out,
    "upperArmR",
    -0.18 +
      armPitchSwim +
      armStrokeR * (0.16 + swim * 0.14) -
      starStretch * 0.14,
    0.28 + armSweepSwim - armStrokeR * 0.16 + rightWave * 0.22,
    -0.52 -
      swim * 0.34 -
      armStrokeR * 0.18 -
      starStretch * 0.3 -
      rightWave * 0.28
  );
  setBearBoneRot(
    out,
    "forearmR",
    -0.1 - swim * 0.12 + Math.sin(t * 1.35 + 1.75) * 0.14,
    0.18 - Math.sin(t * 1.35 + 2.9) * 0.16 + rightWave * 0.24,
    -0.18 -
      Math.sin(t * 1.35 + 1.6) * 0.14 -
      starStretch * 0.14 -
      rightWave * 0.2
  );
  setBearBoneRot(
    out,
    "handR",
    0.08 +
      Math.sin(t * 1.9 + 1.4) * 0.14 +
      starStretch * 0.16 +
      (gestureKind === 0 ? handFlick * 0.18 : 0),
    0.06,
    -0.1 -
      Math.sin(t * 1.35 + 3.2) * 0.14 -
      (gestureKind === 0 ? handFlick * 0.22 : 0)
  );

  const legExtend = swim * 0.48;
  setBearBoneRot(
    out,
    "thighL",
    -0.32 + legExtend + legKickL * (0.18 + swim * 0.1) - starStretch * 0.08,
    0.06 + legKickL * 0.05,
    0.18 + swim * 0.08 + legKickL * 0.07 + starStretch * 0.1
  );
  setBearBoneRot(
    out,
    "shinL",
    0.46 + swim * 0.18 + Math.sin(t * 1.45 - 0.5) * 0.22,
    0,
    0
  );
  setBearBoneRot(
    out,
    "footL",
    0.24 + swim * 0.24 + Math.sin(t * 1.45 - 0.9) * 0.16,
    0,
    0
  );

  setBearBoneRot(
    out,
    "thighR",
    -0.22 + legExtend + legKickR * (0.18 + swim * 0.1) - starStretch * 0.08,
    -0.06 - legKickR * 0.05,
    -0.18 - swim * 0.08 - legKickR * 0.07 - starStretch * 0.1
  );
  setBearBoneRot(
    out,
    "shinR",
    0.36 + swim * 0.18 + Math.sin(t * 1.45 + Math.PI - 0.5) * 0.22,
    0,
    0
  );
  setBearBoneRot(
    out,
    "footR",
    0.2 + swim * 0.24 + Math.sin(t * 1.45 + Math.PI - 0.9) * 0.16,
    0,
    0
  );
};

export interface ProceduralIdle {
  readonly step: (dt: number) => void;
  readonly sample: (
    out: BearPose,
    expression?: BearExpression,
    swimAmount?: number
  ) => void;
}

export const createProceduralIdle = (
  rng: () => number = Math.random
): ProceduralIdle => {
  let t = 0;
  let yaw = 0;
  let pitch = 0;
  let roll = 0;
  let targetYaw = 0;
  let targetPitch = 0;
  let targetRoll = 0;
  let lookTimer = 0.8;
  let blinkTimer = 1.4;
  let blinkAge = -1;
  let doubleBlinkPending = false;
  let stepIndex = 0;
  let gestureTimer = 2.2;
  let gestureAge = -1;
  let gestureDuration = 2.1;
  let gestureKind = 0;
  let gestureEnv = 0;
  let gesturePhase = 0;

  const step = (dt: number): void => {
    if (dt <= 0) {
      return;
    }
    t += dt;

    lookTimer -= dt;
    if (lookTimer <= 0) {
      const preset = IDLE_GLANCE_PATTERN[
        stepIndex % IDLE_GLANCE_PATTERN.length
      ] ?? [0, 0, 0];
      stepIndex += 1;
      const jitter = (rng() - 0.5) * 0.08;
      targetYaw = preset[0] === 0 ? jitter * 0.4 : preset[0] + jitter;
      targetPitch = preset[1] + (rng() - 0.5) * 0.04;
      targetRoll = preset[2] + (rng() - 0.5) * 0.03;
      lookTimer = preset[0] === 0 ? 1.8 + rng() * 1.4 : 2.1 + rng() * 1.6;
      if (
        blinkAge < 0 &&
        blinkTimer > 0.35 &&
        Math.abs(targetYaw - yaw) > 0.22 &&
        rng() < 0.5
      ) {
        blinkAge = 0;
        blinkTimer = 2.2 + rng() * 2;
      }
    }

    gestureEnv = 0;
    gesturePhase = 0;
    if (gestureAge >= 0) {
      gestureAge += dt;
      if (gestureAge >= gestureDuration) {
        gestureAge = -1;
        gestureTimer = 2.8 + rng() * 2.6;
      } else {
        gesturePhase = gestureAge / gestureDuration;
        const env = Math.sin(gesturePhase * Math.PI);
        gestureEnv = env * env * (3 - 2 * env);
      }
    } else {
      gestureTimer -= dt;
      if (gestureTimer <= 0) {
        gestureKind = (gestureKind + 1) % 3;
        gestureDuration = gestureKind === 1 ? 2.1 : 2.2;
        gestureAge = 0;
      }
    }

    const smooth = 1 - Math.exp(-3.4 * dt);
    yaw += (targetYaw - yaw) * smooth;
    pitch += (targetPitch - pitch) * smooth;
    roll += (targetRoll - roll) * smooth;

    if (blinkAge >= 0) {
      blinkAge += dt;
      if (blinkAge >= BLINK_DURATION) {
        blinkAge = -1;
        if (doubleBlinkPending) {
          doubleBlinkPending = false;
          blinkTimer = 0.14;
        }
      }
    } else {
      blinkTimer -= dt;
      if (blinkTimer <= 0) {
        blinkAge = 0;
        doubleBlinkPending = rng() < 0.2;
        blinkTimer = 2.6 + rng() * 2.4;
      }
    }
  };

  const sample = (
    out: BearPose,
    expression: BearExpression = "neutral",
    swimAmount = 0
  ): void => {
    writeZeroGravityPose(
      {
        t,
        swimAmount,
        yaw,
        pitch,
        roll,
        gestureEnv,
        gesturePhase,
        gestureKind,
        blink: blinkAge >= 0 ? Math.min(1, blinkAge / BLINK_DURATION) : 0,
      },
      out,
      expression
    );
  };

  return { step, sample };
};

export const sampleProceduralIdleRest = (
  out: BearPose,
  expression: BearExpression = "neutral"
): void => {
  writeZeroGravityPose(
    {
      t: 0.5,
      swimAmount: 0.35,
      yaw: 0.08,
      pitch: -0.04,
      roll: 0.04,
      gestureEnv: 0,
      gesturePhase: 0,
      gestureKind: 0,
      blink: 0,
    },
    out,
    expression
  );
};

export const sampleZeroGravityTwirlPose = (
  phase: number,
  out: BearPose
): void => {
  const p = clamp01(phase);
  const env = Math.sin(p * Math.PI);
  const boost = smooth01(env * 1.15);

  resetBearPose(out, boost > 0.25 ? "bigSmile" : "neutral");

  out.rootOffset[0] = 0;
  out.rootOffset[1] = boost * 0.14;
  out.rootOffset[2] = 0;

  setBearBoneRot(out, "hips", -0.22 - boost * 0.12, 0, boost * 0.12);
  setBearBoneRot(out, "spine", -0.1 - boost * 0.08, 0, boost * 0.08);
  setBearBoneRot(out, "chest", -0.12 - boost * 0.08, 0, boost * 0.06);
  setBearBoneRot(out, "neck", 0.12, 0, -boost * 0.08);
  setBearBoneRot(out, "head", 0.12 - boost * 0.08, 0, -boost * 0.1);
  setBearBoneRot(out, "tail", 0.26, Math.sin(p * Math.PI * 4) * 0.28, 0);

  setBearBoneRot(out, "shoulderL", -0.16, -0.14, 0.38 + boost * 0.24);
  setBearBoneRot(out, "upperArmL", -0.28, -0.26, 0.88 + boost * 0.36);
  setBearBoneRot(out, "forearmL", -0.12, -0.12, 0.24 + boost * 0.16);
  setBearBoneRot(out, "handL", 0.14, 0, 0.14);

  setBearBoneRot(out, "shoulderR", -0.16, 0.14, -0.38 - boost * 0.24);
  setBearBoneRot(out, "upperArmR", -0.28, 0.26, -0.88 - boost * 0.36);
  setBearBoneRot(out, "forearmR", -0.12, 0.12, -0.24 - boost * 0.16);
  setBearBoneRot(out, "handR", 0.14, 0, -0.14);

  setBearBoneRot(out, "thighL", -0.58 * boost - 0.24, 0.1, 0.34);
  setBearBoneRot(out, "shinL", 0.72 * boost + 0.34, 0, 0);
  setBearBoneRot(out, "footL", 0.28, 0, 0);

  setBearBoneRot(out, "thighR", -0.28 * boost - 0.16, -0.1, -0.34);
  setBearBoneRot(out, "shinR", 0.42 * boost + 0.28, 0, 0);
  setBearBoneRot(out, "footR", 0.24, 0, 0);
};

export const TWIRL_DURATION = 1.45;
const TWIRL_BLEND_IN = 0.2;
const TWIRL_BLEND_OUT = 0.24;

export interface ZeroGravityTwirlState {
  readonly active: boolean;
  readonly phase: number;
  readonly weight: number;
  readonly spinAngle: number;
}

export interface ZeroGravityTwirlController {
  readonly step: (dt: number) => ZeroGravityTwirlState;
  readonly trigger: () => void;
}

export const createZeroGravityTwirl = (): ZeroGravityTwirlController => {
  let elapsed = -1;

  const currentState = (): ZeroGravityTwirlState => {
    if (elapsed < 0) {
      return { active: false, phase: 0, weight: 0, spinAngle: 0 };
    }
    const phase = clamp01(elapsed / TWIRL_DURATION);
    const inW = smooth01(elapsed / TWIRL_BLEND_IN);
    const outW = smooth01((TWIRL_DURATION - elapsed) / TWIRL_BLEND_OUT);
    const spinEase = smooth01(phase);
    return {
      active: true,
      phase,
      weight: Math.min(inW, outW),
      spinAngle: spinEase * Math.PI * 2,
    };
  };

  const trigger = (): void => {
    elapsed = 0;
  };

  const step = (dt: number): ZeroGravityTwirlState => {
    if (dt <= 0 || elapsed < 0) {
      return currentState();
    }
    elapsed += dt;
    if (elapsed >= TWIRL_DURATION) {
      elapsed = -1;
      return { active: false, phase: 0, weight: 0, spinAngle: 0 };
    }
    return currentState();
  };

  return { step, trigger };
};

export const sampleSpaceChasePose = (
  t: number,
  out: BearPose,
  expression: BearExpression = "bigSmile",
  blink = 0,
  reachBias = 1
): void => {
  resetBearPose(out, expression);
  out.blink = clamp01(blink);

  const strokeL = Math.sin(t * 5.2);
  const strokeR = Math.sin(t * 5.2 + Math.PI);
  const kickL = Math.sin(t * 6.4 + 0.4);
  const kickR = Math.sin(t * 6.4 + Math.PI + 0.4);
  const wiggle = Math.sin(t * 3.1);

  out.rootOffset[0] = 0;
  out.rootOffset[1] = Math.sin(t * 2.8) * 0.02;
  out.rootOffset[2] = 0;

  setBearBoneRot(out, "hips", -0.24, wiggle * 0.1, wiggle * 0.09);
  setBearBoneRot(out, "spine", -0.18, wiggle * 0.08, wiggle * 0.06);
  setBearBoneRot(out, "chest", -0.22, -wiggle * 0.06, -wiggle * 0.05);
  setBearBoneRot(out, "neck", -0.26, wiggle * 0.05, -wiggle * 0.06);
  setBearBoneRot(out, "head", -0.34, wiggle * 0.08, -wiggle * 0.08);
  setBearBoneRot(out, "tail", 0.34, Math.sin(t * 8.5) * 0.36, 0);

  setBearBoneRot(
    out,
    "shoulderL",
    -0.28 * reachBias,
    -0.12,
    0.42 + strokeL * 0.14
  );
  setBearBoneRot(
    out,
    "upperArmL",
    -0.78 * reachBias + strokeL * 0.28,
    -0.26 + strokeL * 0.18,
    0.72 + strokeL * 0.22
  );
  setBearBoneRot(
    out,
    "forearmL",
    -0.18 + Math.sin(t * 5.2 - 0.5) * 0.18,
    -0.16,
    0.18 + strokeL * 0.14
  );
  setBearBoneRot(out, "handL", 0.16 + strokeL * 0.24, 0, 0.1);

  setBearBoneRot(
    out,
    "shoulderR",
    -0.28 * reachBias,
    0.12,
    -0.42 - strokeR * 0.14
  );
  setBearBoneRot(
    out,
    "upperArmR",
    -0.78 * reachBias + strokeR * 0.28,
    0.26 - strokeR * 0.18,
    -0.72 - strokeR * 0.22
  );
  setBearBoneRot(
    out,
    "forearmR",
    -0.18 + Math.sin(t * 5.2 + Math.PI - 0.5) * 0.18,
    0.16,
    -0.18 - strokeR * 0.14
  );
  setBearBoneRot(out, "handR", 0.16 + strokeR * 0.24, 0, -0.1);

  setBearBoneRot(out, "thighL", 0.28 + kickL * 0.28, 0.06, 0.22);
  setBearBoneRot(out, "shinL", 0.52 + Math.sin(t * 6.4 - 0.5) * 0.28, 0, 0);
  setBearBoneRot(out, "footL", 0.36 + kickL * 0.2, 0, 0);

  setBearBoneRot(out, "thighR", 0.28 + kickR * 0.28, -0.06, -0.22);
  setBearBoneRot(
    out,
    "shinR",
    0.52 + Math.sin(t * 6.4 + Math.PI - 0.5) * 0.28,
    0,
    0
  );
  setBearBoneRot(out, "footR", 0.36 + kickR * 0.2, 0, 0);
};
