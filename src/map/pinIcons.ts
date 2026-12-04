/**
 * Pin icons: a disc in the pin category's colour with the type's initial,
 * drawn on a canvas and handed to MapLibre as images (`pin:<type id>`).
 * They're redrawn when a category colour changes.
 */
import { pinTypes } from '../data/pins';
import { splitColorId, type ColorId, type ColorLookup } from './colorBindings';
import { pinColorId, pinImageId, pinSubclass } from './pinLayers';

const SIZE = 20; // CSS pixels
const RATIO = 2; // drawn at 2× for sharp icons on high-density screens

/** Dark letters on light discs, white on dark ones. */
export function letterColor(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 165 ? '#333333' : '#ffffff';
}

/** Draws one icon, or returns null when the browser has no 2D canvas (tests). */
export function drawPinIcon(color: string, initial: string): ImageData | null {
  const px = SIZE * RATIO;
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px;
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext('2d');
  } catch {
    return null; // jsdom without the canvas package throws "not implemented"
  }
  if (!ctx) return null;
  const c = px / 2;
  ctx.beginPath();
  ctx.arc(c, c, c - RATIO, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 1.5 * RATIO;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.fillStyle = letterColor(color);
  ctx.font = `bold ${11 * RATIO}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(initial, c, c + RATIO * 0.5);
  return ctx.getImageData(0, 0, px, px);
}

interface IconType {
  readonly imageId: string;
  readonly colorId: ColorId;
  readonly initial: string;
}

const iconTypes: readonly IconType[] = pinTypes
  .filter((t) => t.id in pinSubclass)
  .map((t) => ({ imageId: pinImageId(t.id), colorId: pinColorId(t.category), initial: t.label[0].toUpperCase() }));

const colorHex = (id: ColorId, colorOf: ColorLookup) => {
  const [num, key] = splitColorId(id);
  return colorOf(num, key);
};

/** The bit of a MapLibre map that pin icons need. */
export interface IconMap {
  hasImage(id: string): boolean;
  addImage(id: string, image: ImageData, options: { pixelRatio: number }): unknown;
  updateImage(id: string, image: ImageData): unknown;
}

/** Adds the icon [imageId] if it is a pin icon. Returns whether it was. */
export function addPinIcon(map: IconMap, imageId: string, colorOf: ColorLookup): boolean {
  const t = iconTypes.find((i) => i.imageId === imageId);
  if (!t || map.hasImage(imageId)) return false;
  const image = drawPinIcon(colorHex(t.colorId, colorOf), t.initial);
  if (!image) return false;
  map.addImage(imageId, image, { pixelRatio: RATIO });
  return true;
}

/** Redraws the icons that use one of the [changed] colours. */
export function refreshPinIcons(map: IconMap, changed: Iterable<ColorId>, colorOf: ColorLookup): number {
  const ids = new Set(changed);
  let n = 0;
  for (const t of iconTypes) {
    if (!ids.has(t.colorId) || !map.hasImage(t.imageId)) continue;
    const image = drawPinIcon(colorHex(t.colorId, colorOf), t.initial);
    if (!image) continue;
    map.updateImage(t.imageId, image);
    n++;
  }
  return n;
}

/** Colour ids that pin icons use. */
export const pinIconColorIds: ReadonlySet<ColorId> = new Set(iconTypes.map((t) => t.colorId));
