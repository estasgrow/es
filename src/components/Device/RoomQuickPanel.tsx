import React from 'react';
import { Lightbulb, LightbulbOff, Camera, Lock, DoorOpen, Loader2 } from 'lucide-react';

interface Device {
  id: string;
  name: string;
  device_type: string;
  api_type: string;
  connection_params: Record<string, any>;
  current_state: Record<string, any>;
  is_online: boolean;
}

interface Room {
  id: string;
  name: string;
  room_type: string;
}

interface RoomQuickPanelProps {
  room: Room;
  devices: Device[];
  onToggleRoom: (roomId: string) => void;
  controllingRoom: boolean;
}

export function RoomQuickPanel({ room, devices, onToggleRoom, controllingRoom }: RoomQuickPanelProps) {
  const lightDevices = devices.filter(d => d.device_type === 'light');
  const hasLightsOn = lightDevices.some(d => d.current_state?.status === 'on' || d.current_state?.state === 'on');

  const getDeviceIcon = (device: Device) => {
    switch (device.device_type) {
      case 'light':
        const isOn = device.current_state?.status === 'on' || device.current_state?.state === 'on';
        return isOn ? (
          <Lightbulb className="w-8 h-8 text-yellow-400 mb-2" />
        ) : (
          <LightbulbOff className="w-8 h-8 text-gray-400 mb-2" />
        );
      case 'camera':
        return <Camera className="w-8 h-8 text-red-400 mb-2" />;
      case 'door':
        return <DoorOpen className="w-8 h-8 text-blue-400 mb-2" />;
      case 'gate':
        return <Lock className="w-8 h-8 text-blue-400 mb-2" />;
      default:
        return <Lightbulb className="w-8 h-8 text-gray-400 mb-2" />;
    }
  };

  return (
    <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl p-6 border-2 border-slate-700/50 shadow-xl">
      <div className="mb-4">
        <h3 className="text-xl font-bold text-white mb-1">{room.name}</h3>
        <p className="text-sm text-slate-400">{devices.length} dispozitiv{devices.length !== 1 ? 'e' : ''}</p>
      </div>

      <div className="grid grid-cols-3 gap-3 mb-4">
        {devices.length === 0 ? (
          <div className="col-span-3 bg-slate-700/50 rounded-lg p-6 text-center border border-slate-600">
            <p className="text-slate-400 text-sm">Nu există dispozitive</p>
          </div>
        ) : (
          devices.map((device) => (
            <button
              key={device.id}
              className="bg-slate-700 hover:bg-slate-600 rounded-lg p-4 flex flex-col items-center justify-center border border-slate-600 transition group"
              onClick={(e) => {
                e.stopPropagation();
                if (device.device_type === 'light') {
                  onToggleRoom(room.id);
                }
              }}
            >
              {getDeviceIcon(device)}
              <span className="text-white text-xs text-center group-hover:text-blue-300 transition">
                {device.name}
              </span>
            </button>
          ))
        )}
      </div>

      {lightDevices.length > 0 && (
        <div className="relative">
          <button
            onClick={() => onToggleRoom(room.id)}
            disabled={controllingRoom}
            className={`w-full rounded-lg p-3 flex items-center justify-center gap-2 font-semibold transition ${
              hasLightsOn
                ? 'bg-yellow-500 hover:bg-yellow-600 text-slate-900'
                : 'bg-slate-700 hover:bg-slate-600 text-white border border-slate-600'
            } disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            {controllingRoom ? (
              <span>Se procesează...</span>
            ) : hasLightsOn ? (
              <>
                <LightbulbOff className="w-5 h-5" />
                <span>Stinge Tot</span>
              </>
            ) : (
              <>
                <Lightbulb className="w-5 h-5" />
                <span>Aprinde Tot</span>
              </>
            )}
          </button>
          {controllingRoom && (
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-slate-800 rounded-b-lg overflow-hidden">
              <div className="h-full bg-blue-500 animate-progress-bar origin-left"></div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
