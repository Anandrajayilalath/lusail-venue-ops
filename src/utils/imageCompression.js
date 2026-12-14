const MAX_WIDTH = 1000;
const JPEG_QUALITY = 0.75;

export function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error('The selected file is not a valid image.'));
      image.onload = () => {
        const scale = Math.min(1, MAX_WIDTH / image.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext('2d');
        if (!context) {
          reject(new Error('Image compression is not supported in this browser.'));
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Could not compress the selected image.'));
              return;
            }
            resolve({
              blob,
              base64: canvas.toDataURL('image/jpeg', JPEG_QUALITY),
              previewUrl: URL.createObjectURL(blob),
              width: canvas.width,
              height: canvas.height,
            });
          },
          'image/jpeg',
          JPEG_QUALITY
        );
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
