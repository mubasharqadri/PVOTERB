import { language, translate } from '@/lib/locale';
export type Payload = Record<string, unknown>;
export function message(e: unknown) {
  return e instanceof Error ? e.message : 'Something went wrong. Try again.';
}
async function post(op: string, p: Payload, signal?: AbortSignal) {
  let response: Response;
  try {
    response = await fetch('/api/portal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-VoteRoll': '1' },
      body: JSON.stringify({ ...p, op }),
      cache: 'no-store',
      credentials: 'same-origin',
      signal,
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event('vr-expired'));
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || 'The request failed. Please try again.');
  }
  return response;
}
export async function api<T = { ok: boolean }>(
  op: string,
  p: Payload = {},
  signal?: AbortSignal,
): Promise<T> {
  return (await post(op, p, signal)).json();
}
export function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.download = name;
  a.href = url;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export async function download(op: string, values: Payload = {}) {
  const print = values.format === 'print';
  const viewer = print ? window.open('', '_blank') : null;
  if (viewer) {
    viewer.document.title = 'Paradise VoteRoll · Print';
    viewer.document.body.textContent = translate(language(values.locale), 'Preparing your A4 PDF…');
  }
  try {
    const response = await post(op, values);
    const blob = await response.blob();
    const name = response.headers.get('content-disposition')?.match(/filename="([^"]+)"/)?.[1] || 'VoteRoll';
    if (viewer && !viewer.closed) {
      const url = URL.createObjectURL(blob);
      viewer.addEventListener('pagehide', () => URL.revokeObjectURL(url), { once: true });
      const frame = viewer.document.createElement('iframe');
      frame.title = name;
      frame.style.cssText = 'border:0;position:fixed;inset:0;width:100vw;height:100vh';
      frame.onload = () => {
        setTimeout(() => {
          try {
            frame.contentWindow?.focus();
            frame.contentWindow?.print();
          } catch {
            /* The PDF viewer also has its own print control. */
          }
        }, 600);
      };
      frame.src = url;
      viewer.document.body.replaceChildren(frame);
    } else saveFile(blob, name);
    return print && !viewer
      ? 'Pop-ups blocked. Open the downloaded PDF to print it.'
      : print
        ? 'Print-ready PDF opened.'
        : 'Download ready.';
  } catch (e) {
    viewer?.close();
    throw e;
  }
}
export function readFile(file: File) {
  return new Promise<string>((resolve, reject) => {
    if (file.size > 3 * 1024 * 1024) return reject(new Error('Choose a file no larger than 3 MB.'));
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the file.'));
    reader.readAsDataURL(file);
  });
}
