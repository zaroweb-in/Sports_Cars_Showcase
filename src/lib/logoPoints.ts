/**
 * Shared geometric point coordinates for the BAYLINE one-line coupe silhouette.
 * Used identically by both the OffscreenCanvas preloader worker and the Header SVG logo
 * so the preloader car drives up and parks onto the header without any visual discontinuity.
 */
export interface Point2D {
  x: number;
  y: number;
}

// Normalized within a 140 x 36 viewBox
export const LOGO_ROOFLINE_POINTS: Point2D[] = [
  { x: 6, y: 27 },
  { x: 14, y: 21 },
  { x: 34, y: 17 },
  { x: 52, y: 8 },
  { x: 84, y: 7 },
  { x: 108, y: 14 },
  { x: 126, y: 19 },
  { x: 134, y: 25 },
  { x: 130, y: 28 },
];

export const LOGO_UNDERBODY_POINTS: Point2D[] = [
  { x: 6, y: 27 },
  { x: 20, y: 27 },
  { x: 24, y: 21 },
  { x: 34, y: 21 },
  { x: 38, y: 27 },
  { x: 102, y: 27 },
  { x: 106, y: 21 },
  { x: 116, y: 21 },
  { x: 120, y: 27 },
  { x: 130, y: 28 },
];

export const LOGO_WHEELS = [
  { cx: 29, cy: 27, r: 5.5 },
  { cx: 111, cy: 27, r: 5.5 },
];

export function pointsToSvgPath(pts: Point2D[]): string {
  if (pts.length === 0) return '';
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}
