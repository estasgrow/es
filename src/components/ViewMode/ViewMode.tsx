import React, { useState, useEffect, useRef } from 'react';
import { Power, Lightbulb, LightbulbOff } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { RoomQuickPanel } from '../Device/RoomQuickPanel';

interface Room {
  id: string;
  name: string;
  polygon_coords: { x: number; y: number }[];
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

interface GlobalDevice {
  id: string;
  name: string;
  device_type: string;
  action_type: string;
  api_type: string;
  connection_params: Record<string, any>;
  pulse_duration: number;
}

interface ViewModeProps {
  floorplanUrl: string;
  rooms: Room[];
  devices: Device[];
  onDevicesUpdate: () => void;
}

export function ViewMode({ floorplanUrl, rooms, devices, onDevicesUpdate }: ViewModeProps) {
  const [activeTab, setActiveTab] = useState<'visualization' | 'control'>('visualization');
  const [selectedRoom, setSelectedRoom] = useState<string | null>(null);
  const [popoverPosition, setPopoverPosition] = useState<{ x: number; y: number } | null>(null);
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [scale, setScale] = useState(1);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const [controllingDevice, setControllingDevice] = useState<string | null>(null);
  const [globalDevices, setGlobalDevices] = useState<GlobalDevice[]>([]);
  const [controllingRoom, setControllingRoom] = useState<string | null>(null);
  const [isCooldown, setIsCooldown] = useState(false);
  const [cooldownRooms, setCooldownRooms] = useState<Set<string>>(new Set());
  const [cooldownProgress, setCooldownProgress] = useState<Map<string, number>>(new Map());
  const [globalProgress, setGlobalProgress] = useState(0);

  useEffect(() => {
    loadGlobalDevices();
  }, []);

  const loadGlobalDevices = async () => {
    try {
      const { data, error } = await supabase
        .from('global_devices')
        .select('*')
        .order('created_at', { ascending: true });

      if (error) throw error;
      setGlobalDevices(data || []);
    } catch (error) {
      console.error('Error loading global devices:', error);
    }
  };


  const getRoomDevices = (roomId: string) => {
    return devices.filter((d) => d.room_id === roomId);
  };

  const controlDevice = async (device: Device, action: 'on' | 'off' | 'pulse') => {
    if (isCooldown) {
      return;
    }

    setIsCooldown(true);
    setControllingDevice(device.id);
    try {
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/device-control`;
      const headers = {
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      };

      const finalAction = (device.device_type === 'gate' || device.device_type === 'door') ? 'pulse' : action;

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          deviceId: device.id,
          action: finalAction,
          apiType: device.api_type,
          deviceType: device.device_type,
          connectionParams: device.connection_params,
        }),
      });

      const result = await response.json();

      await new Promise(resolve => setTimeout(resolve, 1500));

      if (!result.success) {
        alert('Eroare: ' + (result.errorMessage || 'Nu s-a putut controla dispozitivul'));
      } else {
        await onDevicesUpdate();
      }
    } catch (error) {
      console.error('Error controlling device:', error);
      alert('Eroare la controlul dispozitivului');
    } finally {
      setControllingDevice(null);
      setIsCooldown(false);
    }
  };

  const controlAllLights = async (action: 'on' | 'off') => {
    if (isCooldown) {
      return;
    }

    console.log('=== Control All Lights Started ===');
    console.log('Total devices:', devices.length);
    console.log('All devices:', devices);

    const lightDevices = devices.filter((d) => d.device_type === 'light');
    console.log('Light devices found:', lightDevices.length);
    console.log('Light devices:', lightDevices.map(d => ({ id: d.id, name: d.name, room_id: d.room_id })));

    if (lightDevices.length === 0) {
      alert('Nu există dispozitive de tip lumină');
      return;
    }

    setIsCooldown(true);
    setGlobalProgress(0);

    const startTime = Date.now();
    const duration = 1500;

    const progressInterval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      setGlobalProgress(progress);
    }, 16);

    const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/device-control`;
    const headers = {
      Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
    };

    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < lightDevices.length; i++) {
      const device = lightDevices[i];
      try {
        console.log(`Controlling device ${i + 1}/${lightDevices.length}: ${device.name}`);

        const response = await fetch(apiUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            deviceId: device.id,
            action,
            apiType: device.api_type,
            deviceType: device.device_type,
            connectionParams: device.connection_params,
          }),
        });

        const result = await response.json();
        if (result.success) {
          console.log(`✓ ${device.name} controlled successfully`);
          successCount++;
        } else {
          console.error(`✗ Failed to control ${device.name}:`, result.errorMessage);
          failCount++;
        }

        // Wait 1.5 seconds between requests to avoid rate limiting
        if (i < lightDevices.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 1500));
        }
      } catch (error) {
        console.error(`✗ Error controlling device ${device.name}:`, error);
        failCount++;
      }
    }

    console.log(`Completed: ${successCount} success, ${failCount} failed`);

    await new Promise(resolve => setTimeout(resolve, Math.max(0, duration - (Date.now() - startTime))));

    clearInterval(progressInterval);

    await onDevicesUpdate();

    setIsCooldown(false);
    setGlobalProgress(0);

    if (failCount > 0) {
      alert(`${successCount} dispozitive controlate, ${failCount} eșecuri`);
    }
  };

  const toggleRoomLights = async (roomId: string) => {
    if (cooldownRooms.has(roomId)) {
      return;
    }

    const roomDevices = devices.filter(d => d.room_id === roomId && d.device_type === 'light');

    if (roomDevices.length === 0) {
      return;
    }

    setCooldownRooms(prev => new Set(prev).add(roomId));
    setControllingRoom(roomId);

    const startTime = Date.now();
    const duration = 1500;

    const progressInterval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      setCooldownProgress(prev => new Map(prev).set(roomId, progress));
    }, 16);

    const hasLightsOn = roomDevices.some(d => d.current_state?.status === 'on' || d.current_state?.state === 'on');
    const action = hasLightsOn ? 'off' : 'on';

    const promises = roomDevices.map(async (device) => {
      try {
        const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/device-control`;
        const headers = {
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
        };

        const response = await fetch(apiUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            deviceId: device.id,
            action,
            apiType: device.api_type,
            deviceType: device.device_type,
            connectionParams: device.connection_params,
          }),
        });

        return await response.json();
      } catch (error) {
        console.error('Error toggling device:', error);
        return { success: false };
      }
    });

    await Promise.all(promises);

    await new Promise(resolve => setTimeout(resolve, Math.max(0, duration - (Date.now() - startTime))));

    clearInterval(progressInterval);

    await onDevicesUpdate();
    setControllingRoom(null);
    setCooldownRooms(prev => {
      const next = new Set(prev);
      next.delete(roomId);
      return next;
    });
    setCooldownProgress(prev => {
      const next = new Map(prev);
      next.delete(roomId);
      return next;
    });
  };

  const controlGlobalDevice = async (globalDevice: GlobalDevice) => {
    if (isCooldown) {
      return;
    }

    setIsCooldown(true);
    setControllingDevice(globalDevice.id);
    setGlobalProgress(0);

    const startTime = Date.now();
    const duration = 1500;

    const progressInterval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      setGlobalProgress(progress);
    }, 16);

    try {
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/device-control`;
      const headers = {
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      };

      const action = globalDevice.action_type === 'pulse' ? 'pulse' : 'on';

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          deviceId: globalDevice.id,
          action,
          apiType: globalDevice.api_type,
          deviceType: globalDevice.device_type,
          connectionParams: {
            ...globalDevice.connection_params,
            pulseDuration: globalDevice.pulse_duration,
          },
        }),
      });

      const result = await response.json();

      await new Promise(resolve => setTimeout(resolve, Math.max(0, duration - (Date.now() - startTime))));

      clearInterval(progressInterval);

      if (!result.success) {
        alert('Eroare: ' + (result.errorMessage || 'Nu s-a putut controla dispozitivul'));
      }
    } catch (error) {
      console.error('Error controlling global device:', error);
      alert('Eroare la controlul dispozitivului');
      clearInterval(progressInterval);
    } finally {
      setControllingDevice(null);
      setIsCooldown(false);
      setGlobalProgress(0);
    }
  };

  const getCentroid = (coords: { x: number; y: number }[]) => {
    const sum = coords.reduce((acc, coord) => ({ x: acc.x + coord.x, y: acc.y + coord.y }), { x: 0, y: 0 });
    return { x: sum.x / coords.length, y: sum.y / coords.length };
  };

  const handleImageLoad = () => {
    resizeCanvas();
  };

  const resizeCanvas = () => {
    const img = imageRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas || !img.naturalWidth) return;

    const container = canvas.parentElement;
    if (!container) return;

    const containerWidth = container.clientWidth;
    const imgAspectRatio = img.naturalWidth / img.naturalHeight;
    const newWidth = containerWidth;
    const newHeight = newWidth / imgAspectRatio;
    const newScale = newWidth / img.naturalWidth;

    canvas.width = newWidth;
    canvas.height = newHeight;
    setScale(newScale);
    setImageSize({ width: newWidth, height: newHeight });
    drawCanvas();
  };

  const drawCanvas = () => {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    rooms.forEach((room) => {
      const isSelected = room.id === selectedRoom;
      const roomDevices = devices.filter(d => d.room_id === room.id && d.device_type === 'light');
      const hasLightsOn = roomDevices.some(d => d.current_state?.status === 'on' || d.current_state?.state === 'on');
      const isInCooldown = cooldownRooms.has(room.id);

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

      // Color based on light status
      if (isInCooldown) {
        ctx.fillStyle = 'rgba(100, 100, 100, 0.5)';
        ctx.strokeStyle = '#64748b';
      } else if (hasLightsOn) {
        ctx.fillStyle = isSelected ? 'rgba(250, 204, 21, 0.4)' : 'rgba(250, 204, 21, 0.25)';
        ctx.strokeStyle = isSelected ? '#facc15' : 'rgb(250, 204, 21)';
      } else {
        ctx.fillStyle = isSelected ? 'rgba(59, 130, 246, 0.3)' : 'rgba(59, 130, 246, 0.15)';
        ctx.strokeStyle = isSelected ? '#3b82f6' : 'rgb(59, 130, 246)';
      }

      ctx.fill();
      ctx.lineWidth = 2;
      ctx.stroke();

      if (room.polygon_coords.length > 0) {
        const centerX = room.polygon_coords.reduce((sum, p) => sum + p.x, 0) / room.polygon_coords.length * scale;
        const centerY = room.polygon_coords.reduce((sum, p) => sum + p.y, 0) / room.polygon_coords.length * scale;

        // Draw light icon or loading progress bar
        const iconSize = 24;
        if (isInCooldown) {
          // Draw horizontal progress bar
          const progress = cooldownProgress.get(room.id) || 0;
          const barWidth = 100;
          const barHeight = 4;
          const barX = centerX - barWidth / 2;
          const barY = centerY + 5;

          // Background bar
          ctx.fillStyle = 'rgba(100, 116, 139, 0.3)';
          ctx.fillRect(barX, barY, barWidth, barHeight);

          // Progress bar
          ctx.fillStyle = '#3b82f6';
          ctx.fillRect(barX, barY, barWidth * progress, barHeight);

          // Optional: add text
          ctx.fillStyle = '#3b82f6';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('Se procesează...', centerX, barY - 8);
        } else if (hasLightsOn) {
          // Draw yellow bulb icon (ON)
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(centerX, centerY - 20, iconSize / 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else if (roomDevices.length > 0) {
          // Draw gray bulb icon (OFF)
          ctx.fillStyle = '#6b7280';
          ctx.beginPath();
          ctx.arc(centerX, centerY - 20, iconSize / 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        if (!isInCooldown) {
          ctx.fillStyle = 'white';
          ctx.font = 'bold 14px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(room.name, centerX, centerY + 5);
        }
      }
    });
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    let x: number, y: number;

    if ('touches' in e) {
      const touch = e.touches[0] || e.changedTouches[0];
      x = touch.clientX - rect.left;
      y = touch.clientY - rect.top;
    } else {
      x = e.clientX - rect.left;
      y = e.clientY - rect.top;
    }

    const clickedRoom = rooms.find((room) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return false;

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

      return ctx.isPointInPath(path, x, y);
    });

    if (clickedRoom) {
      // Toggle lights in the room
      toggleRoomLights(clickedRoom.id);
      setSelectedRoom(clickedRoom.id);
      const centroid = getCentroid(clickedRoom.polygon_coords);
      setPopoverPosition({ x: centroid.x * scale, y: centroid.y * scale });
    }
  };

  useEffect(() => {
    drawCanvas();
  }, [rooms, selectedRoom, scale, devices]);

  useEffect(() => {
    const handleResize = () => {
      resizeCanvas();
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [rooms]);

  useEffect(() => {
    if (cooldownRooms.size > 0) {
      const interval = setInterval(() => {
        drawCanvas();
      }, 16);
      return () => clearInterval(interval);
    }
  }, [cooldownRooms, cooldownProgress, rooms, devices, scale, selectedRoom]);

  return (
    <div className="space-y-6">
      {/* Tab Navigation */}
      <div className="bg-slate-800 rounded-xl border border-slate-700 p-1 inline-flex gap-1">
        <button
          onClick={() => setActiveTab('visualization')}
          className={`px-6 py-3 rounded-lg font-semibold transition ${
            activeTab === 'visualization'
              ? 'bg-blue-600 text-white'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Vizualizare
        </button>
        <button
          onClick={() => setActiveTab('control')}
          className={`px-6 py-3 rounded-lg font-semibold transition ${
            activeTab === 'control'
              ? 'bg-blue-600 text-white'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Control Camere
        </button>
      </div>

      {/* Global Controls */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative">
          <button
            onClick={() => controlAllLights('off')}
            disabled={isCooldown}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Power className="w-4 h-4" />
            Stinge Toate Luminile
          </button>
          {isCooldown && globalProgress > 0 && (
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-red-900 rounded-b-lg overflow-hidden">
              <div
                className="h-full bg-red-400 transition-all duration-75"
                style={{ width: `${globalProgress * 100}%` }}
              ></div>
            </div>
          )}
        </div>
        <div className="relative">
          <button
            onClick={() => controlAllLights('on')}
            disabled={isCooldown}
            className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Lightbulb className="w-4 h-4" />
            Aprinde Toate Luminile
          </button>
          {isCooldown && globalProgress > 0 && (
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-green-900 rounded-b-lg overflow-hidden">
              <div
                className="h-full bg-green-400 transition-all duration-75"
                style={{ width: `${globalProgress * 100}%` }}
              ></div>
            </div>
          )}
        </div>
        {globalDevices.map((device) => (
          <div key={device.id} className="relative">
            <button
              onClick={() => controlGlobalDevice(device)}
              disabled={controllingDevice === device.id}
              className={`px-4 py-2 rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed ${
                device.action_type === 'pulse'
                  ? 'bg-blue-600 hover:bg-blue-700'
                  : 'bg-green-600 hover:bg-green-700'
              } text-white`}
            >
              {device.name}
            </button>
            {controllingDevice === device.id && globalProgress > 0 && (
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-slate-800 rounded-b-lg overflow-hidden">
                <div
                  className="h-full bg-blue-400 transition-all duration-75"
                  style={{ width: `${globalProgress * 100}%` }}
                ></div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Control Camere Tab */}
      {activeTab === 'control' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {rooms.map((room) => {
            const roomDevices = devices.filter(d => d.room_id === room.id);
            return (
              <RoomQuickPanel
                key={room.id}
                room={{ id: room.id, name: room.name, room_type: 'default' }}
                devices={roomDevices}
                onToggleRoom={toggleRoomLights}
                controllingRoom={controllingRoom === room.id}
              />
            );
          })}
        </div>
      )}

      {/* Vizualizare Tab */}
      {activeTab === 'visualization' && (
        <>
          {/* Mobile Room Selector */}
          <div className="mb-4 md:hidden bg-slate-800 rounded-xl border border-slate-700 p-4">
        <label className="block text-white text-sm font-medium mb-2">
          Selectează Camera:
        </label>
        <select
          value={selectedRoom || ''}
          onChange={(e) => {
            const roomId = e.target.value;
            setSelectedRoom(roomId || null);
            if (roomId) {
              const room = rooms.find(r => r.id === roomId);
              if (room) {
                const centroid = getCentroid(room.polygon_coords);
                setPopoverPosition({ x: centroid.x, y: centroid.y });
              }
            } else {
              setPopoverPosition(null);
            }
          }}
          className="w-full bg-slate-700 text-white border border-slate-600 rounded-lg px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">-- Selectează Camera --</option>
          {rooms.map((room) => (
            <option key={room.id} value={room.id}>
              {room.name}
            </option>
          ))}
        </select>
          </div>

          <div className="bg-slate-800 rounded-xl border border-slate-700 p-4">
        <img
          ref={imageRef}
          src={floorplanUrl}
          alt="Floorplan"
          className="hidden"
          onLoad={handleImageLoad}
        />
        <div className="relative w-full">
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            onTouchStart={handleCanvasClick}
            className="cursor-pointer w-full touch-manipulation"
            style={{ display: 'block', userSelect: 'none', WebkitUserSelect: 'none' }}
          />

          {selectedRoom && popoverPosition && (
            <div
              className="absolute bg-slate-700 border border-slate-600 rounded-lg p-4 shadow-xl z-10 min-w-[200px] max-w-[90vw] left-1/2 -translate-x-1/2 top-4"
            >
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-white font-semibold">
                  {rooms.find((r) => r.id === selectedRoom)?.name}
                </h3>
                <button
                  onClick={() => {
                    setSelectedRoom(null);
                    setPopoverPosition(null);
                  }}
                  className="text-slate-400 hover:text-white"
                >
                  ✕
                </button>
              </div>
              <div className="space-y-2">
                {getRoomDevices(selectedRoom).length === 0 ? (
                  <p className="text-sm text-slate-400 text-center py-2">Nu există dispozitive în această cameră.</p>
                ) : (
                  <>
                    {getRoomDevices(selectedRoom).map((device) => (
                      <div key={device.id} className="flex items-center justify-between bg-slate-800 p-3 rounded gap-2">
                        <span className="text-sm text-slate-300 font-medium">{device.name}</span>
                        {device.device_type === 'light' && (
                          <div className="flex items-center gap-2">
                            {(device.current_state?.status === 'on' || device.current_state?.state === 'on') ? (
                              <Lightbulb className="w-5 h-5 text-yellow-400" />
                            ) : (
                              <LightbulbOff className="w-5 h-5 text-gray-400" />
                            )}
                            <span className="text-xs text-slate-400">
                              {(device.current_state?.status === 'on' || device.current_state?.state === 'on') ? 'ON' : 'OFF'}
                            </span>
                          </div>
                        )}
                        {(device.device_type === 'gate' || device.device_type === 'door') && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              controlDevice(device, 'pulse');
                            }}
                            disabled={controllingDevice === device.id}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition disabled:opacity-50 touch-manipulation"
                          >
                            DESCHIDE
                          </button>
                        )}
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>
          )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
