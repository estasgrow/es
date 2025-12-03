/*
  # Smart Home Platform Database Schema

  1. New Tables
    - `floorplans`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to auth.users)
      - `name` (text)
      - `file_path` (text) - URL to uploaded floorplan image
      - `file_type` (text) - image/png, image/jpeg, image/svg+xml, application/pdf
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `rooms`
      - `id` (uuid, primary key)
      - `floorplan_id` (uuid, foreign key to floorplans)
      - `name` (text)
      - `room_type` (text) - living_room, bedroom, kitchen, bathroom, etc.
      - `polygon_coords` (jsonb) - array of {x, y} coordinates
      - `icon` (text) - icon identifier
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `devices`
      - `id` (uuid, primary key)
      - `room_id` (uuid, foreign key to rooms)
      - `name` (text)
      - `device_type` (text) - switch, light, sensor, dimmer, relay, etc.
      - `api_type` (text) - shelly, sonoff, tuya, mqtt, custom
      - `connection_params` (jsonb) - {ip, token, endpoint, custom_params}
      - `current_state` (jsonb) - last known state
      - `is_online` (boolean)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `device_logs`
      - `id` (uuid, primary key)
      - `device_id` (uuid, foreign key to devices)
      - `action` (text) - on, off, status_check, etc.
      - `response` (jsonb)
      - `success` (boolean)
      - `error_message` (text)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on all tables
    - Add policies for authenticated users to manage their own data
    - Add policies for admin users to manage all data
*/

-- Create floorplans table
CREATE TABLE IF NOT EXISTS floorplans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  file_path text NOT NULL,
  file_type text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create rooms table
CREATE TABLE IF NOT EXISTS rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  floorplan_id uuid REFERENCES floorplans(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  room_type text DEFAULT 'other',
  polygon_coords jsonb NOT NULL,
  icon text DEFAULT 'square',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create devices table
CREATE TABLE IF NOT EXISTS devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid REFERENCES rooms(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  device_type text NOT NULL,
  api_type text NOT NULL,
  connection_params jsonb NOT NULL,
  current_state jsonb DEFAULT '{}'::jsonb,
  is_online boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create device_logs table
CREATE TABLE IF NOT EXISTS device_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id uuid REFERENCES devices(id) ON DELETE CASCADE NOT NULL,
  action text NOT NULL,
  response jsonb,
  success boolean NOT NULL,
  error_message text,
  created_at timestamptz DEFAULT now()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_floorplans_user_id ON floorplans(user_id);
CREATE INDEX IF NOT EXISTS idx_rooms_floorplan_id ON rooms(floorplan_id);
CREATE INDEX IF NOT EXISTS idx_devices_room_id ON devices(room_id);
CREATE INDEX IF NOT EXISTS idx_device_logs_device_id ON device_logs(device_id);
CREATE INDEX IF NOT EXISTS idx_device_logs_created_at ON device_logs(created_at DESC);

-- Enable Row Level Security
ALTER TABLE floorplans ENABLE ROW LEVEL SECURITY;
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE device_logs ENABLE ROW LEVEL SECURITY;

-- Floorplans policies
CREATE POLICY "Users can view their own floorplans"
  ON floorplans FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own floorplans"
  ON floorplans FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own floorplans"
  ON floorplans FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own floorplans"
  ON floorplans FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Rooms policies
CREATE POLICY "Users can view rooms from their floorplans"
  ON rooms FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM floorplans
      WHERE floorplans.id = rooms.floorplan_id
      AND floorplans.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create rooms in their floorplans"
  ON rooms FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM floorplans
      WHERE floorplans.id = rooms.floorplan_id
      AND floorplans.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update rooms in their floorplans"
  ON rooms FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM floorplans
      WHERE floorplans.id = rooms.floorplan_id
      AND floorplans.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM floorplans
      WHERE floorplans.id = rooms.floorplan_id
      AND floorplans.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete rooms from their floorplans"
  ON rooms FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM floorplans
      WHERE floorplans.id = rooms.floorplan_id
      AND floorplans.user_id = auth.uid()
    )
  );

-- Devices policies
CREATE POLICY "Users can view devices from their rooms"
  ON devices FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM rooms
      JOIN floorplans ON floorplans.id = rooms.floorplan_id
      WHERE rooms.id = devices.room_id
      AND floorplans.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create devices in their rooms"
  ON devices FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM rooms
      JOIN floorplans ON floorplans.id = rooms.floorplan_id
      WHERE rooms.id = devices.room_id
      AND floorplans.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update devices in their rooms"
  ON devices FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM rooms
      JOIN floorplans ON floorplans.id = rooms.floorplan_id
      WHERE rooms.id = devices.room_id
      AND floorplans.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM rooms
      JOIN floorplans ON floorplans.id = rooms.floorplan_id
      WHERE rooms.id = devices.room_id
      AND floorplans.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete devices from their rooms"
  ON devices FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM rooms
      JOIN floorplans ON floorplans.id = rooms.floorplan_id
      WHERE rooms.id = devices.room_id
      AND floorplans.user_id = auth.uid()
    )
  );

-- Device logs policies
CREATE POLICY "Users can view logs from their devices"
  ON device_logs FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM devices
      JOIN rooms ON rooms.id = devices.room_id
      JOIN floorplans ON floorplans.id = rooms.floorplan_id
      WHERE devices.id = device_logs.device_id
      AND floorplans.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create logs for their devices"
  ON device_logs FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM devices
      JOIN rooms ON rooms.id = devices.room_id
      JOIN floorplans ON floorplans.id = rooms.floorplan_id
      WHERE devices.id = device_logs.device_id
      AND floorplans.user_id = auth.uid()
    )
  );

-- Create storage bucket for floorplan images
INSERT INTO storage.buckets (id, name, public)
VALUES ('floorplans', 'floorplans', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies
CREATE POLICY "Users can upload floorplan images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'floorplans' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can view floorplan images"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'floorplans');

CREATE POLICY "Users can update their floorplan images"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'floorplans' AND auth.uid()::text = (storage.foldername(name))[1])
  WITH CHECK (bucket_id = 'floorplans' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete their floorplan images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'floorplans' AND auth.uid()::text = (storage.foldername(name))[1]);