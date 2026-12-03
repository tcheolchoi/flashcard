/**
 * Optimizes and resizes an image (data URL) before sending to OCR/Gemini API.
 * Keeps aspect ratio within maxDimension (default: 1200px) and compresses to JPEG 0.85
 * to avoid HTTP 413 (Payload Too Large) and network timeouts.
 */
export const optimizeImageForOcr = (
  dataUrl: string,
  maxDimension = 1200
): Promise<{ compressedBase64: string; mimeType: string }> => {
  return new Promise((resolve) => {
    if (!dataUrl || !dataUrl.startsWith('data:image')) {
      resolve({ compressedBase64: dataUrl, mimeType: 'image/jpeg' });
      return;
    }

    let done = false;
    const timer = setTimeout(() => {
      if (!done) {
        done = true;
        resolve({ compressedBase64: dataUrl, mimeType: 'image/jpeg' });
      }
    }, 3000);

    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);

      let { width, height } = img;
      if (width > maxDimension || height > maxDimension) {
        if (width > height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, width);
      canvas.height = Math.max(1, height);
      const ctx = canvas.getContext('2d');

      if (ctx) {
        // Draw white background for transparency preservation
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.85);
        resolve({ compressedBase64: compressedDataUrl, mimeType: 'image/jpeg' });
      } else {
        resolve({ compressedBase64: dataUrl, mimeType: 'image/jpeg' });
      }
    };

    img.onerror = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve({ compressedBase64: dataUrl, mimeType: 'image/jpeg' });
    };

    img.src = dataUrl;
  });
};
