import { ApiError } from '@/api/client';
import { API_BASE_URL } from '@/api/config';
import { getAuthToken } from '@/auth/session';

export type GenerateAiVideoResult = {
  requestId?: string;
  videoUrl: string;
  fileName: string;
  contentType: string;
  fileSize?: number;
};

type GenerateAiVideoResponse = {
  success?: boolean;
  requestId?: string;
  status?: string;
  message?: string;
  video?: {
    url?: string;
    fileName?: string;
    contentType?: string;
  };
  result?: {
    video?: {
      url?: string;
      file_name?: string;
      content_type?: string;
      file_size?: number;
    };
  };
};

function videoGenUrl() {
  const root = API_BASE_URL.replace(/\/api\/?$/, '');
  return `${root}/genratevideo`;
}

function unwrapVideo(parsed: GenerateAiVideoResponse): GenerateAiVideoResult {
  const nested = parsed.result?.video;
  const direct = parsed.video;

  const videoUrl = String(
    direct?.url || nested?.url || '',
  ).trim();

  if (!videoUrl || !/^https?:\/\//i.test(videoUrl)) {
    throw new Error('Video generation did not return a valid MP4 URL.');
  }

  return {
    requestId: parsed.requestId,
    videoUrl,
    fileName: String(direct?.fileName || nested?.file_name || 'output.mp4'),
    contentType: String(
      direct?.contentType || nested?.content_type || 'video/mp4',
    ),
    fileSize: nested?.file_size,
  };
}

async function postGenerate(prompt: string, token: string | null) {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(videoGenUrl(), {
    method: 'POST',
    headers,
    body: JSON.stringify({ prompt: prompt.trim() }),
  });

  const text = await response.text();
  let parsed: GenerateAiVideoResponse | null = null;
  if (text) {
    try {
      parsed = JSON.parse(text) as GenerateAiVideoResponse;
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const message =
      parsed?.message ||
      (typeof parsed === 'object' && parsed && 'error' in parsed
        ? String((parsed as { error: unknown }).error)
        : `Video generation failed (${response.status})`);
    throw new ApiError(message, response.status, parsed);
  }

  if (!parsed) {
    throw new Error('Empty response from video generation service.');
  }

  return parsed;
}

function isComplete(status?: string) {
  const value = (status || '').toUpperCase();
  return value === 'COMPLETED' || value === 'SUCCESS' || value === 'DONE';
}

function isFailed(status?: string) {
  const value = (status || '').toUpperCase();
  return value === 'FAILED' || value === 'ERROR' || value === 'CANCELLED';
}

/** POST https://api.pracharpost.in/genratevideo */
export async function generateAiVideo(prompt: string): Promise<GenerateAiVideoResult> {
  const trimmed = prompt.trim();
  if (!trimmed) throw new Error('Enter a prompt to generate a video.');

  const token = await getAuthToken();
  const parsed = await postGenerate(trimmed, token);

  if (isFailed(parsed.status)) {
    throw new Error(parsed.message || 'Video generation failed.');
  }

  if (parsed.video?.url || parsed.result?.video?.url || isComplete(parsed.status)) {
    return unwrapVideo(parsed);
  }

  throw new Error(
    parsed.message || 'Video generation is still processing. Please try again shortly.',
  );
}
