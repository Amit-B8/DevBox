import { MAX_IMAGE_BYTES, validateImageDimensions } from './file-tools';

export type ImageFormat = 'image/jpeg' | 'image/png' | 'image/webp';
export const imageFormats: { type: ImageFormat; label: string; extension: string }[] = [
  { type: 'image/jpeg', label: 'JPEG', extension: 'jpg' },
  { type: 'image/png', label: 'PNG', extension: 'png' },
  { type: 'image/webp', label: 'WebP', extension: 'webp' },
];
export const imageAccept = 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp';

// Check the bytes instead of trusting the extension or the OS-provided MIME type.
export async function detectImageFormat(file: Blob): Promise<ImageFormat> {
  if (!file.size || file.size > MAX_IMAGE_BYTES) throw new Error('Choose a non-empty image up to 20 MB.');
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, i) => bytes[i] === byte)) return 'image/png';
  if (String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return 'image/webp';
  throw new Error('Unsupported image. Choose a JPEG, PNG, or WebP file.');
}

export async function readImage(file: Blob) {
  const format = await detectImageFormat(file);
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
    validateImageDimensions(image.naturalWidth, image.naturalHeight);
    return { image, url, format, width: image.naturalWidth, height: image.naturalHeight, dispose: () => { image.src = ''; URL.revokeObjectURL(url); } };
  } catch (error) {
    image.src = '';
    URL.revokeObjectURL(url);
    if (error instanceof Error && error.message.startsWith('Image is too large')) throw error;
    throw new Error('This image could not be decoded. It may be damaged or unsupported by your browser.');
  }
}

export async function encodeImage(image: HTMLImageElement, width: number, height: number, format: ImageFormat, quality: number, background = '#ffffff'): Promise<Blob> {
  validateImageDimensions(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  try {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Your browser could not create an image canvas. Try a smaller image.');
    if (format === 'image/jpeg') {
      context.fillStyle = background;
      context.fillRect(0, 0, width, height);
    }
    context.drawImage(image, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, format, format === 'image/png' ? undefined : quality));
    if (!blob) throw new Error('Image encoding failed. Try smaller dimensions or another format.');
    if (blob.type !== format) throw new Error('Your browser cannot export this format. Choose JPEG or PNG instead.');
    return blob;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
