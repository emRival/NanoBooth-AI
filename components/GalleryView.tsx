import React, { useEffect, useState } from 'react';
import { ArrowLeft, Trash2, Download, ImageOff, Loader2 } from 'lucide-react';
import { CapturedImage } from '../types';
import { deleteImageFromGallery, getGalleryImages } from '../services/storageService';

interface GalleryViewProps {
  onBack: () => void;
}

const GalleryView: React.FC<GalleryViewProps> = ({ onBack }) => {
  const [images, setImages] = useState<CapturedImage[]>([]);
  const [selectedImage, setSelectedImage] = useState<CapturedImage | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadImages = async () => {
      setIsLoading(true);
      try {
        const imgs = await getGalleryImages();
        setImages(imgs);
      } catch (err) {
        console.error("Error loading images", err);
      } finally {
        setIsLoading(false);
      }
    };
    loadImages();
  }, []);

  const handleDelete = async (id: string) => {
    if (confirm("Are you sure you want to delete this photo?")) {
      try {
        await deleteImageFromGallery(id);
        setImages(prev => prev.filter(img => img.id !== id));
        if (selectedImage?.id === id) {
          setSelectedImage(null);
        }
      } catch (err) {
        alert("Failed to delete image");
      }
    }
  };

  const handleDownload = (img: CapturedImage) => {
    const link = document.createElement('a');
    link.href = img.dataUrl;
    link.download = `nanobooth-${img.timestamp}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex flex-col h-full bg-slate-900">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-900/50 backdrop-blur z-10">
        <button 
          onClick={onBack}
          className="flex items-center gap-2 text-slate-300 hover:text-white transition"
        >
          <ArrowLeft size={20} />
          <span className="font-medium">Back</span>
        </button>
        <h2 className="text-xl font-bold text-white font-['Playfair_Display'] italic">Gallery</h2>
        <div className="w-8" /> {/* Spacer */}
      </div>

      <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
        
        {/* Thumbnails List */}
        <div className={`
           flex-1 overflow-y-auto p-4 
           ${selectedImage ? 'hidden md:block md:w-1/3 md:border-r md:border-slate-800' : 'w-full'}
        `}>
           {isLoading ? (
             <div className="flex flex-col items-center justify-center h-full text-slate-500 gap-4">
               <Loader2 className="animate-spin" size={32} />
               <p className="font-['Space_Mono'] text-xs">Loading Gallery...</p>
             </div>
           ) : images.length === 0 ? (
             <div className="flex flex-col items-center justify-center h-full text-slate-500 gap-4">
               <ImageOff size={48} />
               <p className="font-['Space_Mono'] text-sm">No photos saved yet.</p>
             </div>
           ) : (
             <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-3 lg:grid-cols-4 gap-3">
               {images.map(img => (
                 <button
                   key={img.id}
                   onClick={() => setSelectedImage(img)}
                   className="relative group aspect-square rounded-lg overflow-hidden border border-slate-700 hover:border-amber-500 focus:border-amber-500 transition-all bg-black shadow-lg"
                 >
                   <img 
                     src={img.dataUrl} 
                     alt="Saved strip" 
                     className="w-full h-full object-cover object-top opacity-80 group-hover:opacity-100 transition-opacity" 
                   />
                 </button>
               ))}
             </div>
           )}
        </div>

        {/* Detail View */}
        {selectedImage && (
          <div className="flex-[2] bg-black/50 p-4 flex flex-col items-center justify-center relative animate-fadeIn">
            <button 
              onClick={() => setSelectedImage(null)}
              className="md:hidden absolute top-4 left-4 p-2 bg-slate-800 rounded-full text-white z-20 shadow-lg border border-slate-700"
            >
              <ArrowLeft size={20} />
            </button>

            <div className="relative max-h-full max-w-full flex items-center justify-center">
              <img 
                src={selectedImage.dataUrl} 
                alt="Full view" 
                className="max-h-[80vh] object-contain shadow-2xl rounded-sm border border-slate-800"
              />
            </div>
            
            <div className="flex gap-4 mt-6">
              <button
                onClick={() => handleDelete(selectedImage.id)}
                className="flex items-center gap-2 px-4 py-2 bg-red-900/30 text-red-400 hover:bg-red-900/50 rounded-lg border border-red-900/50 transition font-['Space_Mono'] text-xs uppercase font-bold"
              >
                <Trash2 size={16} />
                Delete
              </button>
              <button
                onClick={() => handleDownload(selectedImage)}
                className="flex items-center gap-2 px-6 py-2 bg-amber-500 text-slate-900 hover:bg-amber-400 rounded-lg transition shadow-lg shadow-amber-900/20 font-['Space_Mono'] text-xs uppercase font-bold"
              >
                <Download size={16} />
                Download
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default GalleryView;