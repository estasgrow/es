import React, { useState } from 'react';
import { Upload, FileImage, Loader2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

interface FloorplanUploadProps {
  onUploadComplete: (floorplanId: string, fileUrl: string) => void;
}

export function FloorplanUpload({ onUploadComplete }: FloorplanUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [floorplanName, setFloorplanName] = useState('');
  const { user } = useAuth();

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await uploadFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      await uploadFile(e.target.files[0]);
    }
  };

  const uploadFile = async (file: File) => {
    if (!user || !floorplanName.trim()) {
      alert('Te rog să introduci un nume pentru floorplan');
      return;
    }

    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml', 'application/pdf'];
    if (!validTypes.includes(file.type)) {
      alert('Te rog să încarci un fișier PNG, JPG, SVG sau PDF');
      return;
    }

    setUploading(true);

    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('floorplans')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('floorplans')
        .getPublicUrl(fileName);

      const { data: floorplan, error: dbError } = await supabase
        .from('floorplans')
        .insert({
          user_id: user.id,
          name: floorplanName,
          file_path: publicUrl,
          file_type: file.type,
        })
        .select()
        .single();

      if (dbError) throw dbError;

      onUploadComplete(floorplan.id, publicUrl);
      setFloorplanName('');
    } catch (error: any) {
      console.error('Error uploading file:', error);
      alert('Eroare la încărcarea fișierului: ' + error.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
      <div className="mb-4">
        <label htmlFor="floorplan-name" className="block text-sm font-medium text-slate-300 mb-2">
          Nume Floorplan
        </label>
        <input
          id="floorplan-name"
          type="text"
          value={floorplanName}
          onChange={(e) => setFloorplanName(e.target.value)}
          placeholder="Ex: Casa principală, Etaj 1, etc."
          className="w-full px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-xl p-8 text-center transition ${
          dragActive
            ? 'border-blue-500 bg-blue-500/10'
            : 'border-slate-600 hover:border-slate-500'
        }`}
      >
        {uploading ? (
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-12 h-12 text-blue-500 animate-spin" />
            <p className="text-slate-300">Se încarcă floorplan-ul...</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            {dragActive ? (
              <Upload className="w-12 h-12 text-blue-500" />
            ) : (
              <FileImage className="w-12 h-12 text-slate-400" />
            )}
            <div>
              <p className="text-slate-300 mb-1">
                Trage și plasează fișierul aici sau
              </p>
              <label className="cursor-pointer text-blue-400 hover:text-blue-300 font-medium">
                <span>alege un fișier</span>
                <input
                  type="file"
                  onChange={handleFileInput}
                  accept="image/png,image/jpeg,image/jpg,image/svg+xml,application/pdf"
                  className="hidden"
                  disabled={uploading || !floorplanName.trim()}
                />
              </label>
            </div>
            <p className="text-sm text-slate-400">
              PNG, JPG, SVG sau PDF (max 10MB)
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
