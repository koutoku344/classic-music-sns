import assert from 'node:assert/strict';
import test from 'node:test';
import { createMediaClient, MediaFlowError, parseApiOrigin } from './media-flow.ts';

const origin = 'https://api.example.test';
const putUrl = 'https://objects.example.test/signed-test';
const id = 'media-from-test';
const sample = { bytes: 128, durationSeconds: 2.31 };
const reservation = { mediaId: id, uploadUrl: putUrl, headers: { 'Content-Type': 'audio/mp4' } };

test('requires an explicit HTTPS API origin', () => {
  assert.equal(parseApiOrigin(origin + '/'), origin);
  for (const value of [undefined, 'http://api.example.test', origin + '/me', origin + '?x=y', 'https://a:b@api.example.test']) {
    assert.equal(parseApiOrigin(value), null);
  }
});
test('uses Workers authentication, sends only the signed Content-Type to storage, then finalizes', async () => {
  const calls = [];
  const api = createMediaClient(origin, async () => 'test-token', async (url, init) => {
    assert.equal(init.headers.Authorization, 'Bearer test-token');
    assert.equal(init.redirect, 'error');
    calls.push([url, init.method, init.body ? JSON.parse(init.body) : null]);
    if (url.endsWith('/auth-check')) return Response.json({ status: 'authenticated', clerkUserId: 'test-user' });
    if (url.endsWith('/media/upload')) return Response.json(reservation, { status: 201 });
    if (url.endsWith('/read-url')) return Response.json({ readUrl: 'https://objects.example.test/read' });
    return new Response(null, { status: 200 });
  });
  await api.checkAuth();
  const saved = await api.uploadAudio(sample, async (url, headers) => {
    calls.push([url, 'PUT', headers]);
    return { ok: true, status: 200 };
  });
  assert.equal(saved, id);
  await api.checkReadable(saved);
  assert.deepEqual(calls, [
    [origin + '/auth-check', 'GET', null],
    [origin + '/media/upload', 'POST', { mediaType: 'audio', mimeType: 'audio/mp4', sizeBytes: 128 }],
    [putUrl, 'PUT', { 'Content-Type': 'audio/mp4' }],
    [origin + '/media/' + id + '/complete', 'POST', { durationSeconds: 2 }],
    [origin + '/media/' + id + '/read-url', 'POST', null],
  ]);
});
test('invalid media and unauthenticated calls never send a request', async () => {
  const api = createMediaClient(origin, async () => null, async () => assert.fail('unexpected API call'));
  const put = async () => assert.fail('unexpected upload');
  await assert.rejects(api.uploadAudio({ ...sample, bytes: 0 }, put), /サイズ/);
  await assert.rejects(api.uploadAudio({ ...sample, durationSeconds: 0 }, put), /録音時間/);
  await assert.rejects(api.checkAuth(), /ログイン/);
});
test('a failed signed PUT stops before finalization and retains the reservation ID', async () => {
  const paths = [];
  const api = createMediaClient(origin, async () => 'test-token', async url => {
    paths.push(new URL(url).pathname);
    return Response.json(reservation);
  });
  await assert.rejects(
    api.uploadAudio(sample, async () => ({ ok: false, status: 503 })),
    error => error instanceof MediaFlowError && error.mediaId === id && /503/.test(error.message),
  );
  assert.deepEqual(paths, ['/media/upload']);
});
