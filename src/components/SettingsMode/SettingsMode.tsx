import React, { useState } from 'react';
import { Upload, Map } from 'lucide-react';
import { FloorplanUpload } from '../Floorplan/FloorplanUpload';
import { FloorplanCanvas } from '../Floorplan/FloorplanCanvas';
import { RoomList } from '../Room/RoomList';
import { DeviceManager } from '../Device/DeviceManager';
import { RoomControlPanel } from '../Device/RoomControlPanel';
import { GlobalDeviceManager } from '../GlobalDevices/GlobalDeviceManager';
import { supabase } from '../../lib/supabase';

interface Floorplan {
  id: string;
  name: string;
  file_path: string;
}

interface Room {
  id: string;
  floorplan_id: string;
  name: string;
  room_type: string;
  polygon_coords: { x: number; y: number }[];
  icon: string;
}

interface Device {
  id: string;
  room_id: string;
  name: string;
  device_type: string;
  api_type: string;
  connection_params: Record<string, any>;
  current_state: Record<string, any>;
  is_online: boolean;
}

interface SettingsModeProps {
  floorplans: Floorplan[];
  selectedFloorplan: Floorplan | null;
  rooms: Room[];
  selectedRoom: Room | null;
  devices: Device[];
  onFloorplanChange: (floorplan: Floorplan) => void;
  onFloorplanUpload: () => void;
  onRoomCreated: (roomData: Omit<Room, 'id'>) => void;
  onRoomClick: (room: Room) => void;
  onRoomDelete: (roomId: string) => void;
  onDeviceAdded: () => void;
}

export function SettingsMode({
  floorplans,
  selectedFloorplan,
  rooms,
  selectedRoom,
  devices,
  onFloorplanChange,
  onFloorplanUpload,
  onRoomCreated,
  onRoomClick,
  onRoomDelete,
  onDeviceAdded,
}: SettingsModeProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        {floorplans.length === 0 ? (
          <div>
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-white mb-2 flex items-center gap-2">
                <Upload className="w-6 h-6" />
                Încarcă primul floorplan
              </h2>
              <p className="text-slate-400">
                Începe prin a încărca un floorplan pentru casa ta
              </p>
            </div>
            <FloorplanUpload onUploadComplete={onFloorplanUpload} />
          </div>
        ) : (
          <>
            <div className="bg-slate-800 rounded-xl border border-slate-700 p-4">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <Map className="w-5 h-5" />
                  {selectedFloorplan?.name}
                </h2>
                <select
                  value={selectedFloorplan?.id || ''}
                  onChange={(e) => {
                    const fp = floorplans.find((f) => f.id === e.target.value);
                    if (fp) onFloorplanChange(fp);
                  }}
                  className="px-3 py-1.5 bg-slate-700 border border-slate-600 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {floorplans.map((fp) => (
                    <option key={fp.id} value={fp.id}>
                      {fp.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedFloorplan && (
              <FloorplanCanvas
                imageUrl={selectedFloorplan.file_path}
                rooms={rooms}
                onRoomCreated={onRoomCreated}
                onRoomClick={onRoomClick}
                selectedRoomId={selectedRoom?.id}
              />
            )}

            <FloorplanUpload onUploadComplete={onFloorplanUpload} />
          </>
        )}
      </div>

      <div className="space-y-6">
        <GlobalDeviceManager />

        {selectedFloorplan && (
          <RoomList
            rooms={rooms}
            selectedRoomId={selectedRoom?.id}
            onRoomSelect={onRoomClick}
            onRoomDelete={onRoomDelete}
          />
        )}

        {selectedRoom && (
          <>
            <DeviceManager
              roomId={selectedRoom.id}
              devices={devices}
              onDeviceAdded={onDeviceAdded}
            />

            <RoomControlPanel
              room={selectedRoom}
              devices={devices}
              onDevicesUpdate={onDeviceAdded}
            />
          </>
        )}
      </div>
    </div>
  );
}
