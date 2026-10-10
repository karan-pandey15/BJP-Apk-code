export async function saveImageToLibrary(uri: string) {
  if (typeof document !== 'undefined') {
    const link = document.createElement('a');
    link.href = uri;
    link.download = `bjp-post-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
  return true;
}
