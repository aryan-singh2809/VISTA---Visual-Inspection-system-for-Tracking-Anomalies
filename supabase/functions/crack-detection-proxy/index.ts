import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { image_base64, threshold, apply_postprocessing, apiUrl } = await req.json();

    console.log('🔧 [Crack Detection Proxy] Received request');
    console.log('🔧 [Crack Detection Proxy] API URL:', apiUrl);
    console.log('🔧 [Crack Detection Proxy] Image size:', image_base64?.length || 0, 'characters');
    console.log('🔧 [Crack Detection Proxy] Threshold:', threshold);
    console.log('🔧 [Crack Detection Proxy] Apply postprocessing:', apply_postprocessing);

    if (!apiUrl) {
      throw new Error('API URL is required');
    }

    if (!image_base64) {
      throw new Error('Image base64 data is required');
    }

    // Convert base64 to blob for file upload
    console.log('🔧 [Crack Detection Proxy] Converting base64 to blob...');
    
    // Remove data URI prefix if present
    const base64Data = image_base64.replace(/^data:image\/[a-z]+;base64,/, '');
    
    // Decode base64 to binary
    const binaryString = atob(base64Data);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    
    // Create FormData for multipart/form-data upload
    const formData = new FormData();
    const blob = new Blob([bytes], { type: 'image/jpeg' });
    formData.append('file', blob, 'image.jpg');
    formData.append('threshold', String(threshold || 0.5));
    formData.append('apply_postprocessing', String(apply_postprocessing !== undefined ? apply_postprocessing : true));
    
    console.log('🔧 [Crack Detection Proxy] Sending multipart/form-data request...');

    // Forward the request to the FastAPI endpoint
    const response = await fetch(apiUrl, {
      method: 'POST',
      body: formData,
      // Don't set Content-Type header - let fetch set it with boundary
    });

    console.log('🔧 [Crack Detection Proxy] Response status:', response.status);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ [Crack Detection Proxy] API error:', response.status, errorText);
      throw new Error(`Crack detection API error: ${response.status} - ${errorText}`);
    }

    const result = await response.json();
    console.log('✅ [Crack Detection Proxy] Successfully received response');
    console.log('🔧 [Crack Detection Proxy] Response keys:', Object.keys(result));

    return new Response(
      JSON.stringify(result),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error) {
    console.error('❌ [Crack Detection Proxy] Error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    );
  }
});
