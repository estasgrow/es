import React, { useRef, useEffect, useState } from 'react';
import { PenTool, Save, Trash2, X } from 'lucide-react';

interface Point {
  x: number;
  y: number;
}

interface Room {
  id: string;
  name: string;
  polygon_coords: Point[];
  room_type: string;
  icon: string;
}

interface FloorplanCanvasProps {
  imageUrl: string;
  rooms: Room[];
  onRoomCreated: (room: Omit<Room, 'id'>) => void;
  onRoomClick: (room: Room) => void;
  selectedRoomId?: string;
}

export function FloorplanCanvas({
  imageUrl,
  rooms,
  onRoomCreated,
  onRoomClick,
  selectedRoomId,
}: FloorplanCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentPoints, setCurrentPoints] = useState<Point[]>([]);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [scale, setScale] = useState(1);
  const [showNameDialog, setShowNameDialog] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [tempPoints, setTempPoints] = useState<Point[]>([]);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      setImage(img);
      if (canvasRef.current) {
        const canvas = canvasRef.current;
        const containerWidth = canvas.parentElement?.clientWidth || 800;
        const scaleX = containerWidth / img.width;
        const scaleY = 600 / img.height;
        const newScale = Math.min(scaleX, scaleY, 1);
        setScale(newScale);
        canvas.width = img.width * newScale;
        canvas.height = img.height * newScale;
      }
    };
    img.src = imageUrl;
  }, [imageUrl]);

  useEffect(() => {
    drawCanvas();
  }, [image, rooms, currentPoints, selectedRoomId, scale]);

  const drawCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas || !image) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

    rooms.forEach((room) => {
      const isSelected = room.id === selectedRoomId;
      ctx.beginPath();
      room.polygon_coords.forEach((point, index) => {
        const x = point.x * scale;
        const y = point.y * scale;
        if (index === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      });
      ctx.closePath();
      ctx.fillStyle = isSelected ? 'rgba(59, 130, 246, 0.3)' : 'rgba(34, 197, 94, 0.2)';
      ctx.fill();
      ctx.strokeStyle = isSelected ? '#3b82f6' : '#22c55e';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (room.polygon_coords.length > 0) {
        const centerX = room.polygon_coords.reduce((sum, p) => sum + p.x, 0) / room.polygon_coords.length * scale;
        const centerY = room.polygon_coords.reduce((sum, p) => sum + p.y, 0) / room.polygon_coords.length * scale;
        ctx.fillStyle = isSelected ? '#3b82f6' : '#22c55e';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(room.name, centerX, centerY);
      }
    });

    if (currentPoints.length > 0) {
      ctx.beginPath();
      currentPoints.forEach((point, index) => {
        if (index === 0) {
          ctx.moveTo(point.x, point.y);
        } else {
          ctx.lineTo(point.x, point.y);
        }
      });
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.stroke();

      currentPoints.forEach((point) => {
        ctx.beginPath();
        ctx.arc(point.x, point.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = '#f59e0b';
        ctx.fill();
      });
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (!isDrawing) {
      const clickedRoom = rooms.find((room) => {
        const path = new Path2D();
        room.polygon_coords.forEach((point, index) => {
          const scaledX = point.x * scale;
          const scaledY = point.y * scale;
          if (index === 0) {
            path.moveTo(scaledX, scaledY);
          } else {
            path.lineTo(scaledX, scaledY);
          }
        });
        path.closePath();
        const ctx = canvas.getContext('2d');
        return ctx?.isPointInPath(path, x, y);
      });

      if (clickedRoom) {
        onRoomClick(clickedRoom);
      }
      return;
    }

    setCurrentPoints([...currentPoints, { x, y }]);
  };

  const startDrawing = () => {
    setIsDrawing(true);
    setCurrentPoints([]);
  };

  const finishDrawing = () => {
    if (currentPoints.length < 3) {
      alert('O cameră trebuie să aibă cel puțin 3 puncte');
      setCurrentPoints([]);
      setIsDrawing(false);
      return;
    }

    const originalPoints = currentPoints.map((p) => ({
      x: p.x / scale,
      y: p.y / scale,
    }));

    setTempPoints(originalPoints);
    setShowNameDialog(true);
  };

  const saveRoom = () => {
    if (!newRoomName.trim()) {
      alert('Te rog să introduci un nume pentru cameră');
      return;
    }

    onRoomCreated({
      name: newRoomName,
      polygon_coords: tempPoints,
      room_type: 'other',
      icon: 'square',
    });

    setNewRoomName('');
    setCurrentPoints([]);
    setIsDrawing(false);
    setShowNameDialog(false);
    setTempPoints([]);
  };

  const cancelDrawing = () => {
    setCurrentPoints([]);
    setIsDrawing(false);
    setShowNameDialog(false);
    setNewRoomName('');
    setTempPoints([]);
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {!isDrawing ? (
          <button
            onClick={startDrawing}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition"
          >
            <PenTool className="w-4 h-4" />
            Desenează Cameră Nouă
          </button>
        ) : (
          <>
            <button
              onClick={finishDrawing}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition"
            >
              <Save className="w-4 h-4" />
              Finalizează
            </button>
            <button
              onClick={cancelDrawing}
              className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition"
            >
              <X className="w-4 h-4" />
              Anulează
            </button>
            {currentPoints.length > 0 && (
              <button
                onClick={() => setCurrentPoints(currentPoints.slice(0, -1))}
                className="flex items-center gap-2 px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-lg transition"
              >
                <Trash2 className="w-4 h-4" />
                Șterge Ultimul Punct
              </button>
            )}
          </>
        )}
      </div>

      {isDrawing && (
        <div className="bg-blue-500/10 border border-blue-500/50 rounded-lg p-4">
          <p className="text-blue-400 text-sm">
            Click pe canvas pentru a adăuga puncte. Minim 3 puncte necesare pentru o cameră.
          </p>
        </div>
      )}

      <div className="bg-slate-800 rounded-xl border border-slate-700 p-4 overflow-auto">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className="cursor-crosshair max-w-full"
          style={{ display: 'block' }}
        />
      </div>

      {showNameDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-slate-800 rounded-xl p-6 max-w-md w-full mx-4 border border-slate-700">
            <h3 className="text-xl font-bold text-white mb-4">Nume Cameră</h3>
            <input
              type="text"
              value={newRoomName}
              onChange={(e) => setNewRoomName(e.target.value)}
              placeholder="Ex: Living, Dormitor, Bucătărie"
              className="w-full px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 mb-4"
              autoFocus
              onKeyPress={(e) => {
                if (e.key === 'Enter') saveRoom();
              }}
            />
            <div className="flex gap-2">
              <button
                onClick={saveRoom}
                className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition"
              >
                Salvează
              </button>
              <button
                onClick={cancelDrawing}
                className="flex-1 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition"
              >
                Anulează
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
