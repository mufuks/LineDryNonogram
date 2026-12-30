import { CERVOCRAFT_BRAND, cervoCraftMonogramImg } from '../brand/cervoCraft';
import {
  computeLaunchIntroAnchors,
  evaluateLaunchIntroFrame,
  LAUNCH_INTRO_DURATION_MS,
  type IntroStageRect,
  type LaunchIntroAnchors,
} from '../render/launchIntroTimeline';
import { POLE_CATALOG } from '../render/rooftopAssets';
import { escapeHtml } from './html';

export interface LaunchIntroOptions {
  reducedMotion?: boolean;
  onSkipGesture?: () => void;
  onFinish?: () => void;
}

export interface LaunchIntroHandle {
  skip(): void;
  destroy(): void;
}

interface IntroSprites {
  panorama: HTMLImageElement | null;
  antenna: HTMLImageElement | null;
  ironFlange: HTMLImageElement | null;
  clothespin: HTMLImageElement | null;
  robin: HTMLImageElement | null;
  kilim: HTMLImageElement | null;
}

function loadImage(src: string, onSettle: (img: HTMLImageElement | null) => void): void {
  if (typeof Image === 'undefined') {
    onSettle(null);
    return;
  }
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => onSettle(img);
  img.onerror = () => onSettle(null);
  img.src = src;
}

/** Draws a hand-inked Ghibli mid-flight robin matching the terracotta breast & sepia wings of robin-homecoming.png. */
function drawFlyingRobin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tilt: number,
  wingFlap: number,
  scale: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  // Far wing (behind body, dark warm sepia)
  const farLift = -wingFlap * 11 - 3;
  ctx.fillStyle = '#4e3a2d';
  ctx.strokeStyle = '#33241a';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(2, -3);
  ctx.quadraticCurveTo(10, farLift - 5, 19, farLift);
  ctx.quadraticCurveTo(12, farLift + 5, 1, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tail feathers pointing back-right
  ctx.fillStyle = '#5c4637';
  ctx.beginPath();
  ctx.moveTo(8, -1);
  ctx.lineTo(20, 2);
  ctx.lineTo(18, 6);
  ctx.lineTo(6, 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rounded robin body facing LEFT
  ctx.fillStyle = '#6c5342';
  ctx.beginPath();
  ctx.ellipse(0, 0, 11.5, 7.2, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Warm terracotta-orange robin breast & cheek
  ctx.fillStyle = '#cf5c3a';
  ctx.beginPath();
  ctx.ellipse(-4.5, 1.5, 6.8, 5.4, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Soft cream underbelly gleam
  ctx.fillStyle = '#f2e6d2';
  ctx.beginPath();
  ctx.ellipse(2.5, 3.6, 5.4, 2.5, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Tiny warm ochre beak & bright eye
  ctx.fillStyle = '#d9a44b';
  ctx.beginPath();
  ctx.moveTo(-11, -1.5);
  ctx.lineTo(-15.5, 0);
  ctx.lineTo(-11, 1.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#241a14';
  ctx.beginPath();
  ctx.arc(-7.6, -2.1, 1.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff9ee';
  ctx.beginPath();
  ctx.arc(-8.0, -2.5, 0.45, 0, Math.PI * 2);
  ctx.fill();

  // Near wing (foreground sweeping arc with warm brown highlights)
  const nearLift = wingFlap * 13 - 2;
  ctx.fillStyle = '#664e3d';
  ctx.beginPath();
  ctx.moveTo(-1, -1);
  ctx.quadraticCurveTo(6, nearLift - 6, 16, nearLift);
  ctx.quadraticCurveTo(8, nearLift + 5.5, -2, 2.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

/**
 * Mounts the pure-visual one-shot Studio Ghibli launch cinema overlay locked 1:1
 * to the live `#rooftop-canvas` geometry:
 * Woven kilim close-up -> unhurried camera pull-back -> robin springs from the kilim
 * and lands on the morning TV antenna -> zero-jump dissolve into live HomeScreen.
 */
export function mountLaunchIntro(
  host: HTMLElement,
  options: LaunchIntroOptions = {},
): LaunchIntroHandle {
  const prefersReduced =
    options.reducedMotion ??
    (typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  if (prefersReduced) {
    options.onFinish?.();
    return { skip: () => {}, destroy: () => {} };
  }

  const overlay = document.createElement('div');
  overlay.className = 'launch-intro-overlay';
  overlay.setAttribute('role', 'presentation');

  const canvas = document.createElement('canvas');
  canvas.className = 'launch-intro-canvas';
  overlay.appendChild(canvas);

  const studioCard = document.createElement('div');
  studioCard.className = 'launch-intro-studio';
  studioCard.style.opacity = '1';

  const studioInner = document.createElement('div');
  studioInner.className = 'launch-intro-studio-inner';
  studioInner.style.opacity = '0';
  studioInner.style.transform = 'scale(0.97)';
  studioInner.innerHTML = `
    ${cervoCraftMonogramImg({ variant: 'ink-gold', size: 88, className: 'launch-intro-studio-logo', eager: true })}
    <span class="launch-intro-studio-name">${escapeHtml(CERVOCRAFT_BRAND.name)}</span>
    <span class="launch-intro-studio-tagline">${escapeHtml(CERVOCRAFT_BRAND.tagline)}</span>
    <span class="launch-intro-studio-rule" aria-hidden="true"></span>
  `;
  studioCard.appendChild(studioInner);
  overlay.appendChild(studioCard);

  host.appendChild(overlay);

  const sprites: IntroSprites = {
    panorama: null,
    antenna: null,
    ironFlange: null,
    clothespin: null,
    robin: null,
    kilim: null,
  };

  let destroyed = false;
  let started = false;
  let startMs = 0;
  let skipStartMs: number | null = null;
  let rafId: number | null = null;
  let startGuardTimer: ReturnType<typeof setTimeout> | null = null;
  let finishFailsafeTimer: ReturnType<typeof setTimeout> | null = null;
  let skipFailsafeTimer: ReturnType<typeof setTimeout> | null = null;
  let width = 393;
  let height = 851;
  let anchors: LaunchIntroAnchors = computeLaunchIntroAnchors(width, height);

  const readLiveStageRect = (overlayRect: DOMRect): IntroStageRect | undefined => {
    const liveStage = host.querySelector<HTMLElement>('#rooftop-canvas');
    if (!liveStage) return undefined;
    const sr = liveStage.getBoundingClientRect();
    if (sr.width <= 0 || sr.height <= 0) return undefined;
    return {
      x: sr.left - overlayRect.left,
      y: sr.top - overlayRect.top,
      width: sr.width,
      height: sr.height,
    };
  };

  const measure = () => {
    const rect = overlay.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      width = rect.width;
      height = rect.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      anchors = computeLaunchIntroAnchors(width, height, readLiveStageRect(rect));
    }
  };

  const cleanup = (notifyFinish: boolean) => {
    if (destroyed) return;
    destroyed = true;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (startGuardTimer !== null) {
      clearTimeout(startGuardTimer);
      startGuardTimer = null;
    }
    if (finishFailsafeTimer !== null) {
      clearTimeout(finishFailsafeTimer);
      finishFailsafeTimer = null;
    }
    if (skipFailsafeTimer !== null) {
      clearTimeout(skipFailsafeTimer);
      skipFailsafeTimer = null;
    }
    window.removeEventListener('resize', measure);
    window.removeEventListener('keydown', onSkipKey);
    overlay.remove();
    if (notifyFinish) {
      options.onFinish?.();
    }
  };

  const triggerSkip = () => {
    if (destroyed || skipStartMs !== null) return;
    options.onSkipGesture?.();
    skipStartMs = performance.now();
    if (!started) {
      cleanup(true);
      return;
    }
    // Hard failsafe in case rAF is suspended in a backgrounded Android WebView
    skipFailsafeTimer = setTimeout(() => cleanup(true), 260);
  };

  const onSkipKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
      triggerSkip();
    }
  };

  overlay.addEventListener('pointerdown', triggerSkip, { passive: true });
  window.addEventListener('resize', measure);
  window.addEventListener('keydown', onSkipKey);
  measure();

  const drawFrame = (nowMs: number) => {
    if (destroyed) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      cleanup(true);
      return;
    }

    const elapsedMs = nowMs - startMs;
    const frame = evaluateLaunchIntroFrame(elapsedMs, width, height, anchors);

    let effectiveAlpha = frame.overlayAlpha;
    if (skipStartMs !== null) {
      const skipU = Math.min(1, (nowMs - skipStartMs) / 180);
      effectiveAlpha *= 1 - skipU;
      if (skipU >= 1) {
        cleanup(true);
        return;
      }
    }

    if (frame.done || effectiveAlpha <= 0.005) {
      cleanup(true);
      return;
    }

    overlay.style.opacity = effectiveAlpha.toFixed(3);

    if (frame.studioBackdropAlpha <= 0.005) {
      studioCard.style.display = 'none';
    } else {
      studioCard.style.display = '';
      studioCard.style.opacity = frame.studioBackdropAlpha.toFixed(3);
      studioInner.style.opacity = frame.studioContentAlpha.toFixed(3);
      studioInner.style.transform = `scale(${frame.studioContentScale.toFixed(4)})`;
    }

    // Skip painting the occluded rooftop canvas while the cream studio backdrop is 100% opaque
    if (frame.studioBackdropAlpha < 0.995) {
      const dpr = canvas.width / Math.max(1, width);
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      // Smoothly unveil real HomeScreen topbar & bottom folio card as camera finishes pulling back (2.35s -> 3.25s)
      // so there are ZERO stretched edge pixels and ZERO UI pop at the end!
      const chromeRaw = Math.max(0, Math.min(1, (elapsedMs - 2350) / 900));
    const chromeReveal =
      chromeRaw < 0.5
        ? 4 * chromeRaw * chromeRaw * chromeRaw
        : 1 - Math.pow(-2 * chromeRaw + 2, 3) / 2;

    const { stageX, stageY, stageW, stageH } = anchors;
    const clipX = stageX * chromeReveal;
    const clipY = stageY * chromeReveal;
    const clipW = width + (stageW - width) * chromeReveal;
    const clipH = height + (stageH - height) * chromeReveal;

    // Warm parchment fill covers chrome bands only while zoomed in, fading cleanly out as camera settles
    if (chromeReveal < 0.995) {
      ctx.fillStyle = `rgba(239, 233, 221, ${(1 - chromeReveal).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(clipX, clipY, clipW, clipH);
    ctx.clip();

    // Apply cinematic camera zoom & focus pull-back (resolves to exact 1:1 HomeScreen coordinates!)
    ctx.save();
    ctx.translate(width * 0.5, height * 0.5);
    ctx.scale(frame.cameraZoom, frame.cameraZoom);
    ctx.translate(-frame.cameraCenterX, -frame.cameraCenterY);

    // 1. Sunlit Anatolian rooftop panorama drawn cleanly at exact live #rooftop-canvas dimensions (0px jump!)
    if (sprites.panorama && sprites.panorama.naturalWidth > 0) {
      const drawH = stageH;
      const drawW = Math.max(
        stageW,
        Math.round(drawH * (sprites.panorama.naturalWidth / sprites.panorama.naturalHeight)),
      );
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(sprites.panorama, stageX, stageY, drawW, drawH);
    }

    // 2. Left morning TV antenna (identical size & pixel position as HomeScreen Pole #0!)
    if (sprites.antenna && sprites.antenna.naturalWidth > 0) {
      const { antennaPoleX, antennaDrawX, antennaDrawY, antennaMastW, antennaMastH, parapetTopY } =
        anchors;
      const flange = sprites.ironFlange;
      const hasFlange = Boolean(flange && flange.naturalWidth > 0);
      const scale = antennaMastH / sprites.antenna.naturalHeight;
      const flangeSrcY = hasFlange ? Math.round(flange!.naturalHeight * 0.946) : 0;
      const flangeSrcH = hasFlange ? flange!.naturalHeight - flangeSrcY : 0;
      const flangeDrawH = hasFlange ? Math.round(flangeSrcH * scale) : 0;
      const flangeTopY = hasFlange ? parapetTopY - flangeDrawH : parapetTopY;

      ctx.fillStyle = 'rgba(58, 45, 40, 0.28)';
      ctx.beginPath();
      ctx.ellipse(antennaPoleX, parapetTopY - 1, 14, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.rect(antennaDrawX - 4, 0, antennaMastW + 8, hasFlange ? flangeTopY + 3 : parapetTopY);
      ctx.clip();
      ctx.drawImage(sprites.antenna, antennaDrawX, antennaDrawY, antennaMastW, antennaMastH);
      ctx.restore();

      if (hasFlange && flange) {
        const flangeDrawW = Math.round(flange.naturalWidth * scale);
        const flangeDrawX = Math.round(
          antennaPoleX - flangeDrawW * POLE_CATALOG['pole-iron'].mastXRatio,
        );
        ctx.drawImage(
          flange,
          0,
          flangeSrcY,
          flange.naturalWidth,
          flangeSrcH,
          flangeDrawX,
          flangeTopY,
          flangeDrawW,
          flangeDrawH,
        );
      }
    }

    // 3. Clothesline wire curving from antenna across the kilim off the right edge
    const wireStartX = anchors.antennaPoleX;
    const wireEndX = stageX + stageW + 48;
    const wireCtrlX = anchors.kilimCenterX;
    const wireCtrlY = anchors.lineBaseY + 22;
    ctx.strokeStyle = 'rgba(58, 45, 40, 0.20)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(wireStartX, anchors.lineBaseY + 1.5);
    ctx.quadraticCurveTo(wireCtrlX, wireCtrlY + 1.5, wireEndX, anchors.lineBaseY + 3.5);
    ctx.stroke();

    ctx.strokeStyle = '#4c4640';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(wireStartX, anchors.lineBaseY);
    ctx.quadraticCurveTo(wireCtrlX, wireCtrlY, wireEndX, anchors.lineBaseY + 2);
    ctx.stroke();

    // 4. Hanging Anatolian kilim + wooden clothespins
    const kilimX = anchors.kilimCenterX - anchors.kilimW * 0.5;
    if (sprites.kilim && sprites.kilim.naturalWidth > 0) {
      ctx.drawImage(sprites.kilim, kilimX, anchors.kilimTopY, anchors.kilimW, anchors.kilimH);
    } else {
      ctx.fillStyle = '#9e3828';
      ctx.fillRect(kilimX, anchors.kilimTopY, anchors.kilimW, anchors.kilimH * 0.9);
    }

    if (sprites.clothespin && sprites.clothespin.naturalWidth > 0) {
      const pinH = 34;
      const pinW = Math.round(
        pinH * (sprites.clothespin.naturalWidth / sprites.clothespin.naturalHeight),
      );
      const pinY = anchors.kilimTopY - 17;
      ctx.drawImage(sprites.clothespin, anchors.leftPinX - pinW * 0.5, pinY, pinW, pinH);
      ctx.drawImage(sprites.clothespin, anchors.rightPinX - pinW * 0.5, pinY, pinW, pinH);
    }

    // 5. The Ghibli Robin — perched on kilim -> soaring in arc -> landed on TV antenna (exact 1:1 HomeScreen match!)
    const robinSprite = sprites.robin;
    const robinW =
      robinSprite && robinSprite.naturalWidth > 0
        ? anchors.antennaMastW * (robinSprite.naturalWidth / 241)
        : 26;
    const robinH =
      robinSprite && robinSprite.naturalWidth > 0
        ? anchors.antennaMastH * (robinSprite.naturalHeight / 560)
        : 23;

    if (frame.robinState === 'flying') {
      const flyScale = Math.max(0.72, robinW / 32);
      drawFlyingRobin(ctx, frame.robinX, frame.robinY - 6, frame.robinTilt, frame.wingFlap, flyScale);
    } else if (robinSprite && robinSprite.naturalWidth > 0) {
      ctx.save();
      ctx.translate(frame.robinX, frame.robinY);
      ctx.rotate(frame.robinTilt);
      ctx.drawImage(robinSprite, -robinW * (19 / 46), -robinH * (40 / 41), robinW, robinH);
      ctx.restore();
    }

      ctx.restore(); // end camera transform
      ctx.restore(); // end smooth stage clip
      ctx.restore();
    }

    if (elapsedMs < LAUNCH_INTRO_DURATION_MS) {
      rafId = requestAnimationFrame(drawFrame);
    } else {
      cleanup(true);
    }
  };

  const beginAnimation = () => {
    if (destroyed || started) return;
    started = true;
    if (startGuardTimer !== null) {
      clearTimeout(startGuardTimer);
      startGuardTimer = null;
    }
    // Re-measure right before first frame so live HomeScreen #rooftop-canvas layout is locked in
    measure();
    startMs = performance.now();
    // Hard wall-clock failsafe: guarantees the intro can never stay stuck even if rAF is throttled/suspended
    finishFailsafeTimer = setTimeout(() => cleanup(true), LAUNCH_INTRO_DURATION_MS + 500);
    rafId = requestAnimationFrame(drawFrame);
  };

  let criticalLoaded = 0;
  const onCriticalSettled = () => {
    criticalLoaded += 1;
    if (criticalLoaded >= 2) {
      beginAnimation();
    }
  };

  // Never stall startup longer than 300ms waiting on images
  startGuardTimer = setTimeout(beginAnimation, 300);

  loadImage('./art/props/intro-kilim.webp', (img) => {
    sprites.kilim = img;
    onCriticalSettled();
  });
  loadImage('./art/backgrounds/rooftop-panorama.webp', (img) => {
    sprites.panorama = img;
    onCriticalSettled();
  });
  loadImage('./art/poles/antenna-plain.png', (img) => {
    sprites.antenna = img;
  });
  loadImage('./art/poles/pole-iron-post.png', (img) => {
    sprites.ironFlange = img;
  });
  loadImage('./art/props/clothespin.png', (img) => {
    sprites.clothespin = img;
  });
  loadImage('./art/props/robin-homecoming.png', (img) => {
    sprites.robin = img;
  });

  return {
    skip: triggerSkip,
    destroy: () => cleanup(false),
  };
}
