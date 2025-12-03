import React, { useState } from 'react';
import { Plus, X, Zap, Lightbulb, Thermometer, Power, DoorOpen } from 'lucide-react';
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

interface DeviceManagerProps {
  roomId: string;
  devices: Device[];
  onDeviceAdded: () => void;
}

const DEVICE_TYPES = [
  { value: 'light', label: 'Lumină', icon: Lightbulb },
  { value: 'gate', label: 'Poartă', icon: DoorOpen },
  { value: 'door', label: 'Ușă Electrică', icon: DoorOpen },
  { value: 'switch', label: 'Întrerupător', icon: Power },
  { value: 'sensor', label: 'Senzor', icon: Thermometer },
  { value: 'relay', label: 'Releu', icon: Zap },
];

const API_TYPES = [
  { value: 'shelly', label: 'Shelly (Local IP)' },
  { value: 'shelly_cloud', label: 'Shelly Cloud' },
  { value: 'tuya', label: 'Tuya' },
  { value: 'mqtt', label: 'MQTT' },
  { value: 'sonoff', label: 'Sonoff' },
  { value: 'custom', label: 'Custom API' },
];

export function DeviceManager({ roomId, devices, onDeviceAdded }: DeviceManagerProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    device_type: 'light',
    api_type: 'shelly_cloud',
    ip: '',
    token: '',
    endpoint: '',
    deviceId: '',
    topic: '',
    switchId: '0',
    cloudDeviceId: '',
    authKey: '',
    channel: '0',
    server: 'shelly-88-eu',
    customServer: '',
    pulseDuration: '1',
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const connectionParams: Record<string, any> = {};

      if (formData.api_type === 'shelly') {
        connectionParams.ip = formData.ip;
        connectionParams.switchId = parseInt(formData.switchId);
      } else if (formData.api_type === 'shelly_cloud') {
        connectionParams.cloudDeviceId = formData.cloudDeviceId;
        connectionParams.authKey = formData.authKey;
        connectionParams.channel = parseInt(formData.channel);
        connectionParams.server = formData.server === 'custom' ? formData.customServer : formData.server;
        if (formData.device_type === 'gate' || formData.device_type === 'door') {
          connectionParams.pulseDuration = parseInt(formData.pulseDuration);
        }
      } else if (formData.api_type === 'tuya') {
        connectionParams.endpoint = formData.endpoint;
        connectionParams.token = formData.token;
        connectionParams.deviceId = formData.deviceId;
      } else if (formData.api_type === 'mqtt') {
        connectionParams.endpoint = formData.endpoint;
        connectionParams.topic = formData.topic;
      } else {
        connectionParams.endpoint = formData.endpoint;
        connectionParams.token = formData.token;
      }

      const { error } = await supabase.from('devices').insert({
        room_id: roomId,
        name: formData.name,
        device_type: formData.device_type,
        api_type: formData.api_type,
        connection_params: connectionParams,
        current_state: {},
        is_online: false,
      });

      if (error) throw error;

      setFormData({
        name: '',
        device_type: 'light',
        api_type: 'shelly_cloud',
        ip: '',
        token: '',
        endpoint: '',
        deviceId: '',
        topic: '',
        switchId: '0',
        cloudDeviceId: '',
        authKey: '',
        channel: '0',
        server: 'shelly-88-eu',
        customServer: '',
        pulseDuration: '1',
      });
      setShowAddForm(false);
      onDeviceAdded();
    } catch (error: any) {
      console.error('Error adding device:', error);
      alert('Eroare la adăugarea dispozitivului: ' + error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-white flex items-center gap-2">
          <Zap className="w-5 h-5" />
          Dispozitive ({devices.length})
        </h3>
        {!showAddForm && (
          <button
            onClick={() => setShowAddForm(true)}
            className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-lg transition"
          >
            <Plus className="w-4 h-4" />
            Adaugă Dispozitiv
          </button>
        )}
      </div>

      {showAddForm && (
        <div className="bg-slate-700 rounded-lg p-4 border border-slate-600">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Nume Dispozitiv
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
                className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Ex: Lumină Living"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Tip Dispozitiv
                </label>
                <select
                  value={formData.device_type}
                  onChange={(e) => setFormData({ ...formData, device_type: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {DEVICE_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Tip API
                </label>
                <select
                  value={formData.api_type}
                  onChange={(e) => setFormData({ ...formData, api_type: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {API_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {formData.api_type === 'shelly' && (
              <>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Adresă IP
                  </label>
                  <input
                    type="text"
                    value={formData.ip}
                    onChange={(e) => setFormData({ ...formData, ip: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="192.168.1.100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Switch ID
                  </label>
                  <input
                    type="number"
                    value={formData.switchId}
                    onChange={(e) => setFormData({ ...formData, switchId: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="0"
                  />
                </div>
              </>
            )}

            {formData.api_type === 'shelly_cloud' && (
              <>
                <div className="bg-blue-500/10 border border-blue-500/50 rounded-lg p-3 mb-2">
                  <p className="text-blue-300 text-sm">
                    Folosește Shelly Cloud API pentru acces global, fără expunerea routerului.
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Cloud Device ID
                  </label>
                  <input
                    type="text"
                    value={formData.cloudDeviceId}
                    onChange={(e) => setFormData({ ...formData, cloudDeviceId: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="DEVICE_ID din Shelly Cloud"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Auth Key
                  </label>
                  <input
                    type="text"
                    value={formData.authKey}
                    onChange={(e) => setFormData({ ...formData, authKey: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="AUTH_KEY din Shelly Cloud"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Channel
                  </label>
                  <input
                    type="number"
                    value={formData.channel}
                    onChange={(e) => setFormData({ ...formData, channel: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Server Shelly Cloud
                  </label>
                  <select
                    value={formData.server}
                    onChange={(e) => setFormData({ ...formData, server: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="shelly-25-eu">EU (shelly-25-eu)</option>
                    <option value="shelly-88-eu">EU2 (shelly-88-eu)</option>
                    <option value="shelly-103-us">US (shelly-103-us)</option>
                    <option value="shelly-25-ap">Asia-Pacific (shelly-25-ap)</option>
                    <option value="custom">Server Personalizat</option>
                  </select>
                </div>
                {formData.server === 'custom' && (
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">
                      Server Personalizat
                    </label>
                    <input
                      type="text"
                      value={formData.customServer || ''}
                      onChange={(e) => setFormData({ ...formData, customServer: e.target.value })}
                      required
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Ex: shelly-88-eu"
                    />
                    <p className="text-xs text-slate-400 mt-1">
                      Introdu doar prefixul serverului (ex: shelly-88-eu)
                    </p>
                  </div>
                )}
                {(formData.device_type === 'gate' || formData.device_type === 'door') && (
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">
                      Durată Impuls (secunde)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="5"
                      step="1"
                      value={formData.pulseDuration}
                      onChange={(e) => setFormData({ ...formData, pulseDuration: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <p className="text-xs text-slate-400 mt-1">
                      Durata impulsului pentru deschiderea porții (1-5 secunde)
                    </p>
                  </div>
                )}
              </>
            )}

            {formData.api_type === 'tuya' && (
              <>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Endpoint API
                  </label>
                  <input
                    type="text"
                    value={formData.endpoint}
                    onChange={(e) => setFormData({ ...formData, endpoint: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="https://openapi.tuyaeu.com"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Token
                  </label>
                  <input
                    type="text"
                    value={formData.token}
                    onChange={(e) => setFormData({ ...formData, token: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Access Token"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Device ID
                  </label>
                  <input
                    type="text"
                    value={formData.deviceId}
                    onChange={(e) => setFormData({ ...formData, deviceId: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Device ID"
                  />
                </div>
              </>
            )}

            {formData.api_type === 'mqtt' && (
              <>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    MQTT Endpoint
                  </label>
                  <input
                    type="text"
                    value={formData.endpoint}
                    onChange={(e) => setFormData({ ...formData, endpoint: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="http://mqtt-bridge.local/publish"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Topic
                  </label>
                  <input
                    type="text"
                    value={formData.topic}
                    onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="home/living/light"
                  />
                </div>
              </>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition disabled:opacity-50"
              >
                {saving ? 'Se salvează...' : 'Salvează Dispozitiv'}
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 bg-slate-600 hover:bg-slate-500 text-white rounded-lg transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
