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
 * - Mengisi latar putih sebelum drawImage agar PNG transparan tidak menjadi hitam
 * - Sisi terpanjang maksimal 1280px
 * - Menurunkan kualitas JPEG bertahap, lalu dimensi bila masih > 200 KB
 * - Jika file asli sudah JPEG < 200 KB dan lebih kecil dari hasil encode, gunakan aslinya
 */
export async function compressImageFile(
  file: File
): Promise<CompressedImageResult> {
  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  const isOriginalSmallJpeg =
    (file.type === 'image/jpeg' || file.type === 'image/jpg') &&
    file.size <= TARGET_MAX_BYTES &&
    width <= MAX_DIMENSION &&
    height <= MAX_DIMENSION;

  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    const scale = MAX_DIMENSION / Math.max(width, height);
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung kompresi gambar Canvas.');
  }

  const mimeType = 'image/jpeg';

  const encode = (w: number, h: number, quality: number) => {
    canvas.width = w;
    canvas.height = h;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const dataUrl = canvas.toDataURL(mimeType, quality);
    return { dataUrl, sizeBytes: estimateDataUrlBytes(dataUrl) };
  };

  let quality = 0.8;
  let result = encode(width, height, quality);

  while (result.sizeBytes > TARGET_MAX_BYTES && quality > 0.4) {
    quality = Number((quality - 0.1).toFixed(2));
    result = encode(width, height, quality);
  }

  // Jika masih > 200 KB pada kualitas 0.4, perkecil dimensi bertahap
  let scaleAttempts = 0;
  while (result.sizeBytes > TARGET_MAX_BYTES && scaleAttempts < 3) {
    width = Math.max(320, Math.round(width * 0.8));
    height = Math.max(320, Math.round(height * 0.8));
    result = encode(width, height, 0.5);
    scaleAttempts += 1;
  }

  if (isOriginalSmallJpeg && file.size < result.sizeBytes) {
    return {
      dataUrl: rawDataUrl,
      mimeType: 'image/jpeg',
      sizeBytes: file.size,
      originalSizeBytes: file.size,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
    };
  }

  return {
    dataUrl: result.dataUrl,
    mimeType,
    sizeBytes: result.sizeBytes,
    originalSizeBytes: file.size,
    width,
    height,
  };
}

export function formatKb(bytes: number): string {
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
