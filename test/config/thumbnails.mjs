/**
 * Preloaded into serve()'s server: VideoPlayer's thumbnails, which IPX fetches
 * from YouTube and Vimeo, are answered with test/fixtures/video-thumbnail.png instead.
 */
import { readFileSync } from 'node:fs';

const HOSTS = ['i.ytimg.com', 'i.vimeocdn.com'];
const image = readFileSync(
  new URL('../fixtures/video-thumbnail.png', import.meta.url),
);
const { fetch } = globalThis;

globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (!HOSTS.includes(url.hostname)) return fetch(input, init);
  return new Response(image, {
    headers: { 'content-type': 'image/png' },
  });
};
