
export interface VideoGenerationState {
  isGenerating: boolean;
  status: string;
  error: string | null;
  videoUrl: string | null;
  operationId: string | null;
}

export enum AspectRatio {
  LANDSCAPE = '16:9',
  PORTRAIT = '9:16'
}

export interface ImagePreview {
  file: File;
  previewUrl: string;
}

// Define the expected AIStudio interface for compatibility
export interface AIStudio {
  hasSelectedApiKey: () => Promise<boolean>;
  openSelectKey: () => Promise<void>;
}

declare global {
  interface Window {
    // Ensuring identical modifiers and type name with the environment's internal definition
    aistudio: AIStudio;
  }
}
