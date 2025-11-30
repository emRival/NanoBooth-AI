import React from 'react';
import { LayoutType } from '../types';
import { Square, Grid, Columns, LayoutGrid, RectangleVertical } from 'lucide-react';

interface LayoutSelectorProps {
  onSelect: (type: LayoutType) => void;
}

const LayoutSelector: React.FC<LayoutSelectorProps> = ({ onSelect }) => {
  const layouts: { type: LayoutType; label: string; icon: React.ReactNode; desc: string }[] = [
    { 
      type: 'single', 
      label: "Single Shot", 
      icon: <Square size={48} />,
      desc: "One classic photo." 
    },
    { 
      type: 'strip-3', 
      label: "Classic Strip (3)", 
      icon: <RectangleVertical size={48} />, // Vertical
      desc: "3 photos, vertical stack." 
    },
    { 
      type: 'strip-4', 
      label: "Long Strip (4)", 
      icon: <Columns size={48} className="rotate-90" />, // Longer Vertical
      desc: "4 photos, vertical stack." 
    },
    { 
      type: 'grid-4', 
      label: "Grid (2x2)", 
      icon: <Grid size={48} />,
      desc: "4 photos, square grid." 
    },
    { 
      type: 'grid-6', 
      label: "Poster (2x3)", 
      icon: <LayoutGrid size={48} />,
      desc: "6 photos, collage style." 
    }
  ];

  return (
    <div className="flex flex-col items-center justify-center h-full p-6 animate-fadeIn overflow-y-auto">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold text-white mb-2 font-['Playfair_Display'] italic">Choose Layout</h2>
        <p className="text-slate-400 max-w-md font-['Space_Mono'] text-xs uppercase tracking-widest">
          Select your photo arrangement
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 w-full max-w-4xl pb-8">
        {layouts.map((layout) => (
          <button
            key={layout.type}
            onClick={() => onSelect(layout.type)}
            className="group flex flex-col items-center justify-center p-6 rounded-xl bg-slate-800 border border-slate-700 hover:border-amber-500 hover:bg-slate-700/50 transition-all duration-300 gap-4 shadow-lg"
          >
            <div className="text-slate-400 group-hover:text-amber-400 transition-colors transform group-hover:scale-110 duration-300">
              {layout.icon}
            </div>
            <div className="text-center">
              <h3 className="text-lg font-bold text-white font-['Playfair_Display']">{layout.label}</h3>
              <p className="text-xs text-slate-500 group-hover:text-slate-300 mt-1 font-['Space_Mono']">{layout.desc}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};

export default LayoutSelector;