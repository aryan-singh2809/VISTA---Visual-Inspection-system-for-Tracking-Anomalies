import { GEMINI_API_KEY } from '@/config/defectModels';

export interface GeminiClassificationResult {
  category: 'surface_scratch' | 'crack_concrete' | 'textile_fabric' | 'pcb_board' | 'glass_bottle';
  confidence: number;
  defects_count: number;
  severity: 'low' | 'medium' | 'high';
  description: string;
}

export interface GeminiAnalysisResult {
  defects: Array<{
    type: string;
    location: string;
    severity: string;
    confidence: number;
  }>;
  overall_assessment: string;
  recommendations: string[];
}

/**
 * Uses Gemini to classify the defect category from an image
 */
export async function classifyDefectWithGemini(imageBase64: string): Promise<GeminiClassificationResult> {
  const apiKey = GEMINI_API_KEY;
  
  if (!apiKey) {
    throw new Error('Gemini API key not configured');
  }

  const systemPrompt = `You are an industrial defect classification expert. Analyze the provided image and classify it into one of these categories:

1. surface_scratch - Metal, wood, or plastic surfaces with scratches, abrasions, or surface damage
2. crack_concrete - Concrete, building walls, bridges, or roads with cracks or structural damage
3. textile_fabric - Fabric or textile materials with holes, missing threads, color irregularities, or weaving defects
4. pcb_board - Printed circuit boards with soldering issues, missing components, or electrical defects
5. glass_bottle - Glass or transparent materials with cracks, bubbles, or irregularities

Analyze the image and respond with a JSON object containing:
- category: one of the 5 categories above
- confidence: a number between 0 and 100
- defects_count: estimated number of defects visible
- severity: "low", "medium", or "high"
- description: brief description of what you see (max 100 characters)

Only respond with valid JSON, no other text.`;

  try {
    // Remove data URL prefix if present
    const base64Data = imageBase64.replace(/^data:image\/[a-z]+;base64,/, '');

    // Determine MIME type from original data URL
    let mimeType = 'image/jpeg';
    if (imageBase64.startsWith('data:image/png')) {
      mimeType = 'image/png';
    } else if (imageBase64.startsWith('data:image/webp')) {
      mimeType = 'image/webp';
    }

    console.log('Attempting classification with gemini-2.5-flash...');
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: systemPrompt },
                {
                  inline_data: {
                    mime_type: mimeType,
                    data: base64Data,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.4,
            topK: 40,
            topP: 0.95,
            maxOutputTokens: 8192,
          },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Gemini 2.5 Flash API error:', response.status, errorText);
      throw new Error(`Gemini API error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    console.log('Gemini API response:', JSON.stringify(data, null, 2));
    
    // Check if response has the expected structure
    if (!data.candidates || !data.candidates[0]) {
      console.error('Invalid response structure:', data);
      throw new Error('Invalid Gemini response: no candidates found. Response: ' + JSON.stringify(data));
    }
    
    if (!data.candidates[0].content || !data.candidates[0].content.parts || !data.candidates[0].content.parts[0]) {
      console.error('Invalid content structure:', data.candidates[0]);
      throw new Error('Invalid Gemini response: no content parts found');
    }

    const text = data.candidates[0].content.parts[0].text;
    console.log('Gemini text response:', text);

    // Parse the JSON response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Invalid Gemini response format - no JSON found in: ' + text);
    }

    const classification: GeminiClassificationResult = JSON.parse(jsonMatch[0]);
    console.log('Successfully classified with Gemini 2.5 Flash');
    return classification;
  } catch (error) {
    console.error('Error in Gemini classification:', error);
    throw error;
  }
}

/**
 * Uses Gemini to analyze defects in detail for a specific category
 */
export async function analyzeDefectWithGemini(
  imageBase64: string,
  category: string
): Promise<GeminiAnalysisResult> {
  const apiKey = GEMINI_API_KEY;
  
  if (!apiKey) {
    throw new Error('Gemini API key not configured');
  }

  const categoryPrompts: Record<string, string> = {
    surface_scratch: 'Analyze this surface for scratches, abrasions, and damage. Identify location, depth, and severity of each defect.',
    crack_concrete: 'Analyze this concrete structure for cracks. Measure crack width, length, pattern (linear, branching), and assess structural risk.',
    textile_fabric: 'Analyze this fabric for defects including holes, missing threads, color irregularities, weaving errors, and contamination.',
    pcb_board: 'Analyze this PCB for defects including soldering issues, missing components, trace damage, short circuits, and assembly errors.',
    glass_bottle: 'Analyze this glass product for defects including cracks, chips, bubbles, scratches, and surface irregularities.',
  };

  const prompt = `${categoryPrompts[category] || 'Analyze this image for defects.'}

Provide a detailed analysis as JSON with:
- defects: array of objects with type, location, severity, and confidence (0-100)
- overall_assessment: brief summary of findings
- recommendations: array of recommended actions

Only respond with valid JSON, no other text.`;

  try {
    const base64Data = imageBase64.replace(/^data:image\/[a-z]+;base64,/, '');

    // Determine MIME type from original data URL
    let mimeType = 'image/jpeg';
    if (imageBase64.startsWith('data:image/png')) {
      mimeType = 'image/png';
    } else if (imageBase64.startsWith('data:image/webp')) {
      mimeType = 'image/webp';
    }

    console.log('Attempting detailed analysis with gemini-2.5-flash...');
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                {
                  inline_data: {
                    mime_type: mimeType,
                    data: base64Data,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.4,
            topK: 40,
            topP: 0.95,
            maxOutputTokens: 8192,
          },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Gemini 2.5 Pro API error:', response.status, errorText);
      throw new Error(`Gemini API error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    console.log('Gemini detailed analysis response:', JSON.stringify(data, null, 2));
    
    // Check if response has the expected structure
    if (!data.candidates || !data.candidates[0]) {
      console.error('Invalid response structure:', data);
      throw new Error('Invalid Gemini response: no candidates found');
    }
    
    if (!data.candidates[0].content || !data.candidates[0].content.parts || !data.candidates[0].content.parts[0]) {
      console.error('Invalid content structure:', data.candidates[0]);
      throw new Error('Invalid Gemini response: no content parts found');
    }

    const text = data.candidates[0].content.parts[0].text;
    console.log('Gemini detailed text response:', text);

    // Parse the JSON response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Invalid Gemini response format - no JSON found in: ' + text);
    }

    const analysis: GeminiAnalysisResult = JSON.parse(jsonMatch[0]);
    console.log('Successfully analyzed with Gemini 2.5 Flash');
    return analysis;
  } catch (error) {
    console.error('Error in Gemini analysis:', error);
    throw error;
  }
}

/**
 * Uses Gemini to analyze crack detection results from the detection model
 * Takes the detection image and mask image to provide detailed crack analysis
 */
export async function analyzeCrackDetectionWithGemini(
  detectionImageBase64: string,
  maskImageBase64?: string
): Promise<GeminiAnalysisResult> {
  const apiKey = GEMINI_API_KEY;
  
  if (!apiKey) {
    throw new Error('Gemini API key not configured');
  }

  console.log('🤖 [Gemini Crack Analysis] Starting analysis of detection results...');

  const prompt = `You are an expert in concrete crack analysis. You are looking at AI-generated crack detection results.

The image(s) provided show:
${detectionImageBase64 && detectionImageBase64.length > 50 ? '1. A detection image with identified cracks highlighted/marked' : ''}
${maskImageBase64 ? (detectionImageBase64 && detectionImageBase64.length > 50 ? '2.' : '1.') + ' A mask image showing the crack regions in detail' : ''}

Analyze these detection results and provide:
- defects: array of crack defects with:
  - type: specific type of crack (hairline, structural, surface, branching, etc.)
  - location: where the crack is located in the image (top-left, center, bottom-right, etc.)
  - severity: "low", "medium", or "high" based on crack width, length, and pattern
  - confidence: your confidence level (0-100) in this assessment
- overall_assessment: detailed summary of the crack condition and structural implications
- recommendations: array of specific actions needed (monitoring, repair, structural evaluation, etc.)

Focus on:
- Crack patterns (linear, branching, spider web, map cracking)
- Crack dimensions (width, length, depth indicators)
- Structural risk assessment
- Urgency of repair needed

Only respond with valid JSON, no other text.`;

  try {
    const images = [];
    
    // Add detection image only if it's not empty
    if (detectionImageBase64 && detectionImageBase64.length > 50) {
      console.log('🤖 [Gemini Crack Analysis] Processing detection image...');
      console.log('🤖 [Gemini Crack Analysis] Detection image starts with:', detectionImageBase64.substring(0, 50));
      
      const detectionBase64 = detectionImageBase64.replace(/^data:image\/[a-z]+;base64,/, '');
      
      // Validate base64 string
      let cleanDetectionBase64 = detectionBase64.trim();
      // Remove any whitespace or newlines that might have been added
      cleanDetectionBase64 = cleanDetectionBase64.replace(/\s/g, '');
      
      console.log('🤖 [Gemini Crack Analysis] Detection base64 length after cleaning:', cleanDetectionBase64.length);
      console.log('🤖 [Gemini Crack Analysis] Detection base64 starts with:', cleanDetectionBase64.substring(0, 100));
      console.log('🤖 [Gemini Crack Analysis] Detection base64 ends with:', cleanDetectionBase64.substring(cleanDetectionBase64.length - 50));
      
      // Check if it's already a data URL (might have http:// or similar)
      if (cleanDetectionBase64.startsWith('http://') || cleanDetectionBase64.startsWith('https://') || cleanDetectionBase64.startsWith('blob:')) {
        console.warn('⚠️ [Gemini Crack Analysis] Detection image appears to be a URL, skipping');
      } else if (cleanDetectionBase64.length > 0) {
        // Validate base64 format (more lenient - just check if it has reasonable base64 characters)
        const base64Sample = cleanDetectionBase64.substring(0, Math.min(200, cleanDetectionBase64.length));
        const base64Ratio = (base64Sample.match(/[A-Za-z0-9+/]/g) || []).length / base64Sample.length;
        
        console.log('🤖 [Gemini Crack Analysis] Base64 character ratio:', base64Ratio);
        
        if (base64Ratio > 0.9) {
          let detectionMimeType = 'image/png';
          if (detectionImageBase64.startsWith('data:image/jpeg') || detectionImageBase64.startsWith('data:image/jpg')) {
            detectionMimeType = 'image/jpeg';
          } else if (detectionImageBase64.startsWith('data:image/webp')) {
            detectionMimeType = 'image/webp';
          }
          
          images.push({
            inline_data: {
              mime_type: detectionMimeType,
              data: cleanDetectionBase64,
            },
          });

          console.log('🤖 [Gemini Crack Analysis] Added detection image, mime type:', detectionMimeType);
        } else {
          console.warn('⚠️ [Gemini Crack Analysis] Detection image has low base64 ratio, skipping');
        }
      }
    } else {
      console.log('⚠️ [Gemini Crack Analysis] Detection image is empty or too short, skipping');
    }

    // Add mask image if provided
    if (maskImageBase64) {
      console.log('🤖 [Gemini Crack Analysis] Processing mask image...');
      console.log('🤖 [Gemini Crack Analysis] Mask image starts with:', maskImageBase64.substring(0, 50));
      
      const maskBase64 = maskImageBase64.replace(/^data:image\/[a-z]+;base64,/, '');
      
      // Validate and clean mask base64
      let cleanMaskBase64 = maskBase64.trim();
      cleanMaskBase64 = cleanMaskBase64.replace(/\s/g, '');
      
      console.log('🤖 [Gemini Crack Analysis] Mask base64 length after cleaning:', cleanMaskBase64.length);
      
      let maskMimeType = 'image/png';
      if (maskImageBase64.startsWith('data:image/jpeg') || maskImageBase64.startsWith('data:image/jpg')) {
        maskMimeType = 'image/jpeg';
      } else if (maskImageBase64.startsWith('data:image/webp')) {
        maskMimeType = 'image/webp';
      }
      
      images.push({
        inline_data: {
          mime_type: maskMimeType,
          data: cleanMaskBase64,
        },
      });

      console.log('🤖 [Gemini Crack Analysis] Added mask image, mime type:', maskMimeType);
    }

    console.log('🤖 [Gemini Crack Analysis] Calling Gemini with', images.length, 'image(s)...');
    
    // Ensure we have at least one image
    if (images.length === 0) {
      console.error('❌ [Gemini Crack Analysis] No valid images to analyze');
      throw new Error('No valid images available for analysis');
    }
    
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                ...images,
              ],
            },
          ],
          generationConfig: {
            temperature: 0.4,
            topK: 40,
            topP: 0.95,
            maxOutputTokens: 8192,
          },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ [Gemini Crack Analysis] API error:', response.status, errorText);
      throw new Error(`Gemini API error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    console.log('✅ [Gemini Crack Analysis] Response received');
    
    if (!data.candidates || !data.candidates[0]) {
      console.error('❌ [Gemini Crack Analysis] Invalid response structure:', data);
      throw new Error('Invalid Gemini response: no candidates found');
    }
    
    if (!data.candidates[0].content || !data.candidates[0].content.parts || !data.candidates[0].content.parts[0]) {
      console.error('❌ [Gemini Crack Analysis] Invalid content structure:', data.candidates[0]);
      throw new Error('Invalid Gemini response: no content parts found');
    }

    const text = data.candidates[0].content.parts[0].text;
    console.log('🤖 [Gemini Crack Analysis] Response text received, length:', text.length);

    // Parse the JSON response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error('❌ [Gemini Crack Analysis] No JSON found in response:', text);
      throw new Error('Invalid Gemini response format - no JSON found in: ' + text);
    }

    const analysis: GeminiAnalysisResult = JSON.parse(jsonMatch[0]);
    console.log('✅ [Gemini Crack Analysis] Successfully analyzed crack detection results');
    console.log('🤖 [Gemini Crack Analysis] Found', analysis.defects?.length || 0, 'defects');
    return analysis;
  } catch (error) {
    console.error('❌ [Gemini Crack Analysis] Error:', error);
    throw error;
  }
}
