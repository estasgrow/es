import React from 'react';
import { Square, Edit2, Trash2 } from 'lucide-react';

interface Room {
  id: string;
  name: string;
  room_type: string;
  polygon_coords: { x: number; y: number }[];
  icon: string;
}

interface RoomListProps {
  rooms: Room[];
  selectedRoomId?: string;
  onRoomSelect: (room: Room) => void;
  onRoomDelete: (roomId: string) => void;
}

export function RoomList({ rooms, selectedRoomId, onRoomSelect, onRoomDelete }: RoomListProps) {
  const handleDelete = (e: React.MouseEvent, roomId: string) => {
    e.stopPropagation();
    if (window.confirm('Sigur vrei să ștergi această cameră și toate dispozitivele asociate?')) {
      onRoomDelete(roomId);
    }
  };

  return (
    <div className="bg-slate-800 rounded-xl border border-slate-700 p-4">
      <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
        <Square className="w-5 h-5" />
        Camere ({rooms.length})
      </h3>

      {rooms.length === 0 ? (
        <p className="text-slate-400 text-sm text-center py-8">
          Nicio cameră adăugată încă. Desenează o cameră pe floorplan.
        </p>
      ) : (
        <div className="space-y-2">
          {rooms.map((room) => (
            <div
              key={room.id}
              onClick={() => onRoomSelect(room)}
              className={`p-3 rounded-lg cursor-pointer transition ${
                selectedRoomId === room.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Square className="w-5 h-5" />
                  <div>
                    <p className="font-medium">{room.name}</p>
                    <p className={`text-xs ${selectedRoomId === room.id ? 'text-blue-100' : 'text-slate-400'}`}>
                      {room.polygon_coords.length} puncte
                    </p>
                  </div>
                </div>
                <button
                  onClick={(e) => handleDelete(e, room.id)}
                  className={`p-2 rounded-lg transition ${
                    selectedRoomId === room.id
                      ? 'hover:bg-blue-700'
                      : 'hover:bg-slate-600'
                  }`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
