import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Database = {
  public: {
    Tables: {
      floorplans: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          file_path: string;
          file_type: string;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['floorplans']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['floorplans']['Insert']>;
      };
      rooms: {
        Row: {
          id: string;
          floorplan_id: string;
          name: string;
          room_type: string;
          polygon_coords: { x: number; y: number }[];
          icon: string;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['rooms']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['rooms']['Insert']>;
      };
      devices: {
        Row: {
          id: string;
          room_id: string;
          name: string;
          device_type: string;
          api_type: string;
          connection_params: Record<string, any>;
          current_state: Record<string, any>;
          is_online: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['devices']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['devices']['Insert']>;
      };
      device_logs: {
        Row: {
          id: string;
          device_id: string;
          action: string;
          response: Record<string, any> | null;
          success: boolean;
          error_message: string | null;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['device_logs']['Row'], 'id' | 'created_at'>;
        Update: Partial<Database['public']['Tables']['device_logs']['Insert']>;
      };
    };
  };
};
