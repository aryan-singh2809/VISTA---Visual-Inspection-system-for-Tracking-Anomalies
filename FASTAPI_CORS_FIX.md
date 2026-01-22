# FastAPI CORS Issue Fix

## Problem
Your FastAPI endpoint hosted on Hugging Face Spaces was causing CORS errors when called from localhost because:
1. The endpoint URL was not recognized as "local"
2. Direct calls from browser to HF Spaces are blocked by CORS policy
3. The error: `Access-Control-Allow-Origin header is present on the requested resource`

## Solution
We're now using the **Supabase Edge Function as a proxy** to avoid CORS issues.

### What Changed:

#### 1. Environment Variables (`.env`)
```env
# The actual FastAPI endpoint on Hugging Face Spaces
VITE_HF_CRACK_CONCRETE_ENDPOINT="https://huggingface.co/spaces/nexus-neon/road_crack/api/v1/predict"

# The Supabase proxy endpoint (no CORS issues)
VITE_HF_CRACK_CONCRETE_KEY="https://sfvqzsxkgbqdptdwobau.supabase.co/functions/v1/crack-detection-proxy"
```

#### 2. Service Updates
- **`huggingFaceService.ts`**: Updated to use proxy with actual API URL
- **`analyzeCrackWithGradio()`**: Now accepts both proxy URL and actual API URL
- **`analyzeWithHuggingFace()`**: Removed local endpoint check, always uses proxy for crack_concrete
- **`getCrackDetectionWithImages()`**: Always uses proxy endpoint

#### 3. Proxy Flow
```
Your App (localhost:8080)
    ↓
Supabase Edge Function (proxy)
    ↓
FastAPI on HF Spaces
    ↓
Response back through proxy
    ↓
Your App receives data
```

### API Request Format
The proxy forwards this JSON to your FastAPI:
```json
{
  "image_base64": "base64_string_without_prefix",
  "threshold": 0.5,
  "apply_postprocessing": true,
  "apiUrl": "https://huggingface.co/spaces/nexus-neon/road_crack/api/v1/predict"
}
```

### Expected Response
Your FastAPI should return:
```json
{
  "prediction_message": "Prediction successful",
  "processed_image_base64": "base64_string",
  "mask_base64": "base64_string",
  "crack_percentage": 15.5
}
```

## Testing
1. Make sure your Supabase Edge Function is deployed:
   ```bash
   supabase functions deploy crack-detection-proxy
   ```

2. Restart your dev server to pick up the new env variables:
   ```bash
   npm run dev
   ```

3. Upload a concrete image to test crack detection

## Troubleshooting

### If proxy fails:
- Check Supabase function logs: `supabase functions logs crack-detection-proxy`
- Verify the function is deployed: `supabase functions list`

### If FastAPI fails:
- Ensure your HF Space is running
- Check the actual API URL is correct
- Verify your FastAPI accepts the exact JSON format shown above

### Alternative: Add CORS to FastAPI
If you prefer not to use the proxy, add this to your FastAPI:
```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Or ["http://localhost:8080"]
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

Then update `.env`:
```env
VITE_HF_CRACK_CONCRETE_KEY="https://huggingface.co/spaces/nexus-neon/road_crack/api/v1/predict"
```

And remove the proxy logic from the code.

## FastAPI Payload Size Limit

If you're still getting "413 request entity too large" errors, you need to increase the payload limit in your FastAPI:

### For Gradio/HuggingFace Spaces:
Add this to your `app.py` or main file:

```python
import gradio as gr

# Increase the max file size (in bytes, this is 10MB)
app = gr.Interface(
    fn=your_function,
    inputs=gr.Image(type="filepath"),
    outputs=[gr.Image(), gr.Image()],
)

# If using Blocks
with gr.Blocks() as app:
    # Your code here
    pass

# Launch with increased payload size
app.launch(
    max_file_size="10mb",  # Increase from default 2MB
)
```

### For Plain FastAPI:
```python
from fastapi import FastAPI, Request
from starlette.middleware.base import BaseHTTPMiddleware

app = FastAPI()

# Increase payload size limit to 10MB
@app.middleware("http")
async def limit_upload_size(request: Request, call_next):
    # Allow larger payloads
    request._body = await request.body()
    response = await call_next(request)
    return response

# Or use uvicorn with --limit-max-requests
# uvicorn main:app --limit-max-requests 10000000
```

### Current Compression Settings:
- Images > 150KB are compressed
- First compression: 800px width, 70% quality
- Second compression (if needed): 640px width, 60% quality
- Target: < 150KB for Hugging Face Spaces compatibility
