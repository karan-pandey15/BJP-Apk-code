/**
 * Web: download the composed video blob only (never an overlay PNG / image).
 */
export async function saveVideoToLibrary(uri: string, fileName?: string): Promise<boolean> {
  if (typeof document === 'undefined') return false;

  const value = String(uri ?? '').trim();
  if (!value) return false;

  // Hard guard: never trigger an image download from the video save path
  if (
    value.startsWith('data:image') ||
    /\.(png|jpe?g|gif|webp)(\?|$)/i.test(value.split('#')[0] ?? value)
  ) {
    throw new Error('Refusing to download an image from the video save path.');
  }

  let ext = 'webm';
  const nameHint = (fileName || '').toLowerCase();
  if (nameHint.endsWith('.mp4')) ext = 'mp4';
  else if (nameHint.endsWith('.mov')) ext = 'mov';
  else if (nameHint.endsWith('.webm')) ext = 'webm';
  else if (value.includes('video/mp4')) ext = 'mp4';

  const downloadName = fileName?.includes('.')
    ? fileName
    : `bjp-edited-video-${Date.now()}.${ext}`;

  const link = document.createElement('a');
  link.href = value;
  link.download = downloadName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  return true;
}

export async function persistVideoCopy(uri: string, _namePrefix = 'bjp-video'): Promise<string> {
  return uri;
}
