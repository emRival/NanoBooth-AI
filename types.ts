export interface CapturedImage {
  id: string;
  dataUrl: string; // Base64
  timestamp: number;
}

export interface CapturedShot {
  id: string;
  preview: string; // Main static image (Base64)
  frames: string[]; // Motion frames (Base64)
}

export type LayoutType = 'single' | 'strip-3' | 'strip-4' | 'grid-4' | 'grid-6';

export enum AppMode {
  LAYOUT_SELECT = 'LAYOUT_SELECT',
  CAPTURE = 'CAPTURE',
  EDIT = 'EDIT',
  GALLERY = 'GALLERY'
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  sources?: string[];
}