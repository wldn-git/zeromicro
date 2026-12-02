export interface CompressedImageResult {
  dataUrl: string;
  mimeType: string;
  sizeBytes: number;
  originalSizeBytes: number;
  width: number;
  height: number;
}

const MAX_DIMENSION = 1280;
const TARGET_MAX_BYTES = 200 * 1024; // 200 KB sesuai AGENTS.md

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal membaca file foto.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('File bukan gambar yang valid.'));
    img.src = src;
  });
}

function estimateDataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.split(',')[1] ?? '';
  return Math.ceil((base64.length * 3) / 4);
}

/**
 * Mengompres foto di sisi klien menggunakan <canvas>:
 * - Sisi terpanjang maksimal 1280px
 * - Menurunkan kualitas JPEG bertahap hingga ukuran < 200 KB
 */
export async function compressImageFile(
  file: File
): Promise<CompressedImageResult> {
  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    const scale = MAX_DIMENSION / Math.max(width, height);
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung kompresi gambar Canvas.');
  }

  ctx.drawImage(img, 0, 0, width, height);

  const mimeType = 'image/jpeg';
  let quality = 0.8;
  let dataUrl = canvas.toDataURL(mimeType, quality);
  let sizeBytes = estimateDataUrlBytes(dataUrl);

  while (sizeBytes > TARGET_MAX_BYTES && quality > 0.4) {
    quality = Number((quality - 0.1).toFixed(2));
    dataUrl = canvas.toDataURL(mimeType, quality);
    sizeBytes = estimateDataUrlBytes(dataUrl);
  }

  return {
    dataUrl,
    mimeType,
    sizeBytes,
    originalSizeBytes: file.size,
    width,
    height,
  };
}

export function formatKb(bytes: number): string {
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
