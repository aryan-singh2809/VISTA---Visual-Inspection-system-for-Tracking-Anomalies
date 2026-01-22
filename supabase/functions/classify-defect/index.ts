import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { imageUrl, inspectionId } = await req.json();
    console.log('Classifying image:', imageUrl, 'for inspection:', inspectionId);

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Update status to classifying
    await supabase
      .from('inspections')
      .update({ status: 'classifying' })
      .eq('id', inspectionId);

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
- description: brief description of what you see

Only respond with valid JSON, no other text.`;

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: [
              { type: 'text', text: 'Analyze this image and classify the defect type.' },
              { type: 'image_url', image_url: { url: imageUrl } }
            ]
          }
        ],
        max_tokens: 500,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI Gateway error:', response.status, errorText);
      
      if (response.status === 429) {
        throw new Error('Rate limit exceeded. Please try again later.');
      }
      if (response.status === 402) {
        throw new Error('Payment required. Please add credits to your Lovable AI workspace.');
      }
      throw new Error(`AI Gateway error: ${response.status}`);
    }

    const data = await response.json();
    const aiResponse = data.choices[0].message.content;
    console.log('AI Response:', aiResponse);

    // Parse the JSON response
    const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Invalid AI response format');
    }

    const classification = JSON.parse(jsonMatch[0]);

    // Update inspection with classification results
    const { error: updateError } = await supabase
      .from('inspections')
      .update({
        status: 'completed',
        category: classification.category,
        confidence_score: classification.confidence,
        defects_detected: classification.defects_count || 0,
        severity_level: classification.severity,
        analysis_result: classification,
        completed_at: new Date().toISOString(),
      })
      .eq('id', inspectionId);

    if (updateError) {
      console.error('Error updating inspection:', updateError);
      throw updateError;
    }

    return new Response(
      JSON.stringify({ 
        success: true,
        classification 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200
      }
    );

  } catch (error) {
    console.error('Error in classify-defect:', error);
    
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500
      }
    );
  }
});