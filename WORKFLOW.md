# Multi-Stage Defect Detection Workflow - VISTA

**VISTA: Visual Inspection System for Tracking Anomalies**

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         User Interface                           │
│                    (React + TypeScript)                          │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│                    STAGE 1: Classification                        │
│                                                                   │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                 Gemini 2.5 Flash                         │  │
│  │  "What type of defect is this?"                          │  │
│  └──────────────────────────────────────────────────────────┘  │
│                         │                                         │
│                         ▼                                         │
│     Returns: {                                                    │
│       category: "surface_scratch" | "crack_concrete" | ...       │
│       confidence: 85.5                                            │
│       severity: "medium"                                          │
│       defects_count: 3                                            │
│     }                                                             │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
            ┌────────────┴────────────┐
            │  Check: HF API Key      │
            │  available for category? │
            └────────────┬────────────┘
                         │
         ┌───────────────┴───────────────┐
         │                               │
         ▼ YES                           ▼ NO
┌────────────────────┐          ┌────────────────────┐
│  STAGE 2A:         │          │  STAGE 2B:         │
│  Hugging Face      │          │  Gemini Detailed   │
│  Specialized Model │          │  Analysis          │
│                    │          │                    │
│  Returns:          │          │  Returns:          │
│  - Bounding boxes  │          │  - Text analysis   │
│  - Precise coords  │          │  - Defect list     │
│  - High accuracy   │          │  - Recommendations │
└────────────────────┘          └────────────────────┘
         │                               │
         └───────────────┬───────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│                   Store Results in Supabase                      │
│  - Classification data                                           │
│  - Detailed analysis                                             │
│  - Model used                                                    │
│  - Timestamp                                                     │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│                   Display Results to User                        │
│  - Category badge                                                │
│  - Confidence score                                              │
│  - Severity indicator                                            │
│  - Detailed findings                                             │
│  - Recommendations                                               │
└─────────────────────────────────────────────────────────────────┘
```

---

## Detailed Flow

### 1. Image Upload
```typescript
User uploads image → Base64 conversion → Send to detection service
```

**Files involved:**
- `src/components/ImageUpload.tsx`
- `src/services/defectDetectionService.ts`

---

### 2. Stage 1: Classification with Gemini

**Purpose:** Determine which of the 5 defect categories the image belongs to

**Input:** Base64 encoded image

**Process:**
```typescript
// In geminiService.ts
classifyDefectWithGemini(imageBase64) {
  1. Send image to Gemini API
  2. Provide classification prompt with 5 categories
  3. Parse JSON response
  4. Return: { category, confidence, severity, defects_count, description }
}
```

**Output:** Classification result with category

**Why Gemini?**
- Multimodal (text + vision)
- Fast and accurate for classification
- Cost-effective
- Reliable API

---

### 3. Stage 2: Detailed Analysis

#### Path A: Hugging Face Model (If API key exists)

**Purpose:** Get precise bounding boxes and specific defect locations

**Process:**
```typescript
// In huggingFaceService.ts
analyzeWithHuggingFace(imageBase64, category) {
  1. Check if HF API key exists for category
  2. Convert base64 to blob
  3. Send to HF model endpoint
  4. Parse detections with bounding boxes
  5. Return: [{ label, score, box: {xmin, ymin, xmax, ymax} }]
}
```

**Benefits:**
- Precise bounding boxes
- Specialized computer vision models
- Industry-standard detection
- Visual annotations possible

**Limitations:**
- Requires API key
- First request may take 20-30s (model loading)
- Rate limits apply

---

#### Path B: Gemini Detailed Analysis (Fallback)

**Purpose:** Provide comprehensive text-based analysis when HF is unavailable

**Process:**
```typescript
// In geminiService.ts
analyzeDefectWithGemini(imageBase64, category) {
  1. Send image with category-specific prompt
  2. Request detailed analysis format
  3. Parse JSON response
  4. Return: {
       defects: [{ type, location, severity, confidence }],
       overall_assessment: "...",
       recommendations: ["..."]
     }
}
```

**Benefits:**
- Always available (no extra API key needed)
- Comprehensive text analysis
- Practical recommendations
- Works for all categories

**Use cases:**
- No HF API key available
- HF model fails or times out
- Development/testing without HF

---

### 4. Data Storage

**Database:** Supabase PostgreSQL

**Table:** `inspections`

**Stored data:**
```sql
{
  user_id: UUID
  image_url: TEXT (base64)
  status: ENUM ('pending', 'classifying', 'analyzing', 'completed', 'failed')
  category: ENUM ('surface_scratch', 'crack_concrete', ...)
  confidence_score: FLOAT
  defects_detected: INTEGER
  severity_level: TEXT
  analysis_result: JSONB {
    classification: { ... }
    detailedAnalysis: { ... } | null
    huggingFaceDetections: [ ... ] | null
    analysisMethod: 'huggingface' | 'gemini' | 'both'
    modelUsed: TEXT
    timestamp: TIMESTAMP
  }
  created_at: TIMESTAMP
  completed_at: TIMESTAMP
}
```

---

### 5. Result Display

**Components:**
- Dashboard stats cards
- Inspection history list
- Detailed analysis modal

**Information shown:**
- Category badge (color-coded)
- Confidence percentage
- Severity indicator
- Number of defects
- Detailed findings (depends on analysis method)
- Recommendations
- Analysis method used

---

## Code Structure

```
src/
├── config/
│   └── defectModels.ts          # Configuration for 5 categories + API keys
│
├── services/
│   ├── geminiService.ts         # Gemini API integration
│   ├── huggingFaceService.ts    # Hugging Face API integration
│   └── defectDetectionService.ts # Main orchestration service
│
├── components/
│   ├── ImageUpload.tsx          # Upload & trigger analysis
│   └── InspectionHistory.tsx    # Display results
│
└── pages/
    ├── Dashboard.tsx            # Main interface
    └── SystemStatus.tsx         # Configuration checker
```

---

## Error Handling

### Gemini API Errors
```typescript
try {
  const result = await classifyDefectWithGemini(image);
} catch (error) {
  // Show error to user
  // Log for debugging
  // Don't proceed to Stage 2
}
```

### Hugging Face Errors
```typescript
try {
  const detections = await analyzeWithHuggingFace(image, category);
} catch (error) {
  console.warn('HF failed, falling back to Gemini');
  // Automatically try Gemini instead
  const analysis = await analyzeDefectWithGemini(image, category);
}
```

---

## Performance Considerations

### Gemini API
- **Latency:** 1-3 seconds per request
- **Rate limit:** 60 requests/minute (free tier)
- **Cost:** Free for development

### Hugging Face API
- **First request:** 20-30 seconds (model loading)
- **Subsequent:** 2-5 seconds
- **Rate limit:** Depends on account tier
- **Cost:** Free tier available

### Optimization strategies
1. Show loading states with descriptive text
2. Implement proper error handling
3. Cache results in database
4. Display previous results instantly
5. Consider batch processing for multiple images

---

## Testing the System

### 1. Check Configuration
Visit `/status` page to verify:
- Gemini API key is configured
- HF API keys status
- Test Gemini connection

### 2. Test Each Category
Upload sample images for:
- Surface scratches (metal/wood)
- Concrete cracks
- Textile defects
- PCB issues
- Glass defects

### 3. Verify Fallback
Test with and without HF API keys to ensure fallback works

### 4. Check Results
Verify in inspection history:
- Correct category classification
- Reasonable confidence scores
- Proper severity levels
- Detailed analysis present
- Recommendations make sense

---

## Future Enhancements

1. **Custom model training**
   - Fine-tune models on specific datasets
   - Improve accuracy for specific industries

2. **Real-time detection**
   - Video stream analysis
   - Live camera feed processing

3. **Batch processing**
   - Upload multiple images at once
   - Parallel processing

4. **Advanced analytics**
   - Trend analysis over time
   - Defect pattern recognition
   - Predictive maintenance

5. **Export capabilities**
   - PDF reports
   - CSV exports
   - API endpoints for integration

---

## Troubleshooting

### "Classification taking too long"
- Check Gemini API status
- Verify internet connection
- Check rate limits

### "HF model always timing out"
- Normal on first request
- Wait for model to warm up
- Falls back to Gemini automatically

### "Wrong category detected"
- Gemini confidence might be low
- Image quality might be poor
- Consider manual category selection feature

### "No recommendations shown"
- Check if detailed analysis ran
- Verify analysis_result in database
- May be using HF (which doesn't provide recommendations)

---

## Support & Documentation

- **API Configuration:** See `API_CONFIGURATION.md`
- **README:** See `README.md`
- **System Status:** Visit `/status` in the app
- **Database Schema:** Check Supabase dashboard
