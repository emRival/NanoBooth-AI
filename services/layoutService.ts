import { LayoutType, CapturedShot } from "../types";

export interface FilterConfig {
  brightness: number;
  contrast: number;
  saturation: number;
}

// Layout Constants
const GAP = 40;
const PADDING = 80;
const BOTTOM_LABEL_HEIGHT = 160;

const drawWatermark = (ctx: CanvasRenderingContext2D, width: number, height: number, bottomPadding: number) => {
  const centerX = width / 2;
  const footerCenterY = height - (bottomPadding / 2);

  ctx.save();
  
  // High Contrast Watermark (White Text with Thick Black Outline)
  // This ensures visibility on both light (default) and dark (AI generated) backgrounds.
  
  ctx.shadowColor = "rgba(0,0,0,0.3)";
  ctx.shadowBlur = 4;
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 2;

  // 1. Main Logo
  ctx.font = "800 60px 'Playfair Display', serif"; 
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  
  // Thick Black Stroke (Background)
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = 8;
  ctx.strokeText("NanoBooth AI", centerX, footerCenterY - 20);
  
  // White Fill (Foreground)
  ctx.fillStyle = "#ffffff";
  ctx.fillText("NanoBooth AI", centerX, footerCenterY - 20);

  // 2. Date
  const dateStr = new Date().toLocaleDateString('en-US', { 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  }).toUpperCase();

  ctx.font = "700 24px 'Space Mono', monospace"; 
  ctx.letterSpacing = "4px";
  
  // Thick Black Stroke
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = 4;
  ctx.strokeText(dateStr, centerX, footerCenterY + 30);
  
  // White Fill
  ctx.fillStyle = "#ffffff";
  ctx.fillText(dateStr, centerX, footerCenterY + 30);
  
  ctx.restore();
};

export const getCanvasDimensions = (type: LayoutType, imgW: number, imgH: number) => {
  let cols = 1;
  let rows = 1;

  switch (type) {
    case 'single': cols = 1; rows = 1; break;
    case 'strip-3': cols = 1; rows = 3; break;
    case 'strip-4': cols = 1; rows = 4; break;
    case 'grid-4': cols = 2; rows = 2; break;
    case 'grid-6': cols = 2; rows = 3; break;
    default: cols = 1; rows = 1;
  }

  const width = (cols * imgW) + ((cols - 1) * GAP) + (PADDING * 2);
  const height = (rows * imgH) + ((rows - 1) * GAP) + (PADDING * 2) + BOTTOM_LABEL_HEIGHT;
  
  return { width, height };
};

export const getLayoutCoordinates = (
    type: LayoutType,
    imgW: number,
    imgH: number
  ): { x: number, y: number, w: number, h: number }[] => {
    
    let cols = 1;
    let rows = 1;
  
    switch (type) {
      case 'single': cols = 1; rows = 1; break;
      case 'strip-3': cols = 1; rows = 3; break;
      case 'strip-4': cols = 1; rows = 4; break;
      case 'grid-4': cols = 2; rows = 2; break;
      case 'grid-6': cols = 2; rows = 3; break;
      default: cols = 1; rows = 1;
    }
  
    const coords: { x: number, y: number, w: number, h: number }[] = [];
  
    for (let i = 0; i < cols * rows; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
  
        const x = PADDING + (col * (imgW + GAP));
        const y = PADDING + (row * (imgH + GAP));
        
        coords.push({ x, y, w: imgW, h: imgH });
    }
    
    return coords;
};

export const generatePhotoStrip = async (
  shots: CapturedShot[],
  type: LayoutType,
  filters: FilterConfig = { brightness: 100, contrast: 100, saturation: 100 },
  withWatermark: boolean = true
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    if (!ctx) {
      reject(new Error("Could not create canvas context"));
      return;
    }

    if (shots.length === 0) {
        reject(new Error("No images"));
        return;
    }

    // Load static preview images
    const loadedImages = shots.map(shot => {
      const img = new Image();
      img.src = shot.preview;
      return img;
    });

    Promise.all(loadedImages.map(img => new Promise(r => img.onload = r))).then(() => {
      
      const imgW = loadedImages[0].width;
      const imgH = loadedImages[0].height;

      const { width: canvasWidth, height: canvasHeight } = getCanvasDimensions(type, imgW, imgH);

      canvas.width = canvasWidth;
      canvas.height = canvasHeight;

      // Draw Background (White Paper style default)
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);

      // Save context state before applying filters
      ctx.save();
      
      if (filters.brightness !== 100 || filters.contrast !== 100 || filters.saturation !== 100) {
        ctx.filter = `brightness(${filters.brightness}%) contrast(${filters.contrast}%) saturate(${filters.saturation}%)`;
      }

      const coords = getLayoutCoordinates(type, imgW, imgH);

      // Draw Photos
      loadedImages.forEach((img, index) => {
        if (index >= coords.length) return;
        const { x, y, w, h } = coords[index];
        ctx.drawImage(img, x, y, w, h);
      });

      ctx.restore();

      // Draw Adaptive Watermark only if requested
      if (withWatermark) {
        drawWatermark(ctx, canvasWidth, canvasHeight, BOTTOM_LABEL_HEIGHT);
      }

      resolve(canvas.toDataURL('image/png'));
    }).catch(reject);
  });
};

export const stampWatermark = (base64Image: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.src = base64Image;
    img.onload = () => {
       const canvas = document.createElement('canvas');
       canvas.width = img.width;
       canvas.height = img.height;
       const ctx = canvas.getContext('2d');
       if (!ctx) {
         resolve(base64Image); 
         return;
       }
       
       // Draw the image
       ctx.drawImage(img, 0, 0);
       
       // Note: We use the same constant height assumption as generation
       const BOTTOM_LABEL_HEIGHT = 160; 
       drawWatermark(ctx, canvas.width, canvas.height, BOTTOM_LABEL_HEIGHT);
       
       resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = (e) => reject(e);
  });
};