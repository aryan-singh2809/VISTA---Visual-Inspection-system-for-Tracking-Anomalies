import { DEFECT_MODELS } from '@/config/defectModels';
import { compressImage, getBase64SizeKB } from '@/lib/imageCompression';

export interface HuggingFaceDetection {
  label: string;
  score: number;
  box?: {
    xmin: number;
    ymin: number;
    xmax: number;
    ymax: number;
  };
}

export interface CrackDetectionResult {
  originalImage: string; // base64 of original image
  detectionImage: string; // base64 of image with detections
  maskImage?: string; // base64 of mask image (if provided)
  detections: HuggingFaceDetection[];
}

/**
 * Analyzes an image for crack detection using custom Gradio API
 * This API accepts an image and returns two images (original with detections and mask)
 */
async function analyzeCrackWithGradio(
  imageBase64: string,
  apiUrl: string,
  actualApiUrl?: string
): Promise<CrackDetectionResult> {
  try {
    console.log('🔧 [Crack Detection] Starting custom Gradio API call');
    console.log('🔧 [Crack Detection] API URL (proxy):', apiUrl);
    console.log('🔧 [Crack Detection] Actual API URL:', actualApiUrl);
    console.log('🔧 [Crack Detection] Original image size:', imageBase64.length, 'characters');
    
    // Check image size and compress if too large (> 500KB)
    const sizeKB = getBase64SizeKB(imageBase64);
    console.log('🔧 [Crack Detection] Image size:', sizeKB.toFixed(2), 'KB');
    
    let processedImage = imageBase64;
    // Compress more aggressively for Hugging Face Spaces (they have strict limits)
    if (sizeKB > 150) {
      console.log('🔧 [Crack Detection] Image too large, compressing aggressively...');
      // Use smaller size and lower quality for HF Spaces
      processedImage = await compressImage(imageBase64, 800, 0.7);
      const newSizeKB = getBase64SizeKB(processedImage);
      console.log('🔧 [Crack Detection] Compressed to:', newSizeKB.toFixed(2), 'KB');
      
      // If still too large, compress even more
      if (newSizeKB > 150) {
        console.log('🔧 [Crack Detection] Still too large, compressing further...');
        processedImage = await compressImage(processedImage, 640, 0.6);
        const finalSizeKB = getBase64SizeKB(processedImage);
        console.log('🔧 [Crack Detection] Final size:', finalSizeKB.toFixed(2), 'KB');
      }
    }
    
    // Extract base64 data without the data URI prefix
    const base64Data = processedImage.replace(/^data:image\/[a-z]+;base64,/, '');
    console.log('🔧 [Crack Detection] Base64 data extracted, length:', base64Data.length);

    // Prepare JSON body as per Gradio API format
    const body: any = {
      image_base64: base64Data,
      threshold: 0.5,
      apply_postprocessing: true
    };
    
    // If using proxy (Supabase edge function), include the actual API URL
    if (actualApiUrl) {
      body.apiUrl = actualApiUrl;
      console.log('🔧 [Crack Detection] Using proxy mode with actual API URL:', actualApiUrl);
    }
    
    console.log('🔧 [Crack Detection] Request body prepared:', {
      threshold: body.threshold,
      apply_postprocessing: body.apply_postprocessing,
      image_length: base64Data.length,
      hasApiUrl: !!body.apiUrl
    });

    console.log('🔧 [Crack Detection] Sending POST request with JSON body...');
    
    // Prepare headers - include Authorization if using Supabase proxy
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    
    // If using Supabase proxy (apiUrl contains supabase.co), add auth header
    if (apiUrl.includes('supabase.co')) {
      const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
      if (supabaseKey) {
        headers['Authorization'] = `Bearer ${supabaseKey}`;
        headers['apikey'] = supabaseKey;
        console.log('🔧 [Crack Detection] Added Supabase authentication headers');
      }
    }
    
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    console.log('🔧 [Crack Detection] Response received, status:', response.status, response.statusText);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ [Crack Detection] Gradio API error:', response.status, errorText);
      throw new Error(`Crack detection API error: ${response.status}`);
    }

    const result = await response.json();
    console.log('✅ [Crack Detection] API response received');
    console.log('🔧 [Crack Detection] Full response keys:', Object.keys(result));
    console.log('🔧 [Crack Detection] Response structure:', {
      hasData: !!result.data,
      isDataArray: Array.isArray(result.data),
      dataLength: result.data?.length,
      dataTypes: result.data?.map((item: any) => typeof item),
      hasPredictionMessage: !!result.prediction_message,
      hasProcessedImage: !!result.processed_image_base64,
      hasMaskBase64: !!result.mask_base64,
      hasCrackPercentage: !!result.crack_percentage
    });

    // The response should contain two images
    // Handle both Gradio standard format and custom response format
    let detectionImage = '';
    let maskImage = '';
    
    // Check for custom response format first
    if (result.processed_image_base64 || result.mask_base64) {
      console.log('🔧 [Crack Detection] Processing custom response format...');
      
      if (result.processed_image_base64) {
        detectionImage = result.processed_image_base64;
        console.log('🔧 [Crack Detection] Detection image from processed_image_base64');
        console.log('🔧 [Crack Detection] Detection image type:', typeof detectionImage);
        console.log('🔧 [Crack Detection] Detection image length:', detectionImage?.length);
        console.log('🔧 [Crack Detection] Detection image starts with:', detectionImage?.substring(0, 100));
        
        if (typeof detectionImage === 'string' && detectionImage.length > 0) {
          // Clean the base64 string
          detectionImage = detectionImage.trim().replace(/\s/g, '');
          
          if (!detectionImage.startsWith('data:')) {
            // Check if it looks like valid base64
            if (/^[A-Za-z0-9+/]+={0,2}$/.test(detectionImage.substring(0, 100))) {
              detectionImage = `data:image/png;base64,${detectionImage}`;
              console.log('🔧 [Crack Detection] Added data URI prefix to detection image');
            } else {
              console.warn('⚠️ [Crack Detection] Detection image does not look like valid base64');
            }
          }
        } else {
          console.warn('⚠️ [Crack Detection] Detection image is empty or invalid');
          detectionImage = ''; // Reset to empty
        }
      }
      
      if (result.mask_base64) {
        maskImage = result.mask_base64;
        console.log('🔧 [Crack Detection] Mask image from mask_base64');
        console.log('🔧 [Crack Detection] Mask image type:', typeof maskImage);
        console.log('🔧 [Crack Detection] Mask image length:', maskImage?.length);
        console.log('🔧 [Crack Detection] Mask image starts with:', maskImage?.substring(0, 100));
        
        if (typeof maskImage === 'string' && maskImage.length > 0) {
          // Clean the base64 string
          maskImage = maskImage.trim().replace(/\s/g, '');
          
          if (!maskImage.startsWith('data:')) {
            // Check if it looks like valid base64
            if (/^[A-Za-z0-9+/]+={0,2}$/.test(maskImage.substring(0, 100))) {
              maskImage = `data:image/png;base64,${maskImage}`;
              console.log('🔧 [Crack Detection] Added data URI prefix to mask image');
            } else {
              console.warn('⚠️ [Crack Detection] Mask image does not look like valid base64');
            }
          }
        } else {
          console.warn('⚠️ [Crack Detection] Mask image is empty or invalid');
          maskImage = ''; // Reset to empty
        }
      }
    }
    // Fallback to Gradio standard format
    else if (result.data && Array.isArray(result.data)) {
      console.log('🔧 [Crack Detection] Processing response data array...');
      // Gradio typically returns data in an array
      // Assuming: [detected_image, mask_image]
      if (result.data.length >= 1) {
        detectionImage = result.data[0];
        console.log('🔧 [Crack Detection] Detection image received, type:', typeof detectionImage, 'length:', detectionImage?.length);
        if (typeof detectionImage === 'string' && !detectionImage.startsWith('data:')) {
          detectionImage = `data:image/png;base64,${detectionImage}`;
          console.log('🔧 [Crack Detection] Added data URI prefix to detection image');
        }
      }
      if (result.data.length >= 2) {
        maskImage = result.data[1];
        console.log('🔧 [Crack Detection] Mask image received, type:', typeof maskImage, 'length:', maskImage?.length);
        if (typeof maskImage === 'string' && !maskImage.startsWith('data:')) {
          maskImage = `data:image/png;base64,${maskImage}`;
          console.log('🔧 [Crack Detection] Added data URI prefix to mask image');
        }
      }
    } else {
      console.warn('⚠️ [Crack Detection] Unexpected response format - no data array found');
    }

    // Create detections based on the API response
    const detections: HuggingFaceDetection[] = [];
    
    if (result.prediction_message === 'Prediction successful') {
      // Extract crack information from the response
      const crackPercentage = result.crack_percentage || 0;
      const confidence = Math.min(0.95, Math.max(0.5, crackPercentage / 100)); // Convert percentage to confidence score
      
      detections.push({
        label: 'crack',
        score: confidence,
      });
      
      console.log('🔧 [Crack Detection] Created detection with confidence:', confidence, 'from crack percentage:', crackPercentage);
    } else {
      // Fallback detection
      detections.push({
        label: 'crack',
        score: 0.95,
      });
      console.log('🔧 [Crack Detection] Using default detection confidence');
    }

    console.log('✅ [Crack Detection] Successfully processed crack detection results');
    console.log('🔧 [Crack Detection] Detection image present:', !!detectionImage);
    console.log('🔧 [Crack Detection] Mask image present:', !!maskImage);
    console.log('🔧 [Crack Detection] Number of detections:', detections.length);

    return {
      originalImage: imageBase64,
      detectionImage,
      maskImage,
      detections,
    };
  } catch (error) {
    console.error('❌ [Crack Detection] Error in Gradio crack detection:', error);
    if (error instanceof Error) {
      console.error('❌ [Crack Detection] Error message:', error.message);
      console.error('❌ [Crack Detection] Error stack:', error.stack);
    }
    throw error;
  }
}

/**
 * Analyzes an image using Hugging Face model for a specific defect category
 */
export async function analyzeWithHuggingFace(
  imageBase64: string,
  category: string
): Promise<HuggingFaceDetection[]> {
  const modelConfig = DEFECT_MODELS[category];
  
  if (!modelConfig) {
    throw new Error(`Unknown category: ${category}`);
  }

  if (!modelConfig.huggingFaceApiKey) {
    throw new Error(`Hugging Face API key not configured for ${category}`);
  }

  console.log('🔍 [HF Service] Model endpoint:', modelConfig.modelEndpoint);
  console.log('🔍 [HF Service] Category:', category);
  
  // Special handling for crack_concrete with custom Gradio API
  if (category === 'crack_concrete') {
    console.log('🔍 [HF Service] Detected crack_concrete category');
    console.log('🔍 [HF Service] Using custom Gradio API handler');
    
    // Get the actual API endpoint from env variable
    const actualApiEndpoint = import.meta.env.VITE_HF_CRACK_CONCRETE_ENDPOINT;
    
    console.log('🔍 [HF Service] Proxy endpoint:', modelConfig.modelEndpoint);
    console.log('🔍 [HF Service] Actual API endpoint:', actualApiEndpoint);
    
    // Call with proxy URL and actual API URL
    const result = await analyzeCrackWithGradio(
      imageBase64, 
      modelConfig.modelEndpoint,
      actualApiEndpoint
    );
    console.log('🔍 [HF Service] Custom Gradio API completed, returning', result.detections.length, 'detections');
    return result.detections;
  }

  try {
    // Convert base64 to blob
    const base64Data = imageBase64.replace(/^data:image\/[a-z]+;base64,/, '');
    const binaryString = atob(base64Data);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: 'image/jpeg' });

    const response = await fetch(modelConfig.modelEndpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${modelConfig.huggingFaceApiKey}`,
        'Content-Type': 'image/jpeg',
      },
      body: blob,
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Hugging Face API error:', response.status, errorText);
      
      if (response.status === 503) {
        throw new Error('Model is loading, please try again in a few seconds');
      }
      
      throw new Error(`Hugging Face API error: ${response.status}`);
    }

    const detections: HuggingFaceDetection[] = await response.json();
    
    // Filter and sort by confidence
    return detections
      .filter((d) => d.score > 0.3) // Only keep detections with >30% confidence
      .sort((a, b) => b.score - a.score);
  } catch (error) {
    console.error('Error in Hugging Face analysis:', error);
    throw error;
  }
}

/**
 * Get full crack detection result with images (for crack_concrete only)
 */
export async function getCrackDetectionWithImages(
  imageBase64: string
): Promise<CrackDetectionResult | null> {
  console.log('🔍 [Get Crack Detection] Starting crack detection with images...');
  const modelConfig = DEFECT_MODELS['crack_concrete'];
  
  if (!modelConfig || !modelConfig.huggingFaceApiKey) {
    console.log('⚠️ [Get Crack Detection] No model config or API key found, returning null');
    return null;
  }

  console.log('🔍 [Get Crack Detection] Model endpoint (proxy):', modelConfig.modelEndpoint);
  
  // Get the actual API endpoint from env variable
  const actualApiEndpoint = import.meta.env.VITE_HF_CRACK_CONCRETE_ENDPOINT;
  console.log('🔍 [Get Crack Detection] Actual API endpoint:', actualApiEndpoint);
  
  // Always use the proxy for crack detection to avoid CORS issues
  console.log('✅ [Get Crack Detection] Using proxy endpoint, calling Gradio API');
  return analyzeCrackWithGradio(
    imageBase64, 
    modelConfig.modelEndpoint,
    actualApiEndpoint
  );
}

/**
 * Checks if Hugging Face API key is available for a category
 */
export function hasHuggingFaceKey(category: string): boolean {
  const modelConfig = DEFECT_MODELS[category];
  return !!(modelConfig && modelConfig.huggingFaceApiKey);
}
