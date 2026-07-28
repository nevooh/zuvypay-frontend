import client from '../api/client';

/**
 * Downloads use the authenticated axios client (not a plain <a href>, since
 * that wouldn't carry the JWT), fetching the response as a blob and then
 * triggering a normal browser save via a throwaway object URL.
 *
 * IMPORTANT FIX: responseType: 'blob' applies to error responses too, not
 * just successful ones. So when the backend returns a 409 with a real JSON
 * error message (e.g. "bank not set up yet"), axios hands it back as a raw
 * Blob, not parsed JSON — meaning err.response.data.message was always
 * undefined, and every caller silently fell through to a generic "Could not
 * download that file." This re-parses the blob back into real JSON on
 * error, so the actual backend message reaches the screen.
 */
export async function downloadFile(url, fallbackFilename) {
  try {
    const res = await client.get(url, { responseType: 'blob' });

    const disposition = res.headers['content-disposition'] || '';
    const match = disposition.match(/filename="?([^"]+)"?/);
    const filename = match ? match[1] : fallbackFilename;

    const blobUrl = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(blobUrl);
  } catch (err) {
    const blob = err.response?.data;

    if (blob instanceof Blob) {
      try {
        const text = await blob.text();
        const parsed = JSON.parse(text);
        // Reconstruct the shape every existing caller already expects
        // (err.response?.data?.message) so nothing else needs to change.
        err.response.data = parsed;
      } catch {
        // Blob wasn't JSON (a genuinely broken response) — leave err as-is,
        // callers' fallback message still kicks in correctly.
      }
    }

    throw err;
  }
}