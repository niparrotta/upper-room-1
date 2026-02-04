import fs from 'fs';
import path from 'path';

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;
const ELEVENLABS_BASE_URL = 'https://api.elevenlabs.io/v1';

// Log API key status on module load
const keyPrefix = ELEVENLABS_API_KEY ? ELEVENLABS_API_KEY.substring(0, 12) + '...' : 'NOT SET';
console.log('[ElevenLabs] Module loaded with API key prefix:', keyPrefix);

export interface VoiceCloneResult {
  voiceId: string;
  name: string;
}

export interface TextToSpeechResult {
  audioBuffer: Buffer;
  contentType: string;
}

export async function cloneVoice(
  name: string,
  audioFilePath: string,
  description?: string
): Promise<VoiceCloneResult> {
  if (!ELEVENLABS_API_KEY) {
    throw new Error('ELEVENLABS_API_KEY is not configured');
  }

  console.log('[ElevenLabs] Attempting to clone voice:', name, 'from file:', audioFilePath);
  
  // Read the file as a buffer and use native FormData (works with Node.js fetch)
  const fileBuffer = fs.readFileSync(audioFilePath);
  const fileName = path.basename(audioFilePath);
  
  // Determine the correct MIME type based on file extension
  const ext = path.extname(audioFilePath).toLowerCase();
  const mimeTypes: Record<string, string> = {
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.webm': 'audio/webm',
    '.ogg': 'audio/ogg',
    '.m4a': 'audio/mp4',
    '.aac': 'audio/aac',
  };
  const mimeType = mimeTypes[ext] || 'audio/mpeg';
  
  // Use native FormData (available in Node 18+)
  const formData = new FormData();
  formData.append('name', name);
  formData.append('files', new Blob([fileBuffer], { type: mimeType }), fileName);
  if (description) {
    formData.append('description', description);
  }
  formData.append('remove_background_noise', 'true');

  console.log('[ElevenLabs] Sending voice clone request with file:', fileName, 'mimeType:', mimeType);
  
  const response = await fetch(`${ELEVENLABS_BASE_URL}/voices/add`, {
    method: 'POST',
    headers: {
      'xi-api-key': ELEVENLABS_API_KEY,
    },
    body: formData,
  });

  if (!response.ok) {
    const error = await response.text();
    console.error('[ElevenLabs] Voice cloning failed:', response.status, error);
    throw new Error(`ElevenLabs voice cloning failed (${response.status}): ${error}`);
  }
  
  console.log('[ElevenLabs] Voice cloning successful');

  const data = await response.json() as { voice_id: string; name: string };
  return {
    voiceId: data.voice_id,
    name: data.name,
  };
}

export async function textToSpeech(
  text: string,
  voiceId: string,
  modelId: string = 'eleven_multilingual_v2'
): Promise<TextToSpeechResult> {
  if (!ELEVENLABS_API_KEY) {
    throw new Error('ELEVENLABS_API_KEY is not configured');
  }

  const response = await fetch(`${ELEVENLABS_BASE_URL}/text-to-speech/${voiceId}`, {
    method: 'POST',
    headers: {
      'xi-api-key': ELEVENLABS_API_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      text,
      model_id: modelId,
      voice_settings: {
        stability: 0.5,
        similarity_boost: 0.75,
      },
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`ElevenLabs TTS failed: ${error}`);
  }

  const audioBuffer = Buffer.from(await response.arrayBuffer());
  const contentType = response.headers.get('content-type') || 'audio/mpeg';

  return { audioBuffer, contentType };
}

export async function getDefaultVoices(): Promise<Array<{ voice_id: string; name: string }>> {
  if (!ELEVENLABS_API_KEY) {
    throw new Error('ELEVENLABS_API_KEY is not configured');
  }

  const response = await fetch(`${ELEVENLABS_BASE_URL}/voices`, {
    headers: {
      'xi-api-key': ELEVENLABS_API_KEY,
    },
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`ElevenLabs get voices failed: ${error}`);
  }

  const data = await response.json() as { voices: Array<{ voice_id: string; name: string }> };
  return data.voices;
}

export async function deleteVoice(voiceId: string): Promise<boolean> {
  if (!ELEVENLABS_API_KEY) {
    throw new Error('ELEVENLABS_API_KEY is not configured');
  }

  const response = await fetch(`${ELEVENLABS_BASE_URL}/voices/${voiceId}`, {
    method: 'DELETE',
    headers: {
      'xi-api-key': ELEVENLABS_API_KEY,
    },
  });

  return response.ok;
}

export function isConfigured(): boolean {
  return !!ELEVENLABS_API_KEY;
}
