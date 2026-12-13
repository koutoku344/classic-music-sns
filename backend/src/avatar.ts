export interface AvatarBucket {
  get(key: string): Promise<{ body: ReadableStream<Uint8Array> } | null>;
  put(key: string, data: ArrayBuffer, options: { httpMetadata: { contentType: string } }): Promise<unknown>;
  delete(key: string): Promise<void>;
}

const maxBytes = 512 * 1024;
const key = (id: string) => 'avatars/' + id + '.jpg';

// Only accept square JPEGs produced at the profile editor's output size.
function isAvatar(bytes: Uint8Array): boolean {
  const n = bytes.length;
  if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[n-2] !== 255 || bytes[n-1] !== 217) return false;
  const word = (i: number) => bytes[i] * 256 + bytes[i+1];
  let frame = false;
  for (let i = 2; i + 4 < n;) {
    if (bytes[i] !== 255) return false;
    const marker = bytes[i+1], length = word(i+2);
    if (length < 2 || i + 2 + length > n-2) return false;
    if (marker === 218) return frame && length >= 6 && i + 2 + length < n-2;
    if (marker === 192 || marker === 194) {
      if (frame || length < 11 || word(i+5) !== 384 || word(i+7) !== 384) return false;
      frame = true;
    } else if (![224, 225, 226, 238, 219, 196, 221, 254].includes(marker)) return false;
    i += 2 + length;
  }
  return false;
}

export async function writeAvatar(req: Request, bucket: AvatarBucket, userId: string, cors: Record<string,string>) {
  const headers = { ...cors, 'Cache-Control': 'no-store' };
  if (req.method === 'DELETE') {
    await bucket.delete(key(userId));
  } else {
    if (req.method !== 'PUT') return new Response(null, { status: 405, headers });
    if (req.headers.get('Content-Type') !== 'image/jpeg' || !req.body)
      return new Response(null, { status: 415, headers });
    const reader = req.body.getReader();
    const bytes = new Uint8Array(maxBytes);
    let length = 0;
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      if (length + chunk.value.length > maxBytes) {
        await reader.cancel();
        return new Response(null, { status: 413, headers });
      }
      bytes.set(chunk.value, length);
      length += chunk.value.length;
    }
    if (!isAvatar(bytes.subarray(0, length))) return new Response(null, { status: 400, headers });
    await bucket.put(key(userId), bytes.buffer.slice(0, length), { httpMetadata: { contentType: 'image/jpeg' } });
  }
  return new Response(null, { status: 204, headers });
}

export async function readAvatar(bucket: AvatarBucket, id: string, canSee: boolean, cors: Record<string,string>) {
  const headers = { ...cors, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
  const image = canSee ? await bucket.get(key(id)) : null;
  if (!image) return new Response(null, { status: 204, headers });
  return new Response(image.body, { headers: { ...headers, 'Content-Type': 'image/jpeg' } });
}
