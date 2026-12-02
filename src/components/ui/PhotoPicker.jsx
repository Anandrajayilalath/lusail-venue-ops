import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, X, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/Primitives';
import { compressImage } from '@/utils/imageCompression';

export function PhotoPicker({ label, value, onChange }) {
  const cameraRef = useRef(null);
  const galleryRef = useRef(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    return () => {
      if (value?.previewUrl) URL.revokeObjectURL(value.previewUrl);
    };
  }, [value]);

  const selectFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setProcessing(true);
    setError('');
    try {
      const compressed = await compressImage(file);
      onChange(compressed);
    } catch {
      setError('Could not prepare this image. Please try another photo.');
    } finally {
      setProcessing(false);
    }
  };

  const remove = () => {
    if (value?.previewUrl) URL.revokeObjectURL(value.previewUrl);
    onChange(null);
  };

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-800/40 p-3">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-xs font-medium text-slate-300">{label}</span>
        <span className="text-[10px] text-slate-500">JPEG · max 1024px</span>
      </div>
      {value ? (
        <div className="flex items-center gap-3">
          <img
            src={value.previewUrl}
            alt="Selected issue photo preview"
            className="h-20 w-20 rounded-lg object-cover border border-slate-600"
          />
          <div className="flex-1 min-w-0">
            <p className="text-xs text-emerald-300">Photo ready to save</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Automatically compressed for fast storage
            </p>
          </div>
          <button
            type="button"
            onClick={remove}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 transition"
            aria-label="Remove photo"
          >
            <X size={16} />
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={selectFile}
            className="hidden"
          />
          <input
            ref={galleryRef}
            type="file"
            accept="image/*"
            onChange={selectFile}
            className="hidden"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={processing}
            onClick={() => cameraRef.current?.click()}
          >
            {processing ? <LoaderCircle size={14} className="animate-spin" /> : <Camera size={14} />}
            Camera
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={processing}
            onClick={() => galleryRef.current?.click()}
          >
            <ImagePlus size={14} /> Gallery
          </Button>
        </div>
      )}
      {error && <p className="text-[11px] text-rose-400 mt-2">{error}</p>}
    </div>
  );
}
