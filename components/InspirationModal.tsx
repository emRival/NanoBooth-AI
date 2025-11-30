import React, { useState } from 'react';
import { getSearchInspiration, generatePoseReference } from '../services/geminiService';
import { Search, X, Loader2, Lightbulb, ExternalLink, Image as ImageIcon, Type } from 'lucide-react';

interface InspirationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type Mode = 'search' | 'visualize';

const InspirationModal: React.FC<InspirationModalProps> = ({ isOpen, onClose }) => {
  const [mode, setMode] = useState<Mode>('search');
  const [query, setQuery] = useState('');
  
  // Search State
  const [searchResult, setSearchResult] = useState<{ text: string; sources: { title: string; url: string }[] } | null>(null);
  
  // Visual State
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  
  const [isLoading, setIsLoading] = useState(false);

  const handleAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setIsLoading(true);
    setSearchResult(null);
    setGeneratedImage(null);

    try {
      if (mode === 'search') {
        const data = await getSearchInspiration(query);
        setSearchResult(data);
      } else {
        const imgUrl = await generatePoseReference(query);
        setGeneratedImage(imgUrl);
      }
    } catch (err) {
      console.error(err);
      // Simple error handling
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between p-4 border-b border-slate-800">
          <div className="flex items-center gap-2 text-amber-400">
            <Lightbulb size={20} />
            <h2 className="text-lg font-semibold">Pose & Style Inspiration</h2>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-slate-800 rounded-full transition-colors text-slate-400 hover:text-white">
            <X size={20} />
          </button>
        </div>

        <div className="p-4 flex flex-col h-full overflow-hidden">
          {/* Tabs */}
          <div className="flex bg-slate-800 p-1 rounded-lg mb-4 shrink-0">
            <button
              onClick={() => setMode('search')}
              className={`flex-1 py-2 px-3 rounded-md text-xs font-bold uppercase tracking-wide transition-all flex items-center justify-center gap-2 ${
                mode === 'search' ? 'bg-slate-700 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Type size={14} />
              Search Ideas
            </button>
            <button
              onClick={() => setMode('visualize')}
              className={`flex-1 py-2 px-3 rounded-md text-xs font-bold uppercase tracking-wide transition-all flex items-center justify-center gap-2 ${
                mode === 'visualize' ? 'bg-amber-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ImageIcon size={14} />
              Visualize Pose
            </button>
          </div>

          <form onSubmit={handleAction} className="mb-4 shrink-0">
            <label className="block text-sm text-slate-400 mb-2">
              {mode === 'search' ? 'Ask for trends or tips (e.g. "90s couple poses")' : 'Describe a pose to generate (e.g. "Two friends making heart shape")'}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={mode === 'search' ? "Search for ideas..." : "Describe pose..."}
                className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <button
                type="submit"
                disabled={isLoading}
                className="bg-amber-500 hover:bg-amber-600 text-slate-900 font-medium px-4 py-2 rounded-lg transition-colors flex items-center justify-center disabled:opacity-50 min-w-[50px]"
              >
                {isLoading ? <Loader2 className="animate-spin" size={20} /> : (mode === 'search' ? <Search size={20} /> : <ImageIcon size={20} />)}
              </button>
            </div>
          </form>

          <div className="flex-1 overflow-y-auto bg-slate-950/30 rounded-xl p-2 border border-slate-800/50">
            {!searchResult && !generatedImage && !isLoading && (
              <div className="h-full flex flex-col items-center justify-center text-slate-600 text-center p-4">
                <Lightbulb size={32} className="mb-2 opacity-50" />
                <p className="text-sm">Use the search to find ideas from the web,<br/>or Visualize to let AI draw a pose for you.</p>
              </div>
            )}

            {mode === 'search' && searchResult && (
              <div className="space-y-4 animate-fadeIn p-2">
                <div className="text-slate-200 leading-relaxed text-sm">
                  {searchResult.text.split('**').map((part, i) => 
                    i % 2 === 1 ? <strong key={i} className="text-amber-200">{part}</strong> : part
                  )}
                </div>
                
                {searchResult.sources.length > 0 && (
                  <div className="bg-slate-900 p-3 rounded-lg border border-slate-800">
                    <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Sources</h4>
                    <div className="space-y-2">
                      {searchResult.sources.map((source, idx) => (
                        <a
                          key={idx}
                          href={source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 text-xs text-blue-400 hover:underline hover:text-blue-300 truncate"
                        >
                          <ExternalLink size={12} />
                          <span className="truncate">{source.title}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {mode === 'visualize' && generatedImage && (
              <div className="flex flex-col items-center gap-4 p-2 animate-fadeIn h-full">
                <div className="relative w-full flex-1 min-h-0 bg-white rounded-lg p-2 flex items-center justify-center">
                    <img 
                      src={generatedImage} 
                      alt="Generated Pose Reference" 
                      className="max-w-full max-h-full object-contain mix-blend-multiply" 
                    />
                </div>
                <p className="text-xs text-slate-400 text-center">
                  This is an AI-generated reference sketch. Try to copy this pose!
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default InspirationModal;