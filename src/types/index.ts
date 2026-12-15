export type ToolCategory = 'all' | 'video' | 'audio' | 'image' | 'pdf' | 'office' | 'ai';

export interface ToolItem {
  id: string;
  engineId?: string;
  presetParams?: Record<string, string | number | boolean>;
  title: string;
  description: string;
  category: 'video' | 'audio' | 'image' | 'pdf' | 'office' | 'ai';
  icon: string;
  badge?: string;
  isAi?: boolean;
  popular?: boolean;
  acceptedMimeTypes: string;
  acceptedExtensions: string[];
}

export interface ProcessingState {
  isProcessing: boolean;
  progress: number;
  statusText: string;
  error?: string | null;
  resultUrl?: string | null;
  resultFilename?: string | null;
  resultSize?: number | null;
  originalSize?: number | null;
}
