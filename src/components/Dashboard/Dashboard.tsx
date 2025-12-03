import React, { useState, useEffect } from 'react';
import { Home, LogOut, Settings } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { ViewMode } from '../ViewMode/ViewMode';
import { SettingsMode } from '../SettingsMode/SettingsMode';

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

export function Dashboard() {
  const { user, signOut } = useAuth();
  const [mode, setMode] = useState<'view' | 'settings'>('view');
  const [floorplans, setFloorplans] = useState<Floorplan[]>([]);
  const [selectedFloorplan, setSelectedFloorplan] = useState<Floorplan | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadFloorplans();
  }, []);

  useEffect(() => {
    if (selectedFloorplan) {
      loadRooms(selectedFloorplan.id);
      loadAllDevices(selectedFloorplan.id);
    }
  }, [selectedFloorplan]);

  useEffect(() => {
    if (selectedRoom) {
      loadDevices(selectedRoom.id);
    }
  }, [selectedRoom]);

  const loadFloorplans = async () => {
    try {
      const { data, error } = await supabase
        .from('floorplans')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setFloorplans(data || []);
      if (data && data.length > 0 && !selectedFloorplan) {
        setSelectedFloorplan(data[0]);
      }
    } catch (error) {
      console.error('Error loading floorplans:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadRooms = async (floorplanId: string) => {
    try {
      const { data, error } = await supabase
        .from('rooms')
        .select('*')
        .eq('floorplan_id', floorplanId)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setRooms(data || []);
    } catch (error) {
      console.error('Error loading rooms:', error);
    }
  };

  const loadAllDevices = async (floorplanId: string) => {
    try {
      const { data: roomsData, error: roomsError } = await supabase
        .from('rooms')
        .select('id')
        .eq('floorplan_id', floorplanId);

      if (roomsError) throw roomsError;

      const roomIds = roomsData?.map(r => r.id) || [];

      if (roomIds.length === 0) {
        setDevices([]);
        return;
      }

      const { data, error } = await supabase
        .from('devices')
        .select('*')
        .in('room_id', roomIds)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setDevices(data || []);
    } catch (error) {
      console.error('Error loading all devices:', error);
    }
  };

  const loadDevices = async (roomId: string) => {
    try {
      const { data, error } = await supabase
        .from('devices')
        .select('*')
        .eq('room_id', roomId)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setDevices(data || []);
    } catch (error) {
      console.error('Error loading devices:', error);
    }
  };

  const handleFloorplanUpload = () => {
    loadFloorplans();
  };

  const handleRoomCreated = async (roomData: Omit<Room, 'id'>) => {
    if (!selectedFloorplan) return;

    try {
      const { error } = await supabase.from('rooms').insert({
        floorplan_id: selectedFloorplan.id,
        ...roomData,
      });

      if (error) throw error;
      loadRooms(selectedFloorplan.id);
    } catch (error: any) {
      console.error('Error creating room:', error);
      alert('Eroare la crearea camerei: ' + error.message);
    }
  };

  const handleRoomClick = (room: Room) => {
    setSelectedRoom(room);
  };

  const handleRoomDelete = async (roomId: string) => {
    try {
      const { error } = await supabase.from('rooms').delete().eq('id', roomId);
      if (error) throw error;

      if (selectedRoom?.id === roomId) {
        setSelectedRoom(null);
      }

      if (selectedFloorplan) {
        loadRooms(selectedFloorplan.id);
      }
    } catch (error: any) {
      console.error('Error deleting room:', error);
      alert('Eroare la ștergerea camerei: ' + error.message);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-white text-xl">Se încarcă...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900">
      <header className="bg-slate-800 border-b border-slate-700">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14 sm:h-16">
            <div className="flex items-center gap-2 sm:gap-3">
              <Home className="w-6 h-6 sm:w-8 sm:h-8 text-blue-500" />
              <div>
                <h1 className="text-base sm:text-xl font-bold text-white">Estas Solution</h1>
                <p className="text-xs text-slate-400 hidden sm:block">{user?.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                onClick={() => setMode(mode === 'view' ? 'settings' : 'view')}
                className="flex items-center gap-1 sm:gap-2 px-2 sm:px-4 py-1.5 sm:py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition text-sm sm:text-base"
              >
                <Settings className="w-4 h-4" />
                <span className="hidden sm:inline">{mode === 'view' ? 'Setări' : 'Vizualizare'}</span>
              </button>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1 sm:gap-2 px-2 sm:px-4 py-1.5 sm:py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition text-sm sm:text-base"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Deconectare</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {mode === 'view' ? (
          selectedFloorplan ? (
            <ViewMode
              floorplanUrl={selectedFloorplan.file_path}
              rooms={rooms}
              devices={devices}
              onDevicesUpdate={() => {
                if (selectedFloorplan) {
                  loadAllDevices(selectedFloorplan.id);
                }
              }}
            />
          ) : (
            <div className="bg-slate-800 rounded-xl border border-slate-700 p-8 text-center">
              <h2 className="text-2xl font-bold text-white mb-4">Bine ai venit la Estas Solution</h2>
              <p className="text-slate-400 mb-4">Nu există floorplan-uri configurate.</p>
              <button
                onClick={() => setMode('settings')}
                className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition"
              >
                Mergi la Setări
              </button>
            </div>
          )
        ) : (
          <SettingsMode
            floorplans={floorplans}
            selectedFloorplan={selectedFloorplan}
            rooms={rooms}
            selectedRoom={selectedRoom}
            devices={devices}
            onFloorplanChange={(fp) => {
              setSelectedFloorplan(fp);
              setSelectedRoom(null);
            }}
            onFloorplanUpload={handleFloorplanUpload}
            onRoomCreated={handleRoomCreated}
            onRoomClick={handleRoomClick}
            onRoomDelete={handleRoomDelete}
            onDeviceAdded={() => selectedRoom && loadDevices(selectedRoom.id)}
          />
        )}
      </main>
    </div>
  );
}
