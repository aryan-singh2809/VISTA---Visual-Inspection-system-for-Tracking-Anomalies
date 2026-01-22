import { useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "./ui/button";
import { Upload, X, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { detectDefects } from "@/services/defectDetectionService";

interface ImageUploadProps {
  userId: string;
  onComplete: () => void;
  onCancel: () => void;
}

const ImageUpload = ({ userId, onComplete, onCancel }: ImageUploadProps) => {
  const [uploading, setUploading] = useState(false);
  const [analyzingStep, setAnalyzingStep] = useState<string>('');
  const [preview, setPreview] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        toast({
          variant: "destructive",
          title: "Invalid file",
          description: "Please select an image file",
        });
        return;
      }

      setSelectedFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile || !preview) return;

    setUploading(true);
    try {
      // Step 1: Detect and analyze defects
      setAnalyzingStep('Classifying defect type...');
      const detectionResult = await detectDefects(preview);
      
      setAnalyzingStep('Analyzing defects...');
      
      // Step 2: Create inspection record with results
      const { data: inspection, error: insertError } = await supabase
        .from('inspections')
        .insert({
          user_id: userId,
          image_url: preview,
          status: 'completed',
          category: detectionResult.classification.category,
          confidence_score: detectionResult.classification.confidence,
          defects_detected: detectionResult.classification.defects_count,
          severity_level: detectionResult.classification.severity,
          analysis_result: {
            classification: detectionResult.classification,
            detailedAnalysis: detectionResult.detailedAnalysis,
            huggingFaceDetections: detectionResult.huggingFaceDetections,
            crackDetectionImages: detectionResult.crackDetectionImages, // Include crack detection images
            analysisMethod: detectionResult.analysisMethod,
            modelUsed: detectionResult.modelUsed,
            timestamp: detectionResult.timestamp,
          } as any,
          completed_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (insertError) throw insertError;

      toast({
        title: "Success!",
        description: `Detected ${detectionResult.classification.category.replace('_', ' ')} with ${detectionResult.classification.confidence.toFixed(1)}% confidence`,
      });

      onComplete();
    } catch (error: any) {
      console.error('Upload error:', error);
      toast({
        variant: "destructive",
        title: "Analysis failed",
        description: error.message || "Failed to process image",
      });
    } finally {
      setUploading(false);
      setAnalyzingStep('');
    }
  };

  const clearPreview = () => {
    setPreview(null);
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelect}
        className="hidden"
        id="image-upload"
      />

      {!preview ? (
        <label
          htmlFor="image-upload"
          className="flex flex-col items-center justify-center w-full h-64 border-2 border-dashed rounded-lg cursor-pointer hover:bg-muted/50 transition-colors"
        >
          <div className="flex flex-col items-center justify-center pt-5 pb-6">
            <Upload className="w-12 h-12 mb-3 text-muted-foreground" />
            <p className="mb-2 text-sm text-muted-foreground">
              <span className="font-semibold">Click to upload</span> or drag and drop
            </p>
            <p className="text-xs text-muted-foreground">PNG, JPG, WEBP (MAX. 10MB)</p>
          </div>
        </label>
      ) : (
        <div className="relative">
          <img
            src={preview}
            alt="Preview"
            className="w-full h-64 object-contain rounded-lg border"
          />
          <Button
            onClick={clearPreview}
            variant="destructive"
            size="icon"
            className="absolute top-2 right-2"
            disabled={uploading}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      )}

      <div className="flex gap-2">
        <Button
          onClick={handleUpload}
          disabled={!selectedFile || uploading}
          className="flex-1"
        >
          {uploading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              {analyzingStep || 'Analyzing...'}
            </>
          ) : (
            'Analyze Image'
          )}
        </Button>
        <Button onClick={onCancel} variant="outline" disabled={uploading}>
          Cancel
        </Button>
      </div>
    </div>
  );
};

export default ImageUpload;