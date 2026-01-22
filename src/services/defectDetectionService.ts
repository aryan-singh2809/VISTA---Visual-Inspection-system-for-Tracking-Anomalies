import { classifyDefectWithGemini, analyzeDefectWithGemini, analyzeCrackDetectionWithGemini, GeminiClassificationResult, GeminiAnalysisResult } from './geminiService';
import { analyzeWithHuggingFace, hasHuggingFaceKey, HuggingFaceDetection, getCrackDetectionWithImages, CrackDetectionResult } from './huggingFaceService';
import { DEFECT_MODELS } from '@/config/defectModels';

export interface DefectDetectionResult {
  classification: GeminiClassificationResult;
  detailedAnalysis: GeminiAnalysisResult | null;
  huggingFaceDetections: HuggingFaceDetection[] | null;
  crackDetectionImages?: CrackDetectionResult; // For crack detection with images
  analysisMethod: 'huggingface' | 'gemini' | 'both';
  modelUsed: string;
  timestamp: string;
}

/**
 * Main function to detect and analyze defects
 * Step 1: Use Gemini to classify the defect type
 * Step 2: If classified as crack_concrete and custom API is available, use it; otherwise fall back to standard detection
 * Step 3: Try Hugging Face model if API key exists, otherwise use Gemini for detailed analysis
 */
export async function detectDefects(imageBase64: string): Promise<DefectDetectionResult> {
  const timestamp = new Date().toISOString();
  
  try {
    // Step 1: Classify defect type using Gemini
    console.log('Step 1: Classifying defect with Gemini...');
    const classification = await classifyDefectWithGemini(imageBase64);
    console.log('Classification result:', classification);

    const category = classification.category;
    const modelConfig = DEFECT_MODELS[category];

    if (!modelConfig) {
      throw new Error(`Unknown category: ${category}`);
    }

    let detailedAnalysis: GeminiAnalysisResult | null = null;
    let huggingFaceDetections: HuggingFaceDetection[] | null = null;
    let crackDetectionImages: CrackDetectionResult | undefined = undefined;
    let analysisMethod: 'huggingface' | 'gemini' | 'both' = 'gemini';
    let modelUsed = 'Gemini 2.5 Flash';

    // Step 2: Special handling for crack_concrete with custom API
    if (category === 'crack_concrete' && hasHuggingFaceKey(category)) {
      console.log('🚀 Step 2: Detected concrete crack - checking for custom API...');
      console.log('🚀 Category:', category);
      console.log('🚀 Has HuggingFace key:', hasHuggingFaceKey(category));
      try {
        console.log('🚀 Calling getCrackDetectionWithImages...');
        const crackResult = await getCrackDetectionWithImages(imageBase64);
        console.log('🚀 Crack detection result:', crackResult ? 'SUCCESS' : 'NULL');
        
        if (crackResult) {
          console.log('✅ Using custom crack detection API with image outputs');
          console.log('✅ Detection image present:', !!crackResult.detectionImage);
          console.log('✅ Mask image present:', !!crackResult.maskImage);
          console.log('✅ Number of detections:', crackResult.detections.length);
          
          crackDetectionImages = crackResult;
          huggingFaceDetections = crackResult.detections;
          analysisMethod = 'both'; // Using both HF model and Gemini
          modelUsed = `${modelConfig.modelName} (Custom API) + Gemini Analysis`;
          
          // Step 2b: Use Gemini to analyze the crack detection images
          console.log('🤖 Step 2b: Sending detection images to Gemini for detailed analysis...');
          try {
            detailedAnalysis = await analyzeCrackDetectionWithGemini(
              crackResult.detectionImage,
              crackResult.maskImage
            );
            console.log('✅ Gemini analysis of crack detection complete');
            console.log('✅ Found', detailedAnalysis.defects?.length || 0, 'crack defects');
          } catch (geminiError) {
            console.error('⚠️ Gemini analysis of crack detection failed:', geminiError);
            // Continue without Gemini analysis - we still have the detection results
          }
          
          console.log('✅ Returning early with custom API + Gemini results');
          // Return early since we have all the data we need
          return {
            classification,
            detailedAnalysis,
            huggingFaceDetections,
            crackDetectionImages,
            analysisMethod,
            modelUsed,
            timestamp,
          };
        } else {
          console.log('⚠️ getCrackDetectionWithImages returned null - custom API not available');
        }
      } catch (error) {
        console.error('❌ Custom crack detection API failed, falling back to standard detection');
        console.error('❌ Error:', error);
        if (error instanceof Error) {
          console.error('❌ Error message:', error.message);
        }
      }
    } else {
      console.log('ℹ️ Step 2: Skipping custom API check');
      console.log('ℹ️ Category is crack_concrete:', category === 'crack_concrete');
      console.log('ℹ️ Has HuggingFace key:', hasHuggingFaceKey(category));
    }

    // Step 3: Try Hugging Face if API key exists (for other categories or fallback)
    if (hasHuggingFaceKey(category)) {
      console.log(`🔄 Step 3: Using Hugging Face model for ${category}...`);
      try {
        huggingFaceDetections = await analyzeWithHuggingFace(imageBase64, category);
        analysisMethod = 'huggingface';
        modelUsed = `${modelConfig.modelName} (Hugging Face)`;
        console.log('✅ Hugging Face detections:', huggingFaceDetections?.length || 0, 'detections');
      } catch (error) {
        console.warn('⚠️ Hugging Face analysis failed, falling back to Gemini:', error);
        // Fall back to Gemini
        detailedAnalysis = await analyzeDefectWithGemini(imageBase64, category);
        analysisMethod = 'gemini';
        modelUsed = 'Gemini 2.5 Flash';
        console.log('✅ Gemini fallback analysis complete');
      }
    } else {
      // Step 3 Alternative: Use Gemini for detailed analysis
      console.log(`🔄 Step 3: No Hugging Face key for ${category}, using Gemini for detailed analysis...`);
      detailedAnalysis = await analyzeDefectWithGemini(imageBase64, category);
      analysisMethod = 'gemini';
      modelUsed = 'Gemini 2.5 Flash';
      console.log('✅ Gemini detailed analysis complete');
    }

    console.log('🎉 Detection complete! Returning final results...');
    console.log('🎉 Analysis method:', analysisMethod);
    console.log('🎉 Model used:', modelUsed);
    console.log('🎉 Has crack detection images:', !!crackDetectionImages);
    
    return {
      classification,
      detailedAnalysis,
      huggingFaceDetections,
      crackDetectionImages,
      analysisMethod,
      modelUsed,
      timestamp,
    };
  } catch (error) {
    console.error('❌ Error in defect detection:', error);
    if (error instanceof Error) {
      console.error('❌ Error message:', error.message);
      console.error('❌ Error stack:', error.stack);
    }
    throw error;
  }
}

/**
 * Get a human-readable description of the category
 */
export function getCategoryDescription(category: string): string {
  const config = DEFECT_MODELS[category];
  return config ? config.description : 'Unknown defect type';
}

/**
 * Get the model name used for a category
 */
export function getModelName(category: string): string {
  const config = DEFECT_MODELS[category];
  return config ? config.modelName : 'Unknown model';
}

/**
 * Format the analysis result for display
 */
export function formatAnalysisResult(result: DefectDetectionResult): {
  summary: string;
  details: string[];
  recommendations: string[];
} {
  const { classification, detailedAnalysis, huggingFaceDetections, analysisMethod } = result;

  const summary = `Detected ${classification.category.replace('_', ' ')} with ${classification.confidence.toFixed(1)}% confidence. ` +
    `Severity: ${classification.severity.toUpperCase()}. ${classification.description}`;

  const details: string[] = [];
  const recommendations: string[] = [];

  if (analysisMethod === 'huggingface' && huggingFaceDetections) {
    details.push(`Found ${huggingFaceDetections.length} defect(s):`);
    huggingFaceDetections.forEach((detection, index) => {
      details.push(`${index + 1}. ${detection.label} (${(detection.score * 100).toFixed(1)}% confidence)`);
      if (detection.box) {
        details.push(`   Location: x=${detection.box.xmin}-${detection.box.xmax}, y=${detection.box.ymin}-${detection.box.ymax}`);
      }
    });
  } else if (detailedAnalysis) {
    if (detailedAnalysis.defects && detailedAnalysis.defects.length > 0) {
      details.push(`Found ${detailedAnalysis.defects.length} defect(s):`);
      detailedAnalysis.defects.forEach((defect, index) => {
        details.push(`${index + 1}. ${defect.type} at ${defect.location}`);
        details.push(`   Severity: ${defect.severity}, Confidence: ${defect.confidence.toFixed(1)}%`);
      });
    }
    
    if (detailedAnalysis.overall_assessment) {
      details.push(`\nOverall: ${detailedAnalysis.overall_assessment}`);
    }

    if (detailedAnalysis.recommendations) {
      recommendations.push(...detailedAnalysis.recommendations);
    }
  }

  return { summary, details, recommendations };
}
