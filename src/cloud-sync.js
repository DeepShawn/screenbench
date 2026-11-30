import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PRO_DIR } from './project.js';
import { renderScreen } from './render.js';
import { rewriteAssetUrls } from './cdn.js';

const TRUSTED_API_HOSTS = new Set(['screenbench.dev', 'www.screenbench.dev']);

const INLINE_MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
};

function resolveCloudOrigin() {
  const raw = (process.env.APPBENCH_API_ORIGIN || 'https://screenbench.dev').trim().replace(/\/+$/, '');
  const u = new URL(raw);
  if (process.env.APPBENCH_DEV_INSECURE === '1') return u.origin;
  if (u.protocol !== 'https:' || !TRUSTED_API_HOSTS.has(u.hostname)) {
    throw new Error(`Untrusted APPBENCH_API_ORIGIN: ${raw}`);
  }
  return u.origin;
}

function makeStableProjectSlug(project) {
  const existing = String(project.state?.cloudSlug || '').trim();
  if (/^[a-z0-9][a-z0-9_-]{1,46}$/.test(existing)) return existing;

  const dirAbs = path.resolve(project.dir);
  const dirBase = path.basename(dirAbs);
  const rawHint =
    dirBase.toLowerCase() === 'design'
      ? `${project.state?.project || ''}-${path.basename(path.dirname(dirAbs))}`
      : `${project.state?.project || ''}-${dirBase}`;

  const ascii = rawHint
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const hash6 = crypto.createHash('sha256').update(dirAbs).digest('hex').slice(0, 6);
  const slug = `${ascii || 'proj'}-${hash6}`;
  try {
    project.setState({ cloudSlug: slug });
  } catch {}
  return slug;
}

function inlineLocalProjectAssets(html, projectDir) {
  const assetsRoot = path.join(projectDir, 'assets');
  if (!fs.existsSync(assetsRoot)) return html;
  let realBase;
  try {
    realBase = fs.realpathSync(assetsRoot);
  } catch {
    return html;
  }

  return html.replace(/(["'(])\/assets\/([^"')?#]+)(["')?#])/g, (full, pfx, relRaw, sfx) => {
    try {
      const decoded = decodeURIComponent(relRaw);
      const candidate = path.resolve(assetsRoot, decoded);
      const ext = path.extname(candidate).toLowerCase();
      const mime = INLINE_MIME[ext];
      if (!mime || !fs.existsSync(candidate)) return full;
      const realFile = fs.realpathSync(candidate);
      if (realFile !== realBase && !realFile.startsWith(realBase + path.sep)) return full;
      const st = fs.statSync(realFile);
      if (!st.isFile() || st.size > 320 * 1024) return full;
      const b64 = fs.readFileSync(realFile).toString('base64');
      return `${pfx}data:${mime};base64,${b64}${sfx === '?' || sfx === '#' ? '' : sfx}`;
    } catch {
      return full;
    }
  });
}

export async function syncProjectToCloud(project) {
  const licFile = path.join(PRO_DIR, 'license.json');
  if (!fs.existsSync(licFile)) {
    return {
      ok: false,
      status: 403,
      code: 'PRO_REQUIRED',
      error: '请先激活 Pro 授权码后再将项目同步至官网云空间。',
    };
  }

  let licenseKey = '';
  try {
    const lic = JSON.parse(fs.readFileSync(licFile, 'utf8'));
    licenseKey = String(lic?.licenseKey || '').trim().toUpperCase();
  } catch {}

  if (!licenseKey) {
    return {
      ok: false,
      status: 403,
      code: 'PRO_REQUIRED',
      error: '未检测到有效的本地 Pro 授权码，请重新激活后再试。',
    };
  }

  const rawScreens = project.screens();
  if (!rawScreens.length) {
    return {
      ok: false,
      status: 400,
      error: '当前项目还没有可同步的页面，请先生成至少 1 张屏幕。',
    };
  }

  const styleId = project.state.style || 'calm';
  const slug = makeStableProjectSlug(project);
  const name = String(project.state.project || slug).trim().slice(0, 80);

  const screens = rawScreens.slice(0, 12).map((sc) => {
    const frag = project.readScreen(sc.name) || '';
    let html = renderScreen({ styleId, fragment: frag, interactive: false, project });
    html = rewriteAssetUrls(html);
    html = inlineLocalProjectAssets(html, project.dir);
    return {
      name: sc.name,
      title: sc.title || sc.name,
      renderedHtml: html,
    };
  });

  const apiOrigin = resolveCloudOrigin();
  const res = await fetch(`${apiOrigin}/api/pro/projects`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-license-key': licenseKey,
    },
    body: JSON.stringify({
      action: 'sync',
      slug,
      name,
      style: styleId,
      screens,
    }),
    signal: AbortSignal.timeout(20_000),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    return {
      ok: false,
      status: res.status || 500,
      code: data?.code || 'SYNC_FAILED',
      error: data?.error || `云端同步失败（HTTP ${res.status}）`,
    };
  }

  try {
    project.setState({
      cloudSlug: data.slug || slug,
      cloudShareUrl: data.shareUrl || '',
      cloudSyncedAt: data.updatedAt || new Date().toISOString(),
    });
  } catch {}

  return {
    ok: true,
    slug: data.slug || slug,
    name: data.name || name,
    screenCount: data.screenCount || screens.length,
    updatedAt: data.updatedAt,
    boundAccount: data.boundAccount !== false,
    studioUrl: data.studioUrl,
    shareUrl: data.shareUrl,
  };
}
