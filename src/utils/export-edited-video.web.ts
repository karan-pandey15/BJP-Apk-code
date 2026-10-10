/**
 * Web: burn overlays + clip into a real downloadable video via Canvas + MediaRecorder.
 * Draws editor layers directly each frame (reliable). Optional overlay PNG is a fallback.
 */

import {
  paintEditorLayers,
  preloadEditorLayerImages,
} from '@/utils/draw-editor-layers.web';
import type { ExportEditedVideoInput, ExportEditedVideoResult } from '@/utils/export-edited-video.types';

function pickMimeType(): { mimeType: string; ext: string } {
  const candidates: { mimeType: string; ext: string }[] = [
    { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
    { mimeType: 'video/mp4', ext: 'mp4' },
  ];
  for (const item of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(item.mimeType)) {
      return item;
    }
  }
  return { mimeType: 'video/webm', ext: 'webm' };
}

function loadVideo(uri: string): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.playsInline = true;
    video.muted = true;
    video.preload = 'auto';
    video.src = uri;
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(video);
    };
    const fail = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Unable to load video for export.'));
    };
    const cleanup = () => {
      video.removeEventListener('loadeddata', finish);
      video.removeEventListener('canplay', finish);
      video.removeEventListener('error', fail);
    };
    video.addEventListener('loadeddata', finish);
    video.addEventListener('canplay', finish);
    video.addEventListener('error', fail);
    void video.play().then(() => video.pause()).catch(() => undefined);
  });
}

function loadImage(uri: string): Promise<HTMLImageElement | null> {
  if (!uri) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = uri;
  });
}

function seekVideo(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve) => {
    if (Math.abs(video.currentTime - time) < 0.05) {
      resolve();
      return;
    }
    const onSeeked = () => {
      video.removeEventListener('seeked', onSeeked);
      resolve();
    };
    video.addEventListener('seeked', onSeeked);
    try {
      video.currentTime = Math.max(0, time);
    } catch {
      resolve();
    }
  });
}

export async function exportEditedVideo(
  input: ExportEditedVideoInput,
): Promise<ExportEditedVideoResult> {
  if (typeof document === 'undefined' || typeof MediaRecorder === 'undefined') {
    throw new Error('Video export needs a browser that supports MediaRecorder.');
  }

  const width = input.width ?? 1080;
  const height = input.height ?? 1080;
  const trimStart = Math.max(0, input.trimStart || 0);
  let trimEnd = Math.max(trimStart + 0.5, input.trimEnd || trimStart + 0.5);

  const video = await loadVideo(input.videoUri);
  if (Number.isFinite(video.duration) && video.duration > 0) {
    trimEnd = Math.min(trimEnd, video.duration);
  }

  const layers = (input.layers ?? []).filter((layer) => !layer.hidden);
  const imageCache = layers.length ? await preloadEditorLayerImages(layers) : new Map();
  const overlay =
    !layers.length && input.overlayPngUri ? await loadImage(input.overlayPngUri) : null;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas is not available for video export.');
  }

  const { mimeType, ext } = pickMimeType();
  const stream = canvas.captureStream(30);

  try {
    const anyVideo = video as HTMLVideoElement & {
      captureStream?: () => MediaStream;
      mozCaptureStream?: () => MediaStream;
    };
    const vStream = anyVideo.captureStream?.() ?? anyVideo.mozCaptureStream?.();
    vStream?.getAudioTracks().forEach((track) => {
      if (track.enabled) stream.addTrack(track);
    });
  } catch {
    // Audio optional
  }

  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: input.quality === 'medium' ? 4_000_000 : 10_000_000,
  });

  const recorded = new Promise<Blob>((resolve, reject) => {
    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) chunks.push(event.data);
    };
    recorder.onerror = () => reject(new Error('Video recording failed.'));
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType.split(';')[0] }));
  });

  await seekVideo(video, trimStart);
  video.muted = true;
  await video.play();

  recorder.start(100);

  const startedAt = performance.now();
  const clipMs = Math.max(500, (trimEnd - trimStart) * 1000);

  await new Promise<void>((resolve) => {
    const draw = () => {
      const elapsed = performance.now() - startedAt;
      const t = trimStart + elapsed / 1000;

      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, width, height);

      const vw = video.videoWidth || width;
      const vh = video.videoHeight || height;
      const scale = Math.min(width / vw, height / vh);
      const dw = vw * scale;
      const dh = vh * scale;
      const dx = (width - dw) / 2;
      const dy = (height - dh) / 2;
      try {
        ctx.drawImage(video, dx, dy, dw, dh);
      } catch {
        // tainted / not ready frame
      }

      if (layers.length) {
        paintEditorLayers(ctx, layers, imageCache);
      } else if (overlay) {
        ctx.drawImage(overlay, 0, 0, width, height);
      }

      if (t >= trimEnd - 0.02 || elapsed >= clipMs || video.ended) {
        video.pause();
        resolve();
        return;
      }
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  });

  await new Promise((r) => setTimeout(r, 120));
  if (recorder.state !== 'inactive') recorder.stop();
  video.pause();

  const blob = await recorded;
  stream.getTracks().forEach((track) => track.stop());

  if (!blob.size) {
    throw new Error('Exported video was empty. Try again.');
  }

  const uri = URL.createObjectURL(blob);
  return { uri, mimeType: blob.type || mimeType, ext };
}
