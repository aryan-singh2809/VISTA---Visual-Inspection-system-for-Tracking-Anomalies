/**
 * Compress an image to reduce file size before sending to API
 * @param base64Image - The base64 encoded image
 * @param maxWidth - Maximum width in pixels (default: 1024)
 * @param quality - JPEG quality 0-1 (default: 0.8)
 * @returns Compressed base64 image
 */
export async function compressImage(
  base64Image: string,
  maxWidth: number = 1024,
  quality: number = 0.8
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    
    img.onload = () => {
      // Calculate new dimensions
      let width = img.width;
      let height = img.height;
      
      if (width > maxWidth) {
        height = (height * maxWidth) / width;
        width = maxWidth;
      }
      
      // Create canvas and draw resized image
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Failed to get canvas context'));
        return;
      }
      
      ctx.drawImage(img, 0, 0, width, height);
      
      // Convert to base64 with compression
      const compressedBase64 = canvas.toDataURL('image/jpeg', quality);
      
      console.log('🖼️ [Image Compression] Original size:', base64Image.length, 'characters');
      console.log('🖼️ [Image Compression] Compressed size:', compressedBase64.length, 'characters');
      console.log('🖼️ [Image Compression] Reduction:', 
        ((1 - compressedBase64.length / base64Image.length) * 100).toFixed(1), '%');
      
      resolve(compressedBase64);
    };
    
    img.onerror = () => {
      reject(new Error('Failed to load image'));
    };
    
    img.src = base64Image;
  });
}

/**
 * Get the size of a base64 string in KB
 */
export function getBase64SizeKB(base64String: string): number {
  const sizeInBytes = (base64String.length * 3) / 4;
  return sizeInBytes / 1024;
}
