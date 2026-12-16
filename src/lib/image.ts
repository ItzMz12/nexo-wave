/**
 * Turn a picture file from the user's device into a small data URL.
 * Keeps uploads small enough for the website content limit and the profile field.
 */
export async function imageFileToDataUrl(
  file: File,
  options: { maxWidth?: number; maxHeight?: number; maxBytes?: number } = {},
): Promise<string> {
  const maxWidth = options.maxWidth ?? 1000;
  const maxHeight = options.maxHeight ?? 1000;
  const maxBytes = options.maxBytes ?? 55_000;

  if (!file.type.startsWith('image/')) {
    throw new Error('Choose an image file (PNG, JPG, GIF, or WebP).');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('That image is larger than 15 MB. Choose a smaller picture.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('Could not read that image. Try another file.'));
      element.src = objectUrl;
    });

    const scale = Math.min(1, maxWidth / image.naturalWidth, maxHeight / image.naturalHeight);
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not prepare the image in this browser.');
    context.drawImage(image, 0, 0, width, height);

    const attempts: { type: string; quality: number; scale: number }[] = [
      { type: 'image/webp', quality: 0.82, scale: 1 },
      { type: 'image/webp', quality: 0.65, scale: 1 },
      { type: 'image/webp', quality: 0.6, scale: 0.7 },
      { type: 'image/jpeg', quality: 0.7, scale: 0.65 },
      { type: 'image/jpeg', quality: 0.55, scale: 0.5 },
    ];

    for (const attempt of attempts) {
      let output = canvas;
      if (attempt.scale !== 1) {
        output = document.createElement('canvas');
        output.width = Math.max(1, Math.round(width * attempt.scale));
        output.height = Math.max(1, Math.round(height * attempt.scale));
        const outContext = output.getContext('2d');
        if (!outContext) continue;
        if (attempt.type === 'image/jpeg') {
          outContext.fillStyle = '#06131f';
          outContext.fillRect(0, 0, output.width, output.height);
        }
        outContext.drawImage(canvas, 0, 0, output.width, output.height);
      }
      const dataUrl = output.toDataURL(attempt.type, attempt.quality);
      if (dataUrl.startsWith('data:image/') && dataUrl.length <= maxBytes) return dataUrl;
    }
    throw new Error('That image is too large after shrinking. Try a smaller picture or paste an image link.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
