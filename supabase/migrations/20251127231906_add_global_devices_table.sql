/*
  # Add Global Devices Table

  1. New Tables
    - `global_devices`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references auth.users)
      - `name` (text) - Custom button name
      - `device_type` (text) - Type: gate, door, relay, switch, motor, etc.
      - `action_type` (text) - 'pulse' or 'toggle'
      - `api_type` (text) - shelly_cloud, mqtt, etc.
      - `connection_params` (jsonb) - API connection parameters
      - `pulse_duration` (integer) - Duration in seconds for pulse actions
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
  
  2. Security
    - Enable RLS on `global_devices` table
    - Add policy for authenticated users to manage their own global devices
*/

CREATE TABLE IF NOT EXISTS global_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  device_type text NOT NULL,
  action_type text NOT NULL DEFAULT 'toggle',
  api_type text NOT NULL,
  connection_params jsonb DEFAULT '{}'::jsonb,
  pulse_duration integer DEFAULT 1,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE global_devices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own global devices"
  ON global_devices
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own global devices"
  ON global_devices
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own global devices"
  ON global_devices
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own global devices"
  ON global_devices
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);
