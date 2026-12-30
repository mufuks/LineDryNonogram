export interface SolveZoomState {
  scale: number;
  panX: number;
  panY: number;
}

export interface PinchZoomAnchor {
  startScale: number;
  startPanX: number;
  startPanY: number;
  startMidX: number;
  startMidY: number;
  startDist: number;
}

export const SOLVE_ZOOM_MIN = 1;
export const SOLVE_ZOOM_TOGGLE = 1.55;
export const SOLVE_ZOOM_MAX = 1.85;
export const SOLVE_ZOOM_SNAP_THRESHOLD = 1.04;

export function isZoomableBoard(rows: number, cols: number): boolean {
  return rows >= 15 || cols >= 15;
}

export function createInitialZoomState(): SolveZoomState {
  return { scale: SOLVE_ZOOM_MIN, panX: 0, panY: 0 };
}

export function clampZoomState(
  state: SolveZoomState,
  boardW: number,
  boardH: number,
): SolveZoomState {
  const safeW = Math.max(1, boardW);
  const safeH = Math.max(1, boardH);
  const scale = Math.max(SOLVE_ZOOM_MIN, Math.min(SOLVE_ZOOM_MAX, state.scale));
  if (scale <= SOLVE_ZOOM_MIN + 1e-6) {
    return { scale: SOLVE_ZOOM_MIN, panX: 0, panY: 0 };
  }
  const maxPanX = Math.max(0, safeW * scale - safeW);
  const maxPanY = Math.max(0, safeH * scale - safeH);
  return {
    scale,
    panX: Math.max(0, Math.min(maxPanX, state.panX)),
    panY: Math.max(0, Math.min(maxPanY, state.panY)),
  };
}

export function zoomAroundPoint(
  state: SolveZoomState,
  targetScale: number,
  focalX: number,
  focalY: number,
  boardW: number,
  boardH: number,
): SolveZoomState {
  const clampedScale = Math.max(SOLVE_ZOOM_MIN, Math.min(SOLVE_ZOOM_MAX, targetScale));
  if (clampedScale <= SOLVE_ZOOM_MIN + 1e-6) {
    return createInitialZoomState();
  }
  const boardPtX = (focalX + state.panX) / Math.max(SOLVE_ZOOM_MIN, state.scale);
  const boardPtY = (focalY + state.panY) / Math.max(SOLVE_ZOOM_MIN, state.scale);
  return clampZoomState(
    {
      scale: clampedScale,
      panX: boardPtX * clampedScale - focalX,
      panY: boardPtY * clampedScale - focalY,
    },
    boardW,
    boardH,
  );
}

export function applyPinchZoom(
  anchor: PinchZoomAnchor,
  curMidX: number,
  curMidY: number,
  curDist: number,
  boardW: number,
  boardH: number,
): SolveZoomState {
  const ratio = anchor.startDist > 1 ? curDist / anchor.startDist : 1;
  const nextScale = Math.max(
    SOLVE_ZOOM_MIN,
    Math.min(SOLVE_ZOOM_MAX, anchor.startScale * ratio),
  );
  if (nextScale <= SOLVE_ZOOM_MIN + 1e-6) {
    return createInitialZoomState();
  }
  const boardPtX = (anchor.startMidX + anchor.startPanX) / Math.max(SOLVE_ZOOM_MIN, anchor.startScale);
  const boardPtY = (anchor.startMidY + anchor.startPanY) / Math.max(SOLVE_ZOOM_MIN, anchor.startScale);
  return clampZoomState(
    {
      scale: nextScale,
      panX: boardPtX * nextScale - curMidX,
      panY: boardPtY * nextScale - curMidY,
    },
    boardW,
    boardH,
  );
}

export function applyPanDelta(
  state: SolveZoomState,
  dx: number,
  dy: number,
  boardW: number,
  boardH: number,
): SolveZoomState {
  if (state.scale <= SOLVE_ZOOM_MIN + 1e-6) {
    return createInitialZoomState();
  }
  return clampZoomState(
    {
      scale: state.scale,
      panX: state.panX - dx,
      panY: state.panY - dy,
    },
    boardW,
    boardH,
  );
}

export function toggleZoomPreset(
  state: SolveZoomState,
  boardW: number,
  boardH: number,
  focalX: number = boardW * 0.5,
  focalY: number = boardH * 0.5,
): SolveZoomState {
  if (state.scale > SOLVE_ZOOM_SNAP_THRESHOLD) {
    return createInitialZoomState();
  }
  return zoomAroundPoint(state, SOLVE_ZOOM_TOGGLE, focalX, focalY, boardW, boardH);
}

export function settleZoomScale(
  state: SolveZoomState,
  boardW: number,
  boardH: number,
): SolveZoomState {
  if (state.scale < SOLVE_ZOOM_SNAP_THRESHOLD) {
    return createInitialZoomState();
  }
  return clampZoomState(state, boardW, boardH);
}

export function panCellIntoView(
  state: SolveZoomState,
  r: number,
  c: number,
  rows: number,
  cols: number,
  boardW: number,
  boardH: number,
): SolveZoomState {
  if (state.scale <= SOLVE_ZOOM_MIN + 1e-6 || rows <= 0 || cols <= 0) {
    return state;
  }
  const scaledW = boardW * state.scale;
  const scaledH = boardH * state.scale;
  const cellCenterX = ((c + 0.5) / cols) * scaledW;
  const cellCenterY = ((r + 0.5) / rows) * scaledH;
  return clampZoomState(
    {
      scale: state.scale,
      panX: cellCenterX - boardW * 0.5,
      panY: cellCenterY - boardH * 0.5,
    },
    boardW,
    boardH,
  );
}

export function formatZoomLabel(scale: number): string {
  if (scale <= 1.02) return '1×';
  return `${scale.toFixed(1)}×`;
}
