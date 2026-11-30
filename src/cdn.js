// Public Cloudflare R2 Global CDN base for ScreenBench style assets.
// Transparent cutout PNGs updated in v0.1.x are served directly from Vercel Edge CDN (`https://screenbench.dev/style-assets/...?v=4`)
// so both live Studio previews and copied AI prompts always get the crisp alpha-channel cutouts immediately.
export const ASSET_CDN_BASE = (
  process.env.APPBENCH_ASSET_CDN !== undefined
    ? process.env.APPBENCH_ASSET_CDN
    : 'https://cdn.screenbench.dev/style-assets'
).replace(/\/+$/, '');

export const CUTOUT_OVERRIDES = new Set([
  'bento/balance-3d.png',
  'bento/hourglass-3d.png',
  'calm/orb-3d.png',
  'crystal/suitcase-3d.png',
  'crystal/vip-shield-3d.png',
  'doodle/mascot-celebrate.png',
  'doodle/mascot-duo.png',
  'gamify/kettle-3d.png',
  'gamify/trophy-3d.png',
  'limeclub/camper-3d.png',
  'plush/knit-basket.png',
  'plush/knit-cat.png',
  'sunny/shiba-3d.png',
]);

export function rewriteAssetUrls(text, base = ASSET_CDN_BASE) {
  if (!text || !base) return text;
  let out = text;
  for (const rel of CUTOUT_OVERRIDES) {
    out = out.replaceAll(`/style-assets/${rel}`, `https://screenbench.dev/style-assets/${rel}?v=4`);
  }
  return out.replaceAll('/style-assets/', `${base}/`);
}
