import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CellState, DragAction } from '../engine/nonogram';
import { BoardPointerController } from '../ui/boardPointerController';
import {
  applyPanDelta,
  applyPinchZoom,
  clampZoomState,
  createInitialZoomState,
  formatZoomLabel,
  isZoomableBoard,
  panCellIntoView,
  settleZoomScale,
  SOLVE_ZOOM_MAX,
  SOLVE_ZOOM_MIN,
  SOLVE_ZOOM_TOGGLE,
  toggleZoomPreset,
} from '../ui/solveZoomController';

describe('solveZoomController pure zoom/pan math', () => {
  it('enables zoom only for large boards (15x15, 10x15, 15x10) and leaves 10x10 untouched', () => {
    expect(isZoomableBoard(10, 10)).toBe(false);
    expect(isZoomableBoard(15, 15)).toBe(true);
    expect(isZoomableBoard(10, 15)).toBe(true);
    expect(isZoomableBoard(15, 10)).toBe(true);
  });

  it('clamps scale and pan offsets strictly within zoomed board bounds', () => {
    expect(clampZoomState({ scale: 0.5, panX: 50, panY: 50 }, 300, 300)).toEqual({
      scale: SOLVE_ZOOM_MIN,
      panX: 0,
      panY: 0,
    });

    const clampedMax = clampZoomState({ scale: 4.0, panX: 9999, panY: -25 }, 300, 300);
    expect(clampedMax.scale).toBe(SOLVE_ZOOM_MAX);
    expect(clampedMax.panX).toBeCloseTo(300 * SOLVE_ZOOM_MAX - 300, 5);
    expect(clampedMax.panY).toBe(0);
  });

  it('toggles cleanly between 1x and 1.55x centered around the requested focal point', () => {
    const start = createInitialZoomState();
    const zoomed = toggleZoomPreset(start, 300, 300);
    expect(zoomed.scale).toBe(SOLVE_ZOOM_TOGGLE);
    // Centered focal zoom on 300x300 at 1.55x leaves equal margin on both sides
    const expectedCenterPan = (300 * SOLVE_ZOOM_TOGGLE - 300) / 2;
    expect(zoomed.panX).toBeCloseTo(expectedCenterPan, 4);
    expect(zoomed.panY).toBeCloseTo(expectedCenterPan, 4);

    // Toggling again returns cleanly to 1x
    expect(toggleZoomPreset(zoomed, 300, 300)).toEqual({
      scale: 1,
      panX: 0,
      panY: 0,
    });
  });

  it('preserves the focal board coordinate under the midpoint during pinch-to-zoom + 2-finger pan', () => {
    const anchor = {
      startScale: 1,
      startPanX: 0,
      startPanY: 0,
      startMidX: 200,
      startMidY: 150,
      startDist: 100,
    };
    // Spread fingers 1.5x apart while keeping midpoint stationary at (200, 150)
    const next = applyPinchZoom(anchor, 200, 150, 150, 300, 300);
    expect(next.scale).toBeCloseTo(1.5, 4);
    // Board point (200, 150) should still project to viewport (200, 150): 200*1.5 - panX = 200 -> panX = 100
    expect(next.panX).toBeCloseTo(100, 4);
    expect(next.panY).toBeCloseTo(75, 4);
  });

  it('pans naturally with drag deltas and snaps near-1x scales back to 1.0', () => {
    const zoomed = { scale: 1.5, panX: 60, panY: 40 };
    // Dragging right (+20px) pulls left content into view -> panX decreases by 20
    const panned = applyPanDelta(zoomed, 20, -30, 300, 300);
    expect(panned.panX).toBe(40);
    expect(panned.panY).toBe(70);

    expect(settleZoomScale({ scale: 1.03, panX: 5, panY: 5 }, 300, 300)).toEqual({
      scale: 1,
      panX: 0,
      panY: 0,
    });
    expect(settleZoomScale({ scale: 1.4, panX: 20, panY: 10 }, 300, 300).scale).toBe(1.4);
  });

  it('brings an off-screen hinted cell into view and formats crisp zoom badges', () => {
    const zoomedTopLeft = { scale: 1.6, panX: 0, panY: 0 };
    const centeredOnBottomRight = panCellIntoView(zoomedTopLeft, 14, 14, 15, 15, 300, 300);
    expect(centeredOnBottomRight.panX).toBeGreaterThan(100);
    expect(centeredOnBottomRight.panY).toBeGreaterThan(100);

    expect(formatZoomLabel(1)).toBe('1×');
    expect(formatZoomLabel(1.01)).toBe('1×');
    expect(formatZoomLabel(1.55)).toBe('1.6×');
    expect(formatZoomLabel(1.5)).toBe('1.5×');
  });
});

describe('BoardPointerController multi-touch pinch safety buffer', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  function createHarness(delayMs: number) {
    const grid: CellState[][] = Array.from({ length: 15 }, () => Array<CellState>(15).fill(0));
    const strokes: Array<{ r: number; c: number; action: DragAction }> = [];
    const ctrl = new BoardPointerController({
      canInteract: () => true,
      getGridDims: () => ({ rows: 15, cols: 15 }),
      getTool: () => 'fill',
      getCellState: (r, c) => grid[r]![c]!,
      getGridRect: () =>
        ({
          left: 0,
          top: 0,
          width: 300,
          height: 300,
          right: 300,
          bottom: 300,
          x: 0,
          y: 0,
          toJSON: () => ({}),
        }) as DOMRect,
      getMultiTouchDelayMs: () => delayMs,
      onUnlockAudio: () => {},
      onStrokeCell: (r, c, action) => {
        strokes.push({ r, c, action });
        grid[r]![c] = action === 'fill' ? 1 : action === 'cross' ? 2 : 0;
        return true;
      },
      onCrosshairChange: () => {},
    });
    return { ctrl, strokes };
  }

  function makePointerEvent(
    overrides: Partial<PointerEvent> & { clientX: number; clientY: number },
  ): PointerEvent {
    return {
      pointerId: 1,
      pointerType: 'touch',
      button: 0,
      buttons: 1,
      preventDefault: vi.fn(),
      ...overrides,
    } as unknown as PointerEvent;
  }

  it('cancels a buffered touch down cleanly when a second pinch finger arrives within 55ms (0 mistakes!)', () => {
    vi.useFakeTimers();
    const { ctrl, strokes } = createHarness(55);

    ctrl.handlePointerDown(makePointerEvent({ pointerId: 1, clientX: 25, clientY: 25 }));
    expect(strokes).toHaveLength(0);

    // 25ms later, second pinch finger arrives -> cancel buffered stroke before it ever fires
    vi.advanceTimersByTime(25);
    ctrl.cancelPendingOrRelease();
    vi.advanceTimersByTime(100);

    expect(strokes).toHaveLength(0);
  });

  it('commits a crisp quick tap immediately on pointerup even before the 55ms buffer elapses', () => {
    vi.useFakeTimers();
    const { ctrl, strokes } = createHarness(55);

    ctrl.handlePointerDown(makePointerEvent({ pointerId: 1, clientX: 25, clientY: 25 }));
    expect(strokes).toHaveLength(0);

    vi.advanceTimersByTime(20);
    ctrl.handleWindowPointerRelease(makePointerEvent({ pointerId: 1, clientX: 25, clientY: 25 }));

    expect(strokes).toEqual([{ r: 1, c: 1, action: 'fill' }]);
  });

  it('commits immediately on drag movement past axis-lock threshold and immediately on mouse clicks', () => {
    vi.useFakeTimers();
    const { ctrl, strokes } = createHarness(55);

    ctrl.handlePointerDown(makePointerEvent({ pointerId: 1, clientX: 25, clientY: 25 }));
    expect(strokes).toHaveLength(0);
    // Swipe right across to column 2 within 10ms -> immediately commits anchor + next cell
    ctrl.handlePointerMove(makePointerEvent({ pointerId: 1, clientX: 45, clientY: 25 }));
    expect(strokes).toEqual([
      { r: 1, c: 1, action: 'fill' },
      { r: 1, c: 2, action: 'fill' },
    ]);

    // Mouse clicks never wait for the touch pinch buffer
    const mouseHarness = createHarness(55);
    mouseHarness.ctrl.handlePointerDown(
      makePointerEvent({ pointerId: 2, pointerType: 'mouse', clientX: 25, clientY: 25 }),
    );
    expect(mouseHarness.strokes).toEqual([{ r: 1, c: 1, action: 'fill' }]);
  });
});
