import React, { useState, useEffect } from 'react';
import { Lightbulb, Power, RefreshCw, Trash2, AlertCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';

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
}

interface RoomControlPanelProps {
  room: Room;
  devices: Device[];
  onDevicesUpdate: () => void;
}

export function RoomControlPanel({ room, devices, onDevicesUpdate }: RoomControlPanelProps) {
  const [controllingDevices, setControllingDevices] = useState<Set<string>>(new Set());
  const [deviceStates, setDeviceStates] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const states: Record<string, boolean> = {};
    devices.forEach((device) => {
      states[device.id] = device.current_state?.on || false;
    });
    setDeviceStates(states);
  }, [devices]);

  const controlDevice = async (device: Device, action: 'on' | 'off' | 'toggle') => {
    setControllingDevices((prev) => new Set(prev).add(device.id));

    try {
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/device-control`;
      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      };

      let finalAction = action;
      if (action === 'toggle') {
        finalAction = deviceStates[device.id] ? 'off' : 'on';
      }

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          deviceId: device.id,
          action: finalAction,
          apiType: device.api_type,
          connectionParams: device.connection_params,
        }),
      });

      const result = await response.json();

      if (result.success) {
        const newState = finalAction === 'on';
        setDeviceStates((prev) => ({ ...prev, [device.id]: newState }));

        const { error } = await supabase
          .from('devices')
          .update({
            current_state: { on: newState },
            is_online: true,
          })
          .eq('id', device.id);

        if (!error) {
          await supabase.from('device_logs').insert({
            device_id: device.id,
            action: finalAction,
            response: result.result,
            success: true,
            error_message: null,
          });
        }

        onDevicesUpdate();
      } else {
        throw new Error(result.errorMessage || 'Comandă eșuată');
      }
    } catch (error: any) {
      console.error('Error controlling device:', error);
      alert(`Eroare la controlul dispozitivului: ${error.message}`);

      await supabase.from('device_logs').insert({
        device_id: device.id,
        action: action === 'toggle' ? (deviceStates[device.id] ? 'off' : 'on') : action,
        response: null,
        success: false,
        error_message: error.message,
      });
    } finally {
      setControllingDevices((prev) => {
        const next = new Set(prev);
        next.delete(device.id);
        return next;
      });
    }
  };

  const getDeviceStatus = async (device: Device) => {
    setControllingDevices((prev) => new Set(prev).add(device.id));

    try {
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/device-control`;
      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      };

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          deviceId: device.id,
          action: 'status',
          apiType: device.api_type,
          connectionParams: device.connection_params,
        }),
      });

      const result = await response.json();

      if (result.success && result.result) {
        const isOn = result.result.output || result.result.on || false;
        setDeviceStates((prev) => ({ ...prev, [device.id]: isOn }));

        await supabase
          .from('devices')
          .update({
            current_state: { on: isOn },
            is_online: true,
          })
          .eq('id', device.id);

        onDevicesUpdate();
      }
    } catch (error: any) {
      console.error('Error getting device status:', error);
    } finally {
      setControllingDevices((prev) => {
        const next = new Set(prev);
        next.delete(device.id);
        return next;
      });
    }
  };

  const deleteDevice = async (deviceId: string) => {
    if (!window.confirm('Sigur vrei să ștergi acest dispozitiv?')) {
      return;
    }

    try {
      const { error } = await supabase.from('devices').delete().eq('id', deviceId);
      if (error) throw error;
      onDevicesUpdate();
    } catch (error: any) {
      console.error('Error deleting device:', error);
      alert('Eroare la ștergerea dispozitivului: ' + error.message);
    }
  };

  const getDeviceIcon = (deviceType: string) => {
    switch (deviceType) {
      case 'light':
        return Lightbulb;
      case 'switch':
      case 'relay':
        return Power;
      default:
        return Power;
    }
  };

  return (
    <div className="bg-slate-800 rounded-xl border border-slate-700 p-6">
      <h2 className="text-2xl font-bold text-white mb-4">{room.name}</h2>

      {devices.length === 0 ? (
        <div className="text-center py-8">
          <AlertCircle className="w-12 h-12 text-slate-500 mx-auto mb-3" />
          <p className="text-slate-400">Niciun dispozitiv în această cameră</p>
        </div>
      ) : (
        <div className="space-y-4">
          {devices.map((device) => {
            const Icon = getDeviceIcon(device.device_type);
            const isControlling = controllingDevices.has(device.id);
            const isOn = deviceStates[device.id] || false;

            return (
              <div
                key={device.id}
                className="bg-slate-700 rounded-lg p-4 border border-slate-600"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${isOn ? 'bg-yellow-500/20' : 'bg-slate-600'}`}>
                      <Icon className={`w-5 h-5 ${isOn ? 'text-yellow-400' : 'text-slate-400'}`} />
                    </div>
                    <div>
                      <p className="font-medium text-white">{device.name}</p>
                      <p className="text-xs text-slate-400">
                        {device.api_type.toUpperCase()} • {device.device_type}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => deleteDevice(device.id)}
                    className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => controlDevice(device, 'toggle')}
                    disabled={isControlling}
                    className={`flex-1 px-4 py-3 rounded-lg font-semibold transition ${
                      isOn
                        ? 'bg-yellow-500 hover:bg-yellow-600 text-slate-900'
                        : 'bg-slate-600 hover:bg-slate-500 text-white'
                    } disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    {isControlling ? (
                      <span className="flex items-center justify-center gap-2">
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        Se procesează...
                      </span>
                    ) : isOn ? (
                      'Stinge'
                    ) : (
                      'Aprinde'
                    )}
                  </button>

                  <button
                    onClick={() => getDeviceStatus(device)}
                    disabled={isControlling}
                    className="p-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition disabled:opacity-50"
                    title="Actualizează status"
                  >
                    <RefreshCw className={`w-4 h-4 ${isControlling ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                <div className="mt-3 text-center">
                  <span className={`text-sm font-medium ${isOn ? 'text-green-400' : 'text-slate-400'}`}>
                    {isOn ? '● Lumina este aprinsă' : '○ Lumina este stinsă'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
