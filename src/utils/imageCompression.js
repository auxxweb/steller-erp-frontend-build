/**
 * Client-side image compression before upload.
 *
 * The API sits behind a reverse proxy that rejects request bodies over ~1 MB
 * (413, which the browser reports as a "Network Error"). Phone photos are
 * usually 2–8 MB, so every image is resized/re-encoded here to stay under
 * that limit. The server resizes to 2000px anyway, so no visible quality is lost.
 */

/** Keep each request comfortably below the proxy's 1 MB body limit. */
export const MAX_UPLOAD_IMAGE_BYTES = 900 * 1024;

const MAX_DIMENSION = 2000;
const MIN_DIMENSION = 800;
const COMPRESSIBLE = /^image\/(jpeg|jpg|png|webp|avif)$/i;

const loadImage = (file) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Could not read image ${file.name}`));
    };
    img.src = url;
  });

const canvasToBlob = (canvas, type, quality) =>
  new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });

const renameWithExtension = (name, ext) => {
  const base = (name || 'image').replace(/\.[^.]+$/, '');
  return `${base}.${ext}`;
};

/**
 * Compress one image so it fits under `maxBytes`. Non-images (PDF), GIFs
 * (animation would be lost) and already-small images are returned unchanged.
 * @param {File} file
 * @param {{ maxBytes?: number }} [options]
 * @returns {Promise<File>}
 */
export async function compressImageFile(file, { maxBytes = MAX_UPLOAD_IMAGE_BYTES } = {}) {
  if (!(file instanceof Blob) || !COMPRESSIBLE.test(file.type || '')) return file;
  if (file.size <= maxBytes) return file;

  let img;
  try {
    img = await loadImage(file);
  } catch {
    return file;
  }

  // PNG/WebP may carry transparency — encode as WebP to keep it; photos go to JPEG.
  const keepAlpha = /png|webp/i.test(file.type);
  const outType = keepAlpha ? 'image/webp' : 'image/jpeg';
  const outExt = keepAlpha ? 'webp' : 'jpg';

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  let scale = Math.min(1, MAX_DIMENSION / Math.max(img.naturalWidth, img.naturalHeight));
  let best = null;

  // Step quality down first, then dimensions, until the image fits.
  for (let pass = 0; pass < 6; pass += 1) {
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    if (!keepAlpha) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(img, 0, 0, width, height);

    for (const quality of [0.85, 0.75, 0.65]) {
      const blob = await canvasToBlob(canvas, outType, quality);
      if (!blob) break;
      if (!best || blob.size < best.size) best = blob;
      if (blob.size <= maxBytes) {
        return new File([blob], renameWithExtension(file.name, outExt), {
          type: blob.type || outType,
          lastModified: Date.now(),
        });
      }
    }

    const longest = Math.max(width, height);
    if (longest <= MIN_DIMENSION) break;
    scale *= 0.75;
  }

  if (best && best.size < file.size) {
    return new File([best], renameWithExtension(file.name, outExt), {
      type: best.type || outType,
      lastModified: Date.now(),
    });
  }
  return file;
}

/** Compress a list of files (images only; documents pass through). */
export const compressImageFiles = (files) =>
  Promise.all((Array.isArray(files) ? files : [files]).filter(Boolean).map((f) => compressImageFile(f)));
