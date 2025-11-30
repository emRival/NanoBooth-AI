import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Camera, RefreshCw, Check, RotateCcw } from 'lucide-react';
import { LayoutType, CapturedShot } from '../types';

interface CameraViewProps {
  layoutType: LayoutType;
  onCapture: (shots: CapturedShot[]) => void;
  onOpenInspiration: () => void;
  onBack: () => void;
}

const CameraView: React.FC<CameraViewProps> = ({ layoutType, onCapture, onOpenInspiration, onBack }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // Rolling buffer to capture "before" motion
  const frameBuffer = useRef<string[]>([]);
  const bufferIntervalRef = useRef<number | null>(null);
  
  const [isStreaming, setIsStreaming] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [capturedShots, setCapturedShots] = useState<CapturedShot[]>([]);
  const [currentReviewShot, setCurrentReviewShot] = useState<CapturedShot | null>(null); 
  const [error, setError] = useState<string | null>(null);

  // Helper to determine total shots needed
  const getTotalShots = (type: LayoutType): number => {
    switch(type) {
      case 'single': return 1;
      case 'strip-3': return 3;
      case 'strip-4': return 4;
      case 'grid-4': return 4;
      case 'grid-6': return 6;
      default: return 1;
    }
  };

  const TOTAL_SHOTS = getTotalShots(layoutType);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: false,
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setIsStreaming(true);
        setError(null);
      }
    } catch (err) {
      setError("Unable to access camera. Please check permissions.");
      console.error(err);
    }
  };

  useEffect(() => {
    startCamera();
    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
      if (bufferIntervalRef.current) {
        window.clearInterval(bufferIntervalRef.current);
      }
    };
  }, []);

  const captureFrame = useCallback((): string | null => {
    if (videoRef.current && canvasRef.current) {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        // Ensure canvas matches video size
        if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth;
        if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight;
        
        const ctx = canvas.getContext('2d');
        if (ctx) {
          // Flip horizontally
          ctx.translate(canvas.width, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(video, 0, 0);
          // Reset transform for next draw
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          return canvas.toDataURL('image/png', 0.8); // Slightly compressed for performance
        }
      }
      return null;
  }, []);

  // Start rolling buffer when streaming starts
  useEffect(() => {
    if (isStreaming && !currentReviewShot && !bufferIntervalRef.current) {
      bufferIntervalRef.current = window.setInterval(() => {
        const frame = captureFrame();
        if (frame) {
          frameBuffer.current.push(frame);
          // Keep last 10 frames (~1.5 seconds at 150ms interval)
          if (frameBuffer.current.length > 10) {
            frameBuffer.current.shift();
          }
        }
      }, 150);
    } else if (currentReviewShot && bufferIntervalRef.current) {
      // Pause buffer when reviewing
      window.clearInterval(bufferIntervalRef.current);
      bufferIntervalRef.current = null;
    }

    return () => {
      if (bufferIntervalRef.current) {
        window.clearInterval(bufferIntervalRef.current);
        bufferIntervalRef.current = null;
      }
    };
  }, [isStreaming, currentReviewShot, captureFrame]);

  const triggerCaptureSequence = useCallback(() => {
    setCountdown(3);
  }, []);

  const handleCaptureSequence = useCallback(async () => {
    // 1. Capture the STATIC shot immediately (The "Snap")
    const staticShot = captureFrame();
    
    // 2. Get the motion frames (History + Current)
    // We take the buffered frames (past 1.5s) and maybe add the static shot as the last one
    let motionFrames = [...frameBuffer.current];
    if (staticShot) {
        motionFrames.push(staticShot);
    }

    // Ensure we have enough frames, if not, fill up a bit more (unlikely if buffer ran)
    if (motionFrames.length < 5 && staticShot) {
        for(let i=0; i<5; i++) motionFrames.push(staticShot);
    }

    // 3. Set Review State
    // Use the static shot as the main preview. If capturing failed, fall back to last buffered frame.
    const preview = staticShot || motionFrames[motionFrames.length - 1];
    
    if (preview) {
        setCurrentReviewShot({
            id: crypto.randomUUID(),
            preview: preview,
            frames: motionFrames
        });
    }
    
    // Clear buffer for next time
    frameBuffer.current = [];
  }, [captureFrame]);

  const handleKeepPhoto = async () => {
    if (!currentReviewShot) return;

    const newShots = [...capturedShots, currentReviewShot];
    setCapturedShots(newShots);
    setCurrentReviewShot(null);
    frameBuffer.current = []; // Reset buffer

    if (newShots.length === TOTAL_SHOTS) {
      onCapture(newShots);
    } else {
      setTimeout(() => {
        setCountdown(3);
      }, 500);
    }
  };

  const handleRetakePhoto = () => {
    setCurrentReviewShot(null);
    frameBuffer.current = []; // Reset buffer to start fresh
  };

  useEffect(() => {
    if (countdown === null) return;

    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }

    if (countdown === 0) {
      handleCaptureSequence();
      setCountdown(null);
    }
  }, [countdown, handleCaptureSequence]);

  const handleReset = () => {
    setCapturedShots([]);
    setCurrentReviewShot(null);
    setCountdown(null);
    frameBuffer.current = [];
  };

  const progress = (capturedShots.length / TOTAL_SHOTS) * 100;

  return (
    <div className="flex flex-col h-full w-full bg-black relative rounded-2xl overflow-hidden shadow-2xl border border-slate-800">
      <canvas ref={canvasRef} className="hidden" />

      {/* Top Bar info */}
      <div className="absolute top-0 left-0 right-0 z-20 p-4 flex justify-between items-start pointer-events-none">
         <div className="bg-black/50 backdrop-blur px-3 py-1 rounded-full text-white text-sm font-medium border border-white/10 font-['Space_Mono']">
            {capturedShots.length === TOTAL_SHOTS 
              ? "DONE" 
              : `${capturedShots.length + 1} / ${TOTAL_SHOTS}`}
         </div>
         <button 
           onClick={onBack}
           className="pointer-events-auto bg-black/50 backdrop-blur p-2 rounded-full text-white hover:bg-slate-800 transition border border-white/10"
         >
           <span className="sr-only">Exit</span>
           <span className="text-xs font-bold px-2 font-['Space_Mono']">EXIT</span>
         </button>
      </div>

      {/* Progress Bar */}
      <div className="absolute top-0 left-0 w-full h-1 bg-slate-800 z-30">
        <div 
          className="h-full bg-amber-500 transition-all duration-500 ease-out" 
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="relative flex-1 bg-slate-900 flex items-center justify-center overflow-hidden">
        {(!isStreaming) && !error && !currentReviewShot && (
            <div className="flex flex-col items-center gap-4 text-slate-500 animate-pulse z-40">
                <div className="w-10 h-10 border-4 border-amber-500/30 border-t-amber-500 rounded-full animate-spin"/>
                <p className="font-['Space_Mono'] text-xs uppercase tracking-widest">Initializing Camera...</p>
            </div>
        )}
        
        {error && (
            <div className="text-red-400 p-4 text-center z-50 bg-slate-900/90 rounded-xl m-4 border border-red-900">
                <p>{error}</p>
                <button 
                    onClick={startCamera} 
                    className="mt-4 px-4 py-2 bg-slate-800 rounded-lg hover:bg-slate-700 transition"
                >
                    Retry
                </button>
            </div>
        )}

        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`absolute inset-0 h-full w-full object-cover transform -scale-x-100 transition-opacity duration-500 ${isStreaming && !currentReviewShot ? 'opacity-100' : 'opacity-0'}`}
        />

        {currentReviewShot && (
            <img 
              src={currentReviewShot.preview} 
              alt="Review" 
              className="absolute inset-0 h-full w-full object-cover z-10"
            />
        )}
        
        {/* Countdown Overlay */}
        {countdown !== null && countdown > 0 && (
          <div className="absolute inset-0 flex items-center justify-center z-20">
            <span className="text-[12rem] font-black text-white/90 animate-bounce drop-shadow-[0_4px_25px_rgba(0,0,0,0.8)] font-['Inter']">
              {countdown}
            </span>
          </div>
        )}

        {countdown === 0 && (
          <div className="absolute inset-0 bg-white z-50 animate-[fadeOut_0.3s_ease-out_forwards]" />
        )}
      </div>

      {/* Controls */}
      <div className="absolute bottom-8 left-0 right-0 flex justify-center items-center gap-6 z-20 px-4 pointer-events-none">
        
        {currentReviewShot ? (
            <div className="flex items-center gap-12 pointer-events-auto bg-black/60 backdrop-blur-md p-4 rounded-full border border-white/10 animate-fadeIn shadow-2xl">
                <button
                    onClick={handleRetakePhoto}
                    className="flex flex-col items-center gap-1 text-red-400 hover:text-red-300 transition group"
                >
                    <div className="p-3 bg-red-500/20 rounded-full group-hover:bg-red-500/30 transition">
                        <RotateCcw size={24} />
                    </div>
                    <span className="text-[10px] uppercase font-bold tracking-wide font-['Space_Mono']">Retake</span>
                </button>
                
                <div className="w-px h-10 bg-white/20"></div>

                <button
                    onClick={handleKeepPhoto}
                    className="flex flex-col items-center gap-1 text-green-400 hover:text-green-300 transition group"
                >
                    <div className="p-3 bg-green-500/20 rounded-full group-hover:bg-green-500/30 transition">
                        <Check size={28} />
                    </div>
                    <span className="text-[10px] uppercase font-bold tracking-wide font-['Space_Mono']">Keep</span>
                </button>
            </div>
        ) : (
            <>
                <button 
                    onClick={onOpenInspiration}
                    className="pointer-events-auto p-3 rounded-full bg-slate-800/80 backdrop-blur text-amber-400 hover:bg-slate-700 transition hover:scale-105 border border-slate-700"
                    title="Get Pose Inspiration"
                >
                    <span className="sr-only">Inspiration</span>
                    <span className="text-xl">💡</span>
                </button>

                <button
                onClick={triggerCaptureSequence}
                disabled={!isStreaming || countdown !== null}
                className={`
                    pointer-events-auto
                    h-20 w-20 rounded-full border-4 border-white shadow-lg flex items-center justify-center
                    bg-red-500 hover:bg-red-600 transition-all duration-300 hover:scale-105 active:scale-95
                    disabled:opacity-50 disabled:cursor-not-allowed
                `}
                >
                <Camera size={32} className="text-white" />
                </button>

                <button 
                    onClick={handleReset}
                    className="pointer-events-auto p-3 rounded-full bg-slate-800/80 backdrop-blur text-white hover:bg-slate-700 transition hover:scale-105 border border-slate-700"
                    title="Reset Camera"
                >
                    <RefreshCw size={24} />
                </button>
            </>
        )}
      </div>

      <style>{`
        @keyframes fadeOut {
          from { opacity: 1; }
          to { opacity: 0; }
        }
        @keyframes fadeIn {
            from { opacity: 0; transform: translateY(10px); }
            to { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeIn {
            animation: fadeIn 0.3s ease-out forwards;
        }
      `}</style>
    </div>
  );
};

export default CameraView;