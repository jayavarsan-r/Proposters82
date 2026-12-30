/** `gone`: this address takes nothing any more, so a new one is needed. */
export type UploadResult = 'sent' | 'failed' | 'gone' | 'stopped';

const PAUSES = [1000, 3000];

/** `fetch` cannot say how far an upload is, so this is the older way. */
function sendOnce(url: string, file: Blob, onPart: (part: number) => void, stop: AbortSignal): Promise<UploadResult> {
  return new Promise((resolve) => {
    const request = new XMLHttpRequest();
    request.open('PUT', url);
    request.setRequestHeader('Content-Type', 'image/jpeg');
    request.upload.onprogress = ({ loaded, total }) => onPart(total > 0 ? loaded / total : 0);
    request.onload = () => {
      if (request.status < 300) resolve('sent');
      // It arrived before, and only the answer was lost
      else if (/duplicate|already exists/i.test(request.responseText)) resolve('sent');
      else resolve(request.status < 500 && request.status !== 429 ? 'gone' : 'failed');
    };
    request.onerror = () => resolve('failed');
    request.onabort = () => resolve('stopped');
    stop.addEventListener('abort', () => request.abort(), { once: true });
    request.send(file);
  });
}

/** Sends a photo straight to the private store. Tries twice more by itself, because phones lose their connection. */
export async function uploadFile(url: string, file: Blob, onPart: (part: number) => void, stop: AbortSignal): Promise<UploadResult> {
  for (let tries = 0; ; tries += 1) {
    if (stop.aborted) return 'stopped';
    const result = await sendOnce(url, file, onPart, stop);
    const pause = PAUSES[tries];
    if (result !== 'failed' || pause === undefined) return result;
    onPart(0);
    await new Promise((resolve) => setTimeout(resolve, pause));
  }
}
