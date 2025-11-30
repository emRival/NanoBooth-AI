import React, { useState, useEffect } from 'react';
import { generateImageEdit, EditMode } from '../services/geminiService';
import { saveImageToGallery } from '../services/storageService';
import { generatePhotoStrip, stampWatermark, getLayoutCoordinates, getCanvasDimensions } from '../services/layoutService';
import { LayoutType, CapturedShot } from '../types';
import { ArrowLeft, Wand2, Download, Send, RotateCcw, Save, Loader2, RefreshCw, Dice5, Crown, Film } from 'lucide-react';

// Declare gifshot for TypeScript since we loaded it via CDN
declare const gifshot: any;

interface EditorViewProps {
  originalImages: CapturedShot[]; 
  layoutType: LayoutType;
  onBack: () => void;
}

const TEMPLATES = [
  {
    id: 'cute',
    label: 'Cute Aesthetic',
    prompt: "Add a pastel colored background pattern (pink or blue checkerboard). Add cute stickers like ribbons, cherries, bunnies, and sparkles on the frame. Keep the photos clean.",
    color: 'bg-pink-500 hover:bg-pink-600'
  },
  {
    id: 'retro',
    label: 'Retro Film',
    prompt: "Make the frame look like an old vintage film strip. Add some film grain texture to the border, maybe a date stamp in orange digital font. Do not alter the faces.",
    color: 'bg-orange-600 hover:bg-orange-700'
  },
  {
    id: 'neon',
    label: 'Cyber Neon',
    prompt: "Turn the white background into a dark slate color with glowing neon geometric shapes (triangles, circles) in cyan and magenta around the photos. Cyberpunk style frame.",
    color: 'bg-cyan-600 hover:bg-cyan-700'
  }
];

const SHUFFLE_PROMPTS = [
  "Y2K Aesthetic with butterfly clips and holographic textures",
  "Vintage 1800s Wanted Poster style sepia tone",
  "8-bit Pixel Art video game interface frame",
  "Underwater theme with bubbles and coral borders",
  "Comic book page style with speech bubbles and halftone dots",
  "Elegant Royal Gold frame with velvet texture",
  "Outer Space theme with stars, planets and astronauts",
  "Graffiti Street Art style on a concrete wall background",
  "Polaroid collage scattered on a wooden table",
  "Vaporwave with greek statues and glitch effects"
];

const MAGIC_PROPS = [
  { label: 'Sunglasses', prompt: 'Add cool black sunglasses to everyone in the photo.' },
  { label: 'Party Hats', prompt: 'Add colorful birthday party hats to everyone.' },
  { label: 'Cat Ears', prompt: 'Add cute fluffy cat ears to everyone.' },
  { label: 'Moustaches', prompt: 'Add funny fake moustaches to everyone.' },
];

const EditorView: React.FC<EditorViewProps> = ({ originalImages, layoutType, onBack }) => {
  // Base State (Display)
  const [baseStrip, setBaseStrip] = useState<string | null>(null); // With Watermark
  // Base State (Clean Input)
  const [cleanBaseStrip, setCleanBaseStrip] = useState<string | null>(null); // Without Watermark
  
  // AI Layer State
  const [aiGeneratedImage, setAiGeneratedImage] = useState<string | null>(null); // Display (Stamped)
  const [cleanAiImage, setCleanAiImage] = useState<string | null>(null); // Clean AI output (Unstamped) for mix mode
  
  // History now needs to track both clean and stamped versions to support mix/undo correctly
  const [history, setHistory] = useState<{ stamped: string; clean: string }[]>([]);
  
  // UI State
  const [activeTab, setActiveTab] = useState<'design' | 'adjust'>('design');
  const [designMode, setDesignMode] = useState<'frame' | 'mix'>('frame');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isGifProcessing, setIsGifProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiMessage, setAiMessage] = useState<string | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [prompt, setPrompt] = useState('');

  // Filter States
  const [filters, setFilters] = useState({
    brightness: 100,
    contrast: 100,
    saturation: 100
  });

  // Re-generate the base strip whenever filters change
  useEffect(() => {
    let isMounted = true;
    const generate = async () => {
        try {
            // Generate both Clean (for AI input) and Stamped (for Display)
            const [clean, stamped] = await Promise.all([
                generatePhotoStrip(originalImages, layoutType, filters, false),
                generatePhotoStrip(originalImages, layoutType, filters, true)
            ]);
            
            if (isMounted) {
                setCleanBaseStrip(clean);
                setBaseStrip(stamped);
            }
        } catch (e) {
            console.error("Failed to generate strip", e);
        }
    };
    generate();
    return () => { isMounted = false; };
  }, [originalImages, layoutType, filters]);

  const handleFilterChange = (key: keyof typeof filters, value: number) => {
    if (aiGeneratedImage) {
        if (confirm("Adjusting photos will reset your AI frame design. Continue?")) {
            setAiGeneratedImage(null);
            setCleanAiImage(null);
            setHistory([]);
            setFilters(prev => ({ ...prev, [key]: value }));
        }
    } else {
        setFilters(prev => ({ ...prev, [key]: value }));
    }
  };

  const handleAiEdit = async (promptText: string, mode: EditMode = 'frame') => {
    // Need clean sources to avoid double watermarks
    if (isProcessing || !cleanBaseStrip) return;

    setIsProcessing(true);
    setError(null);
    setAiMessage(null);

    // DETERMINE SOURCE IMAGE
    // If 'mix' mode (Magic Props), we prefer the last CLEAN AI output to layer on top.
    // If 'frame' mode, we reset to the clean base strip to draw a new frame.
    let sourceImage = cleanBaseStrip;

    if (mode === 'mix' && cleanAiImage) {
        sourceImage = cleanAiImage;
    } 
    // If we are in 'mix' mode but have no AI image yet, we start from base.
    // If we are in 'frame' mode, we always start from base (replacing previous frame).

    try {
      const { imageUrl, text } = await generateImageEdit(sourceImage, promptText, mode);

      if (imageUrl) {
        // 1. imageUrl is the "Clean" output from AI (no watermark ghosting)
        // 2. Stamp it for display
        const stampedImage = await stampWatermark(imageUrl);
        
        // 3. Save to history
        setHistory(prev => [...prev, { clean: imageUrl, stamped: stampedImage }]);
        
        // 4. Update Current State
        setCleanAiImage(imageUrl);
        setAiGeneratedImage(stampedImage);
        
        setPrompt(''); 
        setIsSaved(false); 
      }
      
      if (text) setAiMessage(text);
      if (!imageUrl && !text) {
          setError("The AI processed your request but didn't return an image. Try a different prompt.");
      }
    } catch (err) {
      console.error(err);
      setError("Failed to edit image. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleShuffle = () => {
    const randomPrompt = SHUFFLE_PROMPTS[Math.floor(Math.random() * SHUFFLE_PROMPTS.length)];
    handleAiEdit(randomPrompt, 'frame');
  };

  const handleUndo = () => {
    if (history.length > 0) {
      const newHistory = [...history];
      newHistory.pop(); // Remove current
      setHistory(newHistory);
      
      if (newHistory.length > 0) {
          const last = newHistory[newHistory.length - 1];
          setAiGeneratedImage(last.stamped);
          setCleanAiImage(last.clean);
      } else {
          setAiGeneratedImage(null);
          setCleanAiImage(null);
      }
      setIsSaved(false);
    }
  };

  const handleDownload = () => {
    const finalImage = aiGeneratedImage || baseStrip;
    if (!finalImage) return;
    
    const link = document.createElement('a');
    link.href = finalImage;
    link.download = `nanobooth-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadGif = async () => {
    if (isGifProcessing || originalImages.length === 0) return;
    setIsGifProcessing(true);

    try {
        const bgImageSrc = aiGeneratedImage || baseStrip;
        if (!bgImageSrc) throw new Error("No background image");

        // 1. Load Background Image
        const bgImg = new Image();
        bgImg.src = bgImageSrc;
        await new Promise(r => bgImg.onload = r);

        // 2. Load one preview to get raw dimensions
        const previewImg = new Image();
        previewImg.src = originalImages[0].preview;
        await new Promise(r => previewImg.onload = r);

        // 3. Get theoretical layout size (The size where coordinates match)
        const { width: layoutW, height: layoutH } = getCanvasDimensions(layoutType, previewImg.width, previewImg.height);

        // 4. Calculate Scale Factor (AI output might differ from theoretical size)
        const scaleX = bgImg.width / layoutW;
        const scaleY = bgImg.height / layoutH;

        // 5. Calculate coordinates based on layout
        const coords = getLayoutCoordinates(layoutType, previewImg.width, previewImg.height);

        // 6. Setup output dimensions
        const aspectRatio = bgImg.height / bgImg.width;
        let gifWidth = 400;
        let gifHeight = Math.round(gifWidth * aspectRatio);

        // Ensure even dimensions for stable GIF encoding
        if (gifWidth % 2 !== 0) gifWidth++;
        if (gifHeight % 2 !== 0) gifHeight++;

        const numFrames = originalImages[0].frames.length;
        const gifFrames: string[] = [];
        
        const canvas = document.createElement('canvas');
        canvas.width = bgImg.width;
        canvas.height = bgImg.height;
        const ctx = canvas.getContext('2d');
        if(!ctx) throw new Error("No context");

        for (let i = 0; i < numFrames; i++) {
            // Draw Background
            ctx.clearRect(0,0, canvas.width, canvas.height);
            ctx.drawImage(bgImg, 0, 0);

            // Overlay motion frames
            for (let shotIdx = 0; shotIdx < originalImages.length; shotIdx++) {
                const shot = originalImages[shotIdx];
                const frameData = shot.frames[i % shot.frames.length]; 
                
                const img = new Image();
                img.src = frameData;
                await new Promise(r => img.onload = r);

                if (coords[shotIdx]) {
                    const { x, y, w, h } = coords[shotIdx];
                    // Apply scale factors so images land exactly in the boxes, regardless of AI resize
                    ctx.drawImage(img, x * scaleX, y * scaleY, w * scaleX, h * scaleY);
                }
            }
            gifFrames.push(canvas.toDataURL('image/png', 0.8));
        }

        gifshot.createGIF({
            images: gifFrames,
            gifWidth: gifWidth,
            gifHeight: gifHeight,
            interval: 0.15,
            numFrames: numFrames,
        }, (obj: any) => {
            if (!obj.error) {
                const image = obj.image;
                const link = document.createElement('a');
                link.href = image;
                link.download = `nanobooth-motion-${Date.now()}.gif`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            } else {
                console.error(obj.errorMsg);
                setError("Failed to generate GIF.");
            }
            setIsGifProcessing(false);
        });

    } catch (err) {
        console.error(err);
        setError("Failed to create motion GIF");
        setIsGifProcessing(false);
    }
  };

  const handleSaveToGallery = async () => {
    if (isSaving || isSaved) return;
    const finalImage = aiGeneratedImage || baseStrip;
    if (!finalImage) return;

    setIsSaving(true);
    try {
      await saveImageToGallery(finalImage);
      setIsSaved(true);
    } catch (err) {
      console.error(err);
      setError("Failed to save to gallery.");
    } finally {
      setIsSaving(false);
    }
  };

  const currentDisplayImage = aiGeneratedImage || baseStrip;

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-900/50 backdrop-blur z-10 shrink-0">
        <button 
          onClick={onBack}
          className="flex items-center gap-2 text-slate-300 hover:text-white transition"
        >
          <ArrowLeft size={20} />
          <span className="hidden sm:inline">Back</span>
        </button>
        <div className="flex items-center gap-2">
            <h2 className="font-semibold text-lg bg-gradient-to-r from-amber-200 to-yellow-400 bg-clip-text text-transparent font-['Playfair_Display'] italic">
                Photo Editor
            </h2>
        </div>
        <div className="flex gap-2">
             {originalImages.length >= 1 && (
                <button 
                    onClick={handleDownloadGif}
                    disabled={isGifProcessing}
                    className="p-2 text-pink-400 hover:text-pink-300 transition relative"
                    title="Export Motion GIF"
                >
                    {isGifProcessing ? <Loader2 size={20} className="animate-spin" /> : <Film size={20} />}
                </button>
            )}
            <button 
                onClick={handleUndo}
                disabled={!aiGeneratedImage}
                className="p-2 text-slate-400 hover:text-white disabled:opacity-30 transition"
                title="Undo AI Edit"
            >
                <RotateCcw size={20} />
            </button>
            <button 
                onClick={handleSaveToGallery}
                disabled={isSaved || isSaving || !currentDisplayImage}
                className={`p-2 transition flex items-center gap-2 ${isSaved ? 'text-green-400' : 'text-slate-400 hover:text-white'}`}
                title="Save to Gallery"
            >
                {isSaving ? <Loader2 size={20} className="animate-spin" /> : <Save size={20} fill={isSaved ? "currentColor" : "none"} />}
            </button>
            <button 
                onClick={handleDownload}
                disabled={!currentDisplayImage}
                className="p-2 text-blue-400 hover:text-blue-300 transition"
                title="Download"
            >
                <Download size={20} />
            </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden relative">
        
        {/* Image Display */}
        <div className="flex-1 bg-black/50 p-4 flex items-center justify-center overflow-auto relative">
           <div className="relative shadow-2xl rounded-sm overflow-hidden w-full h-full flex items-center justify-center">
              {currentDisplayImage ? (
                  <img 
                    src={currentDisplayImage} 
                    alt="Booth Capture" 
                    className="max-h-full max-w-full object-contain mx-auto shadow-2xl"
                  />
              ) : (
                  <Loader2 className="animate-spin text-slate-500" />
              )}
              
              {isProcessing && (
                <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center text-white gap-4 z-20">
                  <div className="relative">
                    <div className="w-12 h-12 border-4 border-amber-500/30 border-t-amber-500 rounded-full animate-spin"></div>
                    <Wand2 size={20} className="absolute inset-0 m-auto text-amber-500 animate-pulse" />
                  </div>
                  <p className="font-medium animate-pulse font-['Space_Mono']">
                    {designMode === 'frame' ? "Designing Frame..." : "Applying Props..."}
                  </p>
                </div>
              )}
           </div>
        </div>

        {/* Controls Sidebar */}
        <div className="w-full md:w-80 bg-slate-900 border-t md:border-t-0 md:border-l border-slate-800 flex flex-col h-[45%] md:h-full shrink-0">
            
            {/* Tabs */}
            <div className="flex border-b border-slate-800 shrink-0">
               <button 
                 onClick={() => setActiveTab('design')}
                 className={`flex-1 py-3 text-sm font-bold uppercase tracking-wider font-['Space_Mono'] transition-colors ${activeTab === 'design' ? 'text-amber-400 border-b-2 border-amber-400' : 'text-slate-500 hover:text-slate-300'}`}
               >
                 Design
               </button>
               <button 
                 onClick={() => setActiveTab('adjust')}
                 className={`flex-1 py-3 text-sm font-bold uppercase tracking-wider font-['Space_Mono'] transition-colors ${activeTab === 'adjust' ? 'text-amber-400 border-b-2 border-amber-400' : 'text-slate-500 hover:text-slate-300'}`}
               >
                 Tools
               </button>
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
               
               {/* AI Message / Status */}
               {(aiMessage || error) && (
                   <div className={`p-3 rounded-lg text-xs shrink-0 ${error ? 'bg-red-900/20 text-red-200 border border-red-900' : 'bg-slate-800 text-slate-300 border border-slate-700'}`}>
                       {error || aiMessage}
                   </div>
               )}

               {activeTab === 'design' ? (
                 <>
                    {/* Design Mode Switcher */}
                    <div className="flex p-1 bg-slate-800 rounded-lg shrink-0">
                        <button 
                            onClick={() => setDesignMode('frame')}
                            className={`flex-1 py-1.5 px-2 rounded-md text-[10px] font-bold uppercase tracking-wide transition-all ${designMode === 'frame' ? 'bg-slate-700 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
                        >
                            Frame & Style
                        </button>
                        <button 
                            onClick={() => setDesignMode('mix')}
                            className={`flex-1 py-1.5 px-2 rounded-md text-[10px] font-bold uppercase tracking-wide transition-all ${designMode === 'mix' ? 'bg-amber-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
                        >
                            Magic Props
                        </button>
                    </div>

                    {designMode === 'frame' ? (
                        <>
                             {/* Theme Shuffle */}
                            <button
                                onClick={handleShuffle}
                                disabled={isProcessing}
                                className="flex items-center justify-center gap-2 p-3 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white font-bold hover:brightness-110 transition shadow-lg group"
                            >
                                <Dice5 size={20} className="group-hover:rotate-180 transition-transform duration-500" />
                                <span>Theme Shuffle</span>
                            </button>

                            <div className="grid grid-cols-1 gap-3">
                                {TEMPLATES.map((tmpl) => (
                                <button
                                    key={tmpl.id}
                                    onClick={() => handleAiEdit(tmpl.prompt, 'frame')}
                                    disabled={isProcessing}
                                    className={`
                                    relative group overflow-hidden rounded-xl p-4 text-left transition-all hover:scale-[1.02]
                                    ${tmpl.color} disabled:opacity-50 disabled:cursor-not-allowed
                                    `}
                                >
                                    <div className="absolute inset-0 bg-black/10 group-hover:bg-transparent transition-colors" />
                                    <span className="relative z-10 font-bold text-white shadow-sm font-['Playfair_Display'] italic text-lg">{tmpl.label}</span>
                                    <span className="absolute bottom-2 right-2 text-white/50 z-10">
                                    <Wand2 size={16} />
                                    </span>
                                </button>
                                ))}
                            </div>
                        </>
                    ) : (
                        <div className="space-y-3">
                             <p className="text-xs text-amber-300 bg-amber-900/20 border border-amber-900/50 p-2 rounded">
                                <Crown size={12} className="inline mr-1" />
                                <strong>Magic Props:</strong> AI will try to add items to the people. Results may vary!
                             </p>
                             <div className="grid grid-cols-2 gap-2">
                                {MAGIC_PROPS.map((prop) => (
                                    <button
                                        key={prop.label}
                                        onClick={() => handleAiEdit(prop.prompt, 'mix')}
                                        disabled={isProcessing}
                                        className="bg-slate-800 hover:bg-slate-700 border border-slate-700 p-3 rounded-lg text-xs font-bold text-center transition"
                                    >
                                        {prop.label}
                                    </button>
                                ))}
                             </div>
                        </div>
                    )}
                    
                    <div className="border-t border-slate-800 my-2" />

                    <div className="mt-auto">
                        <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider font-['Space_Mono'] mb-2">
                             {designMode === 'frame' ? "Custom Frame Prompt" : "Describe Prop"}
                        </h3>
                        <form onSubmit={(e) => { e.preventDefault(); if(prompt.trim()) handleAiEdit(prompt, designMode); }} className="relative">
                            <textarea
                                value={prompt}
                                onChange={(e) => setPrompt(e.target.value)}
                                placeholder={designMode === 'frame' ? "Describe your custom frame..." : "e.g. Add pixel sunglasses"}
                                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500/50 min-h-[80px] resize-none pr-12 font-['Inter']"
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                        e.preventDefault();
                                        if(prompt.trim()) handleAiEdit(prompt, designMode);
                                    }
                                }}
                            />
                            <button
                                type="submit"
                                disabled={!prompt.trim() || isProcessing}
                                className="absolute bottom-3 right-3 p-2 bg-amber-500 hover:bg-amber-600 text-slate-900 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                <Send size={16} />
                            </button>
                        </form>
                    </div>
                 </>
               ) : (
                 <div className="space-y-6 animate-fadeIn">
                    <div className="space-y-2">
                      <div className="flex justify-between text-xs font-bold text-slate-400 font-['Space_Mono']">
                        <span>Brightness</span>
                        <span>{filters.brightness}%</span>
                      </div>
                      <input 
                        type="range" 
                        min="50" 
                        max="150" 
                        value={filters.brightness} 
                        onChange={(e) => handleFilterChange('brightness', Number(e.target.value))}
                        className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-amber-500"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between text-xs font-bold text-slate-400 font-['Space_Mono']">
                        <span>Contrast</span>
                        <span>{filters.contrast}%</span>
                      </div>
                      <input 
                        type="range" 
                        min="50" 
                        max="150" 
                        value={filters.contrast} 
                        onChange={(e) => handleFilterChange('contrast', Number(e.target.value))}
                        className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-amber-500"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between text-xs font-bold text-slate-400 font-['Space_Mono']">
                        <span>Saturation</span>
                        <span>{filters.saturation}%</span>
                      </div>
                      <input 
                        type="range" 
                        min="0" 
                        max="200" 
                        value={filters.saturation} 
                        onChange={(e) => handleFilterChange('saturation', Number(e.target.value))}
                        className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-amber-500"
                      />
                    </div>

                    <div className="p-4 bg-slate-800/50 rounded-lg border border-slate-700 mt-4 flex items-start gap-3">
                      <RefreshCw size={16} className="mt-1 text-slate-500 shrink-0" />
                      <p className="text-xs text-slate-400">
                         These tools adjust the <strong className="text-slate-300">photos only</strong>. 
                         If you change them after designing a frame, the frame will reset so the lighting can be applied correctly.
                      </p>
                    </div>
                 </div>
               )}
            </div>
        </div>
      </div>
    </div>
  );
};

export default EditorView;