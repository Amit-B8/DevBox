export type ScanCrop = { top: number; right: number; bottom: number; left: number };
export type CropCorner = 'top-left' | 'top-right' | 'bottom-right' | 'bottom-left';

// Margins follow the visible, clockwise-rotated photo while saved edits follow the source photo.
export function rotateScanCrop(crop: ScanCrop, rotation: number): ScanCrop {
  switch (rotation) {
    case 90: return { top: crop.left, right: crop.top, bottom: crop.right, left: crop.bottom };
    case 180: return { top: crop.bottom, right: crop.left, bottom: crop.top, left: crop.right };
    case 270: return { top: crop.right, right: crop.bottom, bottom: crop.left, left: crop.top };
    default: return { top: crop.top, right: crop.right, bottom: crop.bottom, left: crop.left };
  }
}

export function resizeScanCrop(crop: ScanCrop, corner: CropCorner, dx: number, dy: number): ScanCrop {
  if (![dx, dy].every(Number.isFinite)) return crop;
  const clamp = (value: number, opposite: number) => Math.min(90 - opposite, Math.max(0, value));
  return {
    top: corner.startsWith('top') ? clamp(crop.top + dy, crop.bottom) : crop.top,
    bottom: corner.startsWith('bottom') ? clamp(crop.bottom - dy, crop.top) : crop.bottom,
    left: corner.endsWith('left') ? clamp(crop.left + dx, crop.right) : crop.left,
    right: corner.endsWith('right') ? clamp(crop.right - dx, crop.left) : crop.right,
  };
}
