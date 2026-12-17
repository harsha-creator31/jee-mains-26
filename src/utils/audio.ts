/**
 * Converts a base64 audio payload into a Blob Object URL so audio playback
 * works consistently across Safari (macOS/iOS), Chrome, Edge, and Firefox.
 */
export function base64ToAudioUrl(base64: string, mimeType = 'audio/wav'): string {
  const byteChars = atob(base64);
  const bytes = new Uint8Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) {
    bytes[i] = byteChars.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}
