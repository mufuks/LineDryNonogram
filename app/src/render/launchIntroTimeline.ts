import { SLOT_SPACING } from './rooftopCarouselPhysics';

export const LAUNCH_INTRO_DURATION_MS = 5350;

const STUDIO_FADE_IN_END_MS = 320;
const STUDIO_CONTENT_OUT_START_MS = 900;
const STUDIO_CONTENT_OUT_END_MS = 1250;
const STUDIO_BACKDROP_OUT_START_MS = 950;
const STUDIO_BACKDROP_OUT_END_MS = 1350;

const HOLD_ZOOM_END_MS = 1750;
const PULLBACK_END_MS = 3250;
const CROUCH_START_MS = 3150;
const FLIGHT_START_MS = 3350;
const FLIGHT_END_MS = 4300;
const SETTLE_END_MS = 4520;
const OVERLAY_FADE_START_MS = 4800;

const START_CAMERA_ZOOM = 4.2;
const KILIM_ASPECT_H_OVER_W = 552 / 480;
const ANTENNA_ASPECT_W_OVER_H = 241 / 560;
const ANTENNA_MAST_X_RATIO = 0.446;
const ANTENNA_WIRE_Y_RATIO = 0.235;
const START_POLE_SLOT = -0.82;

export type IntroRobinState = 'perched_kilim' | 'crouching' | 'flying' | 'landed';

export interface IntroStageRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface LaunchIntroAnchors {
  readonly stageX: number;
  readonly stageY: number;
  readonly stageW: number;
  readonly stageH: number;
  readonly parapetTopY: number;
  readonly lineBaseY: number;
  readonly antennaPoleX: number;
  readonly antennaDrawX: number;
  readonly antennaDrawY: number;
  readonly antennaMastW: number;
  readonly antennaMastH: number;
  readonly antennaPerchX: number;
  readonly antennaPerchY: number;
  readonly kilimCenterX: number;
  readonly kilimCenterY: number;
  readonly kilimTopY: number;
  readonly kilimW: number;
  readonly kilimH: number;
  readonly leftPinX: number;
  readonly rightPinX: number;
  readonly kilimPerchX: number;
  readonly kilimPerchY: number;
}

export interface LaunchIntroFrameState {
  readonly studioBackdropAlpha: number;
  readonly studioContentAlpha: number;
  readonly studioContentScale: number;
  readonly cameraZoom: number;
  readonly cameraCenterX: number;
  readonly cameraCenterY: number;
  readonly robinState: IntroRobinState;
  readonly robinX: number;
  readonly robinY: number;
  readonly robinTilt: number;
  readonly wingFlap: number;
  readonly overlayAlpha: number;
  readonly done: boolean;
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Computes rooftop & kilim anchors locked to the exact live `#rooftop-canvas` stage rect
 * so the panorama, stone parapet, wire, morning TV antenna, and perched robin dissolve
 * into HomeScreen with zero scale or position jump.
 */
export function computeLaunchIntroAnchors(
  width: number,
  height: number,
  stageRect?: IntroStageRect,
): LaunchIntroAnchors {
  const w = Math.max(320, width);
  const h = Math.max(480, height);

  // Default fallback mirrors HomeScreen's topbar (56px) + bottom folio card (~168px)
  const stageX = stageRect && stageRect.width > 0 ? stageRect.x : 0;
  const stageY = stageRect && stageRect.height > 0 ? stageRect.y : 56;
  const stageW = stageRect && stageRect.width > 0 ? stageRect.width : w;
  const stageH = stageRect && stageRect.height > 0 ? stageRect.height : Math.max(300, h - 224);

  // Identical constants & math as RooftopScene.draw() and RooftopScene.drawRooftopPole()
  const parapetTopY = stageY + Math.round(stageH * 0.888);
  const lineBaseY = stageY + Math.round(stageH * 0.27);
  const antennaPoleX = stageX + stageW * 0.5 + START_POLE_SLOT * SLOT_SPACING;

  const localLineY = Math.round(stageH * 0.27);
  const localParapetY = Math.round(stageH * 0.888);
  const idealH = Math.round((localParapetY - localLineY) / (1 - ANTENNA_WIRE_Y_RATIO));
  const maxHeadroomH = Math.round((localLineY - 14) / ANTENNA_WIRE_Y_RATIO);
  const antennaMastH = Math.max(160, Math.min(idealH, maxHeadroomH));
  const antennaMastW = Math.round(antennaMastH * ANTENNA_ASPECT_W_OVER_H);
  const antennaDrawX = Math.round(antennaPoleX - antennaMastW * ANTENNA_MAST_X_RATIO);
  const antennaDrawY = Math.round(lineBaseY - antennaMastH * ANTENNA_WIRE_Y_RATIO);

  const antennaPerchX = antennaDrawX + antennaMastW * (150 / 241);
  const antennaPerchY = antennaDrawY + antennaMastH * (40 / 560);

  const kilimW = Math.min(166, Math.round(stageW * 0.43));
  const kilimH = Math.round(kilimW * KILIM_ASPECT_H_OVER_W);
  const kilimCenterX = stageX + Math.round(stageW * 0.56);
  const wireSagAtKilim = 11;
  const kilimTopY = lineBaseY + wireSagAtKilim + 4;
  const kilimCenterY = kilimTopY + kilimH * 0.44;

  const pinOffset = kilimW * 0.31;
  const leftPinX = kilimCenterX - pinOffset;
  const rightPinX = kilimCenterX + pinOffset;
  const kilimPerchX = leftPinX;
  const kilimPerchY = kilimTopY - 14;

  return {
    stageX,
    stageY,
    stageW,
    stageH,
    parapetTopY,
    lineBaseY,
    antennaPoleX,
    antennaDrawX,
    antennaDrawY,
    antennaMastW,
    antennaMastH,
    antennaPerchX,
    antennaPerchY,
    kilimCenterX,
    kilimCenterY,
    kilimTopY,
    kilimW,
    kilimH,
    leftPinX,
    rightPinX,
    kilimPerchX,
    kilimPerchY,
  };
}

/** Pure deterministic kinematics evaluator for the unhurried ~5.35s CervoCraft bumper + Ghibli launch intro. */
export function evaluateLaunchIntroFrame(
  elapsedMs: number,
  width: number,
  height: number,
  anchors: LaunchIntroAnchors,
): LaunchIntroFrameState {
  const t = Math.max(0, elapsedMs);
  const done = t >= LAUNCH_INTRO_DURATION_MS;

  // 0. Zero-flash CervoCraft studio bumper: backdrop stays opaque at t=0 so kilim never peeks before fade-in
  const contentFadeIn = easeInOutCubic(clamp01(t / STUDIO_FADE_IN_END_MS));
  const contentFadeOut = easeInOutCubic(
    clamp01(
      (t - STUDIO_CONTENT_OUT_START_MS) /
        (STUDIO_CONTENT_OUT_END_MS - STUDIO_CONTENT_OUT_START_MS),
    ),
  );
  const backdropFadeOut = easeInOutCubic(
    clamp01(
      (t - STUDIO_BACKDROP_OUT_START_MS) /
        (STUDIO_BACKDROP_OUT_END_MS - STUDIO_BACKDROP_OUT_START_MS),
    ),
  );
  const studioContentAlpha = t < STUDIO_CONTENT_OUT_START_MS ? contentFadeIn : 1 - contentFadeOut;
  const studioBackdropAlpha = 1 - backdropFadeOut;
  const studioContentScale = lerp(0.97, 1, contentFadeIn);

  // 1. Unhurried camera pull-back (woven medallion close-up -> exact 1:1 HomeScreen scale)
  const pullT = easeInOutCubic(
    clamp01((t - HOLD_ZOOM_END_MS) / (PULLBACK_END_MS - HOLD_ZOOM_END_MS)),
  );
  const cameraZoom = lerp(START_CAMERA_ZOOM, 1, pullT);
  const cameraCenterX = lerp(anchors.kilimCenterX, width * 0.5, pullT);
  const cameraCenterY = lerp(anchors.kilimCenterY, height * 0.5, pullT);

  // 2. Robin state machine: perched on kilim -> anticipation crouch -> graceful Bezier arc -> settle on antenna
  let robinState: IntroRobinState = 'perched_kilim';
  let robinX = anchors.kilimPerchX;
  let robinY = anchors.kilimPerchY;
  let robinTilt = 0;
  let wingFlap = 0;

  if (t >= CROUCH_START_MS && t < FLIGHT_START_MS) {
    robinState = 'crouching';
    const c = clamp01((t - CROUCH_START_MS) / (FLIGHT_START_MS - CROUCH_START_MS));
    robinY = anchors.kilimPerchY + Math.sin(c * Math.PI) * 3.2;
    robinTilt = -Math.sin(c * Math.PI) * 0.14;
  } else if (t >= FLIGHT_START_MS && t < FLIGHT_END_MS) {
    robinState = 'flying';
    const uRaw = clamp01((t - FLIGHT_START_MS) / (FLIGHT_END_MS - FLIGHT_START_MS));
    const u = easeInOutCubic(uRaw);
    const inv = 1 - u;
    const ctrlX = (anchors.kilimPerchX + anchors.antennaPerchX) * 0.5 - 10;
    const ctrlY = Math.min(anchors.kilimPerchY, anchors.antennaPerchY) - 62;

    robinX = inv * inv * anchors.kilimPerchX + 2 * inv * u * ctrlX + u * u * anchors.antennaPerchX;
    robinY = inv * inv * anchors.kilimPerchY + 2 * inv * u * ctrlY + u * u * anchors.antennaPerchY;

    const dx = 2 * inv * (ctrlX - anchors.kilimPerchX) + 2 * u * (anchors.antennaPerchX - ctrlX);
    const dy = 2 * inv * (ctrlY - anchors.kilimPerchY) + 2 * u * (anchors.antennaPerchY - ctrlY);
    robinTilt = Math.max(-0.32, Math.min(0.32, Math.atan2(dy, Math.abs(dx) + 1) * 0.52));
    // Leisurely, clearly readable Ghibli wingbeats (~8.5 beats over ~0.95s)
    wingFlap = Math.sin(uRaw * Math.PI * 14);
  } else if (t >= FLIGHT_END_MS) {
    robinState = 'landed';
    robinX = anchors.antennaPerchX;
    const s = clamp01((t - FLIGHT_END_MS) / (SETTLE_END_MS - FLIGHT_END_MS));
    const settleBounce = s < 1 ? Math.sin(s * Math.PI) * (1 - s * 0.35) : 0;
    robinY = anchors.antennaPerchY + settleBounce * 2.2;
    robinTilt = settleBounce * 0.08;
  }

  // 3. Silky crossfade dissolve into the pixel-matched live HomeScreen underneath
  const fadeOut = clamp01(
    (t - OVERLAY_FADE_START_MS) / (LAUNCH_INTRO_DURATION_MS - OVERLAY_FADE_START_MS),
  );
  const overlayAlpha = done ? 0 : 1 - easeInOutCubic(fadeOut);

  return {
    studioBackdropAlpha,
    studioContentAlpha,
    studioContentScale,
    cameraZoom,
    cameraCenterX,
    cameraCenterY,
    robinState,
    robinX,
    robinY,
    robinTilt,
    wingFlap,
    overlayAlpha,
    done,
  };
}
