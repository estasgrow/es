import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface DeviceControlRequest {
  deviceId: string;
  action: 'on' | 'off' | 'toggle' | 'status' | 'pulse';
  apiType: string;
  deviceType?: string;
  connectionParams: {
    ip?: string;
    token?: string;
    endpoint?: string;
    deviceId?: string;
    cloudDeviceId?: string;
    authKey?: string;
    channel?: number;
    server?: string;
    pulseDuration?: number;
    [key: string]: any;
  };
}

async function controlShellyDevice(
  ip: string,
  action: string,
  switchId: number = 0
): Promise<any> {
  let url: string;

  if (action === 'status') {
    url = `http://${ip}/rpc/Switch.GetStatus?id=${switchId}`;
  } else {
    const onValue = action === 'on' ? 'true' : 'false';
    url = `http://${ip}/rpc/Switch.Set?id=${switchId}&on=${onValue}`;
  }

  const response = await fetch(url, { method: 'GET' });
  return await response.json();
}

async function controlShellyCloudDevice(
  cloudDeviceId: string,
  authKey: string,
  action: string,
  channel: number = 0,
  server: string = 'shelly-25-eu',
  pulseDuration?: number
): Promise<any> {
  const endpoint = `https://${server}.shelly.cloud/device/relay/control`;

  if (action === 'status') {
    const statusEndpoint = `https://${server}.shelly.cloud/device/status`;
    const response = await fetch(statusEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: `id=${encodeURIComponent(cloudDeviceId)}&auth_key=${encodeURIComponent(authKey)}`,
    });
    return await response.json();
  } else if (action === 'pulse') {
    const duration = pulseDuration || 1;

    const onResponse = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: `id=${encodeURIComponent(cloudDeviceId)}&auth_key=${encodeURIComponent(authKey)}&channel=${channel}&turn=on`,
    });

    await new Promise(resolve => setTimeout(resolve, duration * 1000));

    const offResponse = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: `id=${encodeURIComponent(cloudDeviceId)}&auth_key=${encodeURIComponent(authKey)}&channel=${channel}&turn=off`,
    });

    return await offResponse.json();
  } else {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: `id=${encodeURIComponent(cloudDeviceId)}&auth_key=${encodeURIComponent(authKey)}&channel=${channel}&turn=${action}`,
    });

    return await response.json();
  }
}

async function controlTuyaDevice(
  endpoint: string,
  token: string,
  deviceId: string,
  action: string
): Promise<any> {
  const commands: Record<string, any> = {
    on: { commands: [{ code: 'switch_led', value: true }] },
    off: { commands: [{ code: 'switch_led', value: false }] },
    status: null,
  };

  const url = action === 'status'
    ? `${endpoint}/v1.0/devices/${deviceId}/status`
    : `${endpoint}/v1.0/devices/${deviceId}/commands`;

  const response = await fetch(url, {
    method: action === 'status' ? 'GET' : 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: action !== 'status' ? JSON.stringify(commands[action]) : undefined,
  });

  return await response.json();
}

async function controlMQTTDevice(
  endpoint: string,
  topic: string,
  action: string
): Promise<any> {
  const payload = action === 'on' ? 'ON' : 'OFF';
  
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ topic, payload }),
  });

  return await response.json();
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const { deviceId, action, apiType, connectionParams }: DeviceControlRequest = await req.json();

    let result: any;
    let success = true;
    let errorMessage: string | null = null;

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    try {
      switch (apiType.toLowerCase()) {
        case 'shelly':
          if (!connectionParams.ip) {
            throw new Error('IP address is required for Shelly devices');
          }
          result = await controlShellyDevice(
            connectionParams.ip,
            action,
            connectionParams.switchId || 0
          );
          break;

        case 'shelly_cloud':
          if (!connectionParams.cloudDeviceId || !connectionParams.authKey) {
            throw new Error('Cloud Device ID and Auth Key are required for Shelly Cloud');
          }
          result = await controlShellyCloudDevice(
            connectionParams.cloudDeviceId,
            connectionParams.authKey,
            action,
            connectionParams.channel || 0,
            connectionParams.server || 'shelly-25-eu',
            connectionParams.pulseDuration
          );
          break;

        case 'tuya':
          if (!connectionParams.endpoint || !connectionParams.token || !connectionParams.deviceId) {
            throw new Error('Endpoint, token, and deviceId are required for Tuya devices');
          }
          result = await controlTuyaDevice(
            connectionParams.endpoint,
            connectionParams.token,
            connectionParams.deviceId,
            action
          );
          break;

        case 'mqtt':
          if (!connectionParams.endpoint || !connectionParams.topic) {
            throw new Error('Endpoint and topic are required for MQTT devices');
          }
          result = await controlMQTTDevice(
            connectionParams.endpoint,
            connectionParams.topic,
            action
          );
          break;

        case 'sonoff':
          result = { message: 'Sonoff integration coming soon' };
          break;

        default:
          throw new Error(`Unsupported API type: ${apiType}`);
      }
    } catch (error) {
      success = false;
      errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      result = { error: errorMessage };
    }

    // Update device state in database
    if (success && action !== 'status' && action !== 'pulse') {
      try {
        const newState = {
          status: action,
          state: action,
          last_updated: new Date().toISOString(),
        };

        await fetch(`${supabaseUrl}/rest/v1/devices?id=eq.${deviceId}`, {
          method: 'PATCH',
          headers: {
            'apikey': supabaseKey,
            'Authorization': `Bearer ${supabaseKey}`,
            'Content-Type': 'application/json',
            'Prefer': 'return=minimal',
          },
          body: JSON.stringify({
            current_state: newState,
            is_online: true,
          }),
        });
      } catch (dbError) {
        console.error('Failed to update device state in database:', dbError);
      }
    }

    return new Response(
      JSON.stringify({
        success,
        deviceId,
        action,
        result,
        errorMessage,
        timestamp: new Date().toISOString(),
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Invalid request format',
      }),
      {
        status: 400,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  }
});