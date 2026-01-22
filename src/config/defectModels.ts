// Configuration for 5 different defect detection models
export interface DefectModelConfig {
  category: string;
  huggingFaceApiKey?: string;
  modelEndpoint?: string;
  modelName: string;
  description: string;
}

export const DEFECT_MODELS: Record<string, DefectModelConfig> = {
  surface_scratch: {
    category: "surface_scratch",
    huggingFaceApiKey: import.meta.env.VITE_HF_SURFACE_SCRATCH_KEY || import.meta.env.VITE_HUGGINGFACE_API_TOKEN,
    modelEndpoint: "https://api-inference.huggingface.co/models/facebook/detr-resnet-50",
    modelName: "Surface Scratch Detection",
    description: "Detects scratches on metal, wood, or plastic surfaces"
  },
  crack_concrete: {
    category: "crack_concrete",
    huggingFaceApiKey: import.meta.env.VITE_HF_CRACK_CONCRETE_KEY || import.meta.env.VITE_HUGGINGFACE_API_TOKEN,
    // Use the proxy endpoint (Supabase Edge Function) to avoid CORS issues
    modelEndpoint: import.meta.env.VITE_HF_CRACK_CONCRETE_KEY || "https://api-inference.huggingface.co/models/facebook/detr-resnet-50",
    modelName: "Concrete Crack Detection",
    description: "Identifies cracks in concrete structures"
  },
  textile_fabric: {
    category: "textile_fabric",
    huggingFaceApiKey: import.meta.env.VITE_HF_TEXTILE_FABRIC_KEY || import.meta.env.VITE_HUGGINGFACE_API_TOKEN,
    modelEndpoint: "https://api-inference.huggingface.co/models/facebook/detr-resnet-50",
    modelName: "Textile Defect Detection",
    description: "Finds defects in fabric and textile materials"
  },
  pcb_board: {
    category: "pcb_board",
    huggingFaceApiKey: import.meta.env.VITE_HF_PCB_BOARD_KEY || import.meta.env.VITE_HUGGINGFACE_API_TOKEN,
    modelEndpoint: "https://api-inference.huggingface.co/models/facebook/detr-resnet-50",
    modelName: "PCB Defect Detection",
    description: "Detects issues on printed circuit boards"
  },
  glass_bottle: {
    category: "glass_bottle",
    huggingFaceApiKey: import.meta.env.VITE_HF_GLASS_BOTTLE_KEY || import.meta.env.VITE_HUGGINGFACE_API_TOKEN,
    modelEndpoint: "https://api-inference.huggingface.co/models/facebook/detr-resnet-50",
    modelName: "Glass Defect Detection",
    description: "Identifies defects in glass products"
  }
};

export const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
