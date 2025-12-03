import React, { useState, useEffect } from 'react';
import { Plus, X, Zap, DoorOpen } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface GlobalDevice {
  id: string;
  name: string;
  device_type: string;
  action_type: string;
  api_type: string;
  connection_params: Record<string, any>;
  pulse_duration: number;
}

export function GlobalDeviceManager() {
  const [devices, setDevices] = useState<GlobalDevice[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    device_type: 'gate',
    action_type: 'pulse',
    api_type: 'shelly_cloud',
    cloudDeviceId: '',
    authKey: '',
    channel: '0',
    server: 'shelly-88-eu',
    customServer: '',
    pulse_duration: '1',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadDevices();
  }, []);

  const loadDevices = async () => {
    try {
      const { data, error } = await supabase
        .from('global_devices')
        .select('*')
        .order('created_at', { ascending: true });

      if (error) throw error;
      setDevices(data || []);
    } catch (error) {
      console.error('Error loading global devices:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');

      const connectionParams: Record<string, any> = {};

      if (formData.api_type === 'shelly_cloud') {
        connectionParams.cloudDeviceId = formData.cloudDeviceId;
        connectionParams.authKey = formData.authKey;
        connectionParams.channel = parseInt(formData.channel);
        connectionParams.server = formData.server === 'custom' ? formData.customServer : formData.server;
      }

      const { error } = await supabase.from('global_devices').insert({
        user_id: user.id,
        name: formData.name,
        device_type: formData.device_type,
        action_type: formData.action_type,
        api_type: formData.api_type,
        connection_params: connectionParams,
        pulse_duration: parseInt(formData.pulse_duration),
      });

      if (error) throw error;

      setFormData({
        name: '',
        device_type: 'gate',
        action_type: 'pulse',
        api_type: 'shelly_cloud',
        cloudDeviceId: '',
        authKey: '',
        channel: '0',
        server: 'shelly-88-eu',
        customServer: '',
        pulse_duration: '1',
      });
      setShowAddForm(false);
      loadDevices();
    } catch (error: any) {
      console.error('Error adding device:', error);
      alert('Eroare la adăugarea dispozitivului: ' + error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (deviceId: string) => {
    if (!confirm('Sigur vrei să ștergi acest dispozitiv?')) return;

    try {
      const { error } = await supabase
        .from('global_devices')
        .delete()
        .eq('id', deviceId);

      if (error) throw error;
      loadDevices();
    } catch (error: any) {
      console.error('Error deleting device:', error);
      alert('Eroare la ștergerea dispozitivului: ' + error.message);
    }
  };

  return (
    <div className="bg-slate-800 rounded-xl border border-slate-700 p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xl font-bold text-white flex items-center gap-2">
          <Zap className="w-5 h-5" />
          Dispozitive Globale
        </h3>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition"
        >
          {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showAddForm ? 'Anulează' : 'Adaugă Dispozitiv'}
        </button>
      </div>

      {devices.length > 0 && (
        <div className="mb-4 space-y-2">
          {devices.map((device) => (
            <div
              key={device.id}
              className="flex items-center justify-between p-3 bg-slate-700 rounded-lg"
            >
              <div className="flex items-center gap-3">
                <DoorOpen className="w-5 h-5 text-blue-400" />
                <div>
                  <p className="text-white font-medium">{device.name}</p>
                  <p className="text-xs text-slate-400">
                    {device.device_type} • {device.action_type === 'pulse' ? 'Impuls' : 'ON/OFF'}
                    {device.action_type === 'pulse' && ` • ${device.pulse_duration}s`}
                  </p>
                </div>
              </div>
              <button
                onClick={() => handleDelete(device.id)}
                className="p-2 hover:bg-slate-600 rounded-lg transition"
              >
                <X className="w-4 h-4 text-red-400" />
              </button>
            </div>
          ))}
        </div>
      )}

      {showAddForm && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Nume Buton
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Ex: Deschide Poarta Mare"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Tip Dispozitiv
            </label>
            <select
              value={formData.device_type}
              onChange={(e) => setFormData({ ...formData, device_type: e.target.value })}
              className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="gate">Poartă</option>
              <option value="door">Ușă Electrică</option>
              <option value="relay">Releu</option>
              <option value="switch">Întrerupător</option>
              <option value="motor">Motor</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Tip Acțiune
            </label>
            <select
              value={formData.action_type}
              onChange={(e) => setFormData({ ...formData, action_type: e.target.value })}
              className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="pulse">Impuls (ON → delay → OFF)</option>
              <option value="toggle">ON/OFF</option>
            </select>
          </div>

          {formData.action_type === 'pulse' && (
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Durată Impuls (secunde)
              </label>
              <input
                type="number"
                min="1"
                max="5"
                step="1"
                value={formData.pulse_duration}
                onChange={(e) => setFormData({ ...formData, pulse_duration: e.target.value })}
                className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Cloud Device ID
            </label>
            <input
              type="text"
              value={formData.cloudDeviceId}
              onChange={(e) => setFormData({ ...formData, cloudDeviceId: e.target.value })}
              required
              className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="ID din Shelly Cloud"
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
              className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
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
              className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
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
              className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                value={formData.customServer}
                onChange={(e) => setFormData({ ...formData, customServer: e.target.value })}
                required
                className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Ex: shelly-88-eu"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition disabled:opacity-50"
          >
            {saving ? 'Se salvează...' : 'Salvează Dispozitiv'}
          </button>
        </form>
      )}

      {devices.length === 0 && !showAddForm && (
        <p className="text-slate-400 text-center py-4">
          Nu există dispozitive globale. Adaugă primul dispozitiv.
        </p>
      )}
    </div>
  );
}
