export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 2.0;
export const ZOOM_STEP = 0.25;

export function clampZoomLevel(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 1;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(num * 100) / 100));
}

/**
 * Computes proportional fit inside the canvas centered at visual origin (center, center),
 * scaling oversized portrait or landscape images down to stay inside maxFraction of canvas bounds.
 */
export function computeCenteredImagePlacement(
  imageWidth,
  imageHeight,
  canvasWidth,
  canvasHeight,
  maxFraction = 0.72
) {
  const safeCanvasW = Math.max(1, Number(canvasWidth) || 1280);
  const safeCanvasH = Math.max(1, Number(canvasHeight) || 720);
  const safeImgW = Math.max(1, Number(imageWidth) || safeCanvasW);
  const safeImgH = Math.max(1, Number(imageHeight) || safeCanvasH);

  const maxBoxW = safeCanvasW * maxFraction;
  const maxBoxH = safeCanvasH * maxFraction;
  const scale = Math.min(maxBoxW / safeImgW, maxBoxH / safeImgH, 1);

  return {
    originX: "center",
    originY: "center",
    left: safeCanvasW / 2,
    top: safeCanvasH / 2,
    scaleX: scale,
    scaleY: scale,
    renderedWidth: safeImgW * scale,
    renderedHeight: safeImgH * scale,
  };
}

/**
 * Computes background cover image placement centered at (canvasWidth / 2, canvasHeight / 2)
 * using explicit center origin (required by Fabric.js v7 where default origin is center/center).
 */
export function computeCoverImagePlacement(
  imageWidth,
  imageHeight,
  canvasWidth,
  canvasHeight
) {
  const safeCanvasW = Math.max(1, Number(canvasWidth) || 1280);
  const safeCanvasH = Math.max(1, Number(canvasHeight) || 720);
  const safeImgW = Math.max(1, Number(imageWidth) || safeCanvasW);
  const safeImgH = Math.max(1, Number(imageHeight) || safeCanvasH);

  const coverScale = Math.max(safeCanvasW / safeImgW, safeCanvasH / safeImgH);

  return {
    originX: "center",
    originY: "center",
    left: safeCanvasW / 2,
    top: safeCanvasH / 2,
    scaleX: coverScale,
    scaleY: coverScale,
  };
}

/**
 * Computes CSS display dimensions for the canvas stage container at a given zoom multiplier.
 * Keeps internal canvas coordinates intact while preserving aspect ratio.
 */
export function computeStageDisplaySize(
  availWidth,
  maxHeight,
  targetWidth,
  targetHeight,
  zoomLevel = 1
) {
  const safeAvailW = Math.max(240, Number(availWidth) || 240);
  const safeMaxH = Math.max(260, Number(maxHeight) || 300);
  const safeTargetW = Math.max(1, Number(targetWidth) || 1280);
  const safeTargetH = Math.max(1, Number(targetHeight) || 720);
  const safeZoom = clampZoomLevel(zoomLevel);

  const baseFitScale = Math.min(
    safeAvailW / safeTargetW,
    safeMaxH / safeTargetH,
    1
  );

  return {
    baseFitScale,
    displayWidth: Math.max(160, Math.round(safeTargetW * baseFitScale * safeZoom)),
    displayHeight: Math.max(100, Math.round(safeTargetH * baseFitScale * safeZoom)),
    zoomLevel: safeZoom,
  };
}
