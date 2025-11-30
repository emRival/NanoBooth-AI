import React, { useState } from 'react';
import CameraView from './components/CameraView';
import EditorView from './components/EditorView';
import LayoutSelector from './components/LayoutSelector';
import InspirationModal from './components/InspirationModal';
import GalleryView from './components/GalleryView';
import { AppMode, LayoutType, CapturedShot } from './types';
import { Camera, Sparkles, Images } from 'lucide-react';

const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>(AppMode.LAYOUT_SELECT);
  const [layoutType, setLayoutType] = useState<LayoutType>('single');
  const [capturedShots, setCapturedShots] = useState<CapturedShot[]>([]);
  const [isInspirationOpen, setIsInspirationOpen] = useState(false);

  const handleLayoutSelect = (type: LayoutType) => {
    setLayoutType(type);
    setMode(AppMode.CAPTURE);
  };

  const handleCapture = (shots: CapturedShot[]) => {
    setCapturedShots(shots);
    setMode(AppMode.EDIT);
  };

  const handleBackToLayout = () => {
    setCapturedShots([]);
    setMode(AppMode.LAYOUT_SELECT);
  };

  const handleBackToCamera = () => {
    setCapturedShots([]);
    setMode(AppMode.CAPTURE); 
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-950 text-slate-100">
      {/* Mobile-friendly container */}
      <div className="flex-1 flex flex-col max-w-7xl mx-auto w-full h-full p-0 sm:p-4 gap-4">
        
        {/* Header */}
        {(mode === AppMode.LAYOUT_SELECT || mode === AppMode.CAPTURE) && (
           <header className="flex items-center justify-between px-4 py-2 sm:px-0">
             <div className="flex items-center gap-3">
               <div className="bg-amber-500 p-2 rounded-lg">
                 <Camera className="text-slate-900" size={24} />
               </div>
               <div>
                 <h1 className="text-xl font-bold tracking-tight font-['Playfair_Display'] italic">NanoBooth AI</h1>
                 <div className="flex items-center gap-1 text-xs text-slate-400 font-['Space_Mono']">
                   <Sparkles size={10} className="text-amber-400" />
                   <span>Powered by Gemini</span>
                 </div>
               </div>
             </div>
             
             {/* Gallery Button */}
             {mode === AppMode.LAYOUT_SELECT && (
               <button 
                 onClick={() => setMode(AppMode.GALLERY)}
                 className="flex items-center gap-2 px-4 py-2 bg-slate-800 rounded-lg hover:bg-slate-700 transition border border-slate-700 text-xs uppercase tracking-wider font-['Space_Mono']"
               >
                 <Images size={18} className="text-blue-400" />
                 <span>Gallery</span>
               </button>
             )}
           </header>
        )}

        {/* Main Interface */}
        <main className="flex-1 relative overflow-hidden bg-slate-900 rounded-none sm:rounded-2xl border-0 sm:border border-slate-800 shadow-2xl">
          {mode === AppMode.LAYOUT_SELECT && (
            <LayoutSelector onSelect={handleLayoutSelect} />
          )}

          {mode === AppMode.CAPTURE && (
            <CameraView 
              layoutType={layoutType}
              onCapture={handleCapture} 
              onOpenInspiration={() => setIsInspirationOpen(true)}
              onBack={handleBackToLayout}
            />
          )}

          {mode === AppMode.EDIT && capturedShots.length > 0 && (
            <EditorView 
              originalImages={capturedShots}
              layoutType={layoutType}
              onBack={handleBackToCamera} 
            />
          )}

          {mode === AppMode.GALLERY && (
            <GalleryView onBack={() => setMode(AppMode.LAYOUT_SELECT)} />
          )}
        </main>
      </div>
      
      {/* Footer */}
      <footer className="py-2 text-center text-[10px] text-slate-600 font-['Space_Mono']">
        Google GenAI Hackathon Demo • Gemini 2.5 Flash Image
      </footer>

      <InspirationModal 
        isOpen={isInspirationOpen} 
        onClose={() => setIsInspirationOpen(false)} 
      />
    </div>
  );
};

export default App;