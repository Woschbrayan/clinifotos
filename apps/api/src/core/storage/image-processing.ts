import sharp from 'sharp';

export interface ProcessedImage {
  original: Buffer;
  thumbnail: Buffer;
  width: number;
  height: number;
}

const MAX_DIMENSION = 4096;
/** Thumbnails follow the 4:5 clinical frame used across the app. */
const THUMBNAIL_WIDTH = 480;
const THUMBNAIL_HEIGHT = 600;

/**
 * Normalizes an uploaded clinical photo:
 *  - applies EXIF orientation, then strips all metadata (GPS, device) for privacy
 *  - caps resolution and re-encodes as high-quality JPEG (4:4:4 chroma keeps skin tones and edges sharp)
 *  - produces a 4:5 thumbnail for grids
 */
export async function processPhoto(input: Buffer): Promise<ProcessedImage> {
  const base = sharp(input, { failOn: 'error' }).rotate();

  const { data: original, info } = await base
    .clone()
    .resize({ width: MAX_DIMENSION, height: MAX_DIMENSION, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 94, mozjpeg: true, chromaSubsampling: '4:4:4' })
    .toBuffer({ resolveWithObject: true });

  const thumbnail = await base
    .clone()
    .resize({ width: THUMBNAIL_WIDTH, height: THUMBNAIL_HEIGHT, fit: 'cover', position: 'centre' })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();

  return { original, thumbnail, width: info.width, height: info.height };
}

export async function processLogo(input: Buffer): Promise<Buffer> {
  return sharp(input, { failOn: 'error' })
    .rotate()
    .resize({ width: 512, height: 512, fit: 'inside', withoutEnlargement: true })
    .png()
    .toBuffer();
}
