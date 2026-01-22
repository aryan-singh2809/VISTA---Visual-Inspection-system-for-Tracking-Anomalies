# Crack Detection API Integration

## Overview
The system has been updated to use a two-stage defect detection process for concrete crack detection:

1. **Stage 1**: Gemini AI classifies the uploaded image to determine if it's a concrete crack
2. **Stage 2**: If classified as `crack_concrete`, the custom Gradio API at `http://127.0.0.1:7860/api/detect_cracks` is called to perform detailed crack detection

## Changes Made

### 1. Environment Configuration (`.env`)
The `VITE_HF_CRACK_CONCRETE_KEY` now accepts a custom API URL instead of a HuggingFace API key:
```
VITE_HF_CRACK_CONCRETE_KEY="http://127.0.0.1:7860/api/detect_cracks"
```

### 2. Configuration Updates (`src/config/defectModels.ts`)
- Updated `crack_concrete` configuration to use the API URL as the `modelEndpoint`
- The system now uses the URL from the environment variable

### 3. Service Layer Updates

#### `src/services/huggingFaceService.ts`
Added new functionality:
- **`CrackDetectionResult` interface**: Stores the original image, detection image, and mask image
- **`analyzeCrackWithGradio()` function**: Handles communication with the custom Gradio API
  - Converts base64 image to blob
  - Sends image via FormData
  - Receives two images back (detection and mask)
  - Returns structured result with both images
- **`getCrackDetectionWithImages()` function**: Public API to get full crack detection results with images
- Updated `analyzeWithHuggingFace()` to detect localhost/127.0.0.1 URLs and route to custom API

#### `src/services/defectDetectionService.ts`
Enhanced the main detection flow:
- Added `crackDetectionImages` field to `DefectDetectionResult`
- Implemented special handling for `crack_concrete` category:
  1. First classifies with Gemini AI
  2. If classified as concrete crack AND custom API is available, calls the custom API
  3. Stores both detection and mask images in the result
  4. Falls back to standard Gemini analysis if custom API fails

### 4. UI Components

#### `src/components/ImageUpload.tsx`
- Updated to save `crackDetectionImages` in the database
- Results are stored in the `analysis_result` JSON field

#### `src/components/InspectionHistory.tsx`
- Added display section for crack detection images
- Shows both "Detection Image" and "Mask Image" side-by-side
- Only displays when crack detection results are available

## API Integration Details

### Expected API Format
Your Gradio API at `http://127.0.0.1:7860/api/detect_cracks` should:

**Input:**
- Accept a POST request with FormData
- Image file in the `data` field

**Output (Expected):**
```json
{
  "data": [
    "base64_encoded_detection_image",
    "base64_encoded_mask_image"
  ]
}
```

### Current Implementation Assumptions
The code currently assumes:
1. The API returns a JSON response with a `data` array
2. `data[0]` contains the detection image (with cracks highlighted)
3. `data[1]` contains the mask image
4. Images can be base64 strings (with or without data URI prefix)

### Adjusting for Your API
If your API format is different, modify the `analyzeCrackWithGradio()` function in `src/services/huggingFaceService.ts`:

```typescript
// Adjust this section based on your actual API response
if (result.data && Array.isArray(result.data)) {
  if (result.data.length >= 1) {
    detectionImage = result.data[0];
    // Add proper data URI prefix if missing
    if (typeof detectionImage === 'string' && !detectionImage.startsWith('data:')) {
      detectionImage = `data:image/png;base64,${detectionImage}`;
    }
  }
  if (result.data.length >= 2) {
    maskImage = result.data[1];
    if (typeof maskImage === 'string' && !maskImage.startsWith('data:')) {
      maskImage = `data:image/png;base64,${maskImage}`;
    }
  }
}
```

## Testing the Integration

1. **Start your Gradio API**:
   ```bash
   # Make sure your crack detection API is running on http://127.0.0.1:7860
   ```

2. **Upload a concrete crack image**:
   - The system will first classify it with Gemini AI
   - If classified as `crack_concrete`, it will call your custom API
   - Both the detection and mask images will be saved

3. **View results**:
   - Click on the inspection in the history
   - You'll see three images:
     - Original uploaded image
     - Detection image (with cracks highlighted)
     - Mask image (crack regions)

## Workflow

```
User uploads image
       ↓
Gemini AI classifies image type
       ↓
Is it "crack_concrete"? 
       ↓ YES
Custom API (http://127.0.0.1:7860/api/detect_cracks)
       ↓
Returns detection + mask images
       ↓
Save to database + Display to user
```

## Notes

- The system will automatically fall back to Gemini AI if:
  - The custom API is not available (URL not set)
  - The custom API returns an error
  - The image is not classified as `crack_concrete`

- You can update the API URL in `.env` without changing code:
  ```
  VITE_HF_CRACK_CONCRETE_KEY="http://your-server:port/api/endpoint"
  ```

- The detection logic specifically checks for localhost URLs (127.0.0.1 or localhost) to route to the custom Gradio API handler
