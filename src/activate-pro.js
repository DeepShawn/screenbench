import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { PRO_DIR } from './project.js';

const TRUSTED_API_HOSTS = new Set(['screenbench.dev', 'www.screenbench.dev']);

function resolveApiOrigin() {
  const raw = (process.env.APPBENCH_API_ORIGIN || 'https://screenbench.dev').trim().replace(/\/+$/, '');
  const u = new URL(raw);
  if (process.env.APPBENCH_DEV_INSECURE === '1') return u.origin;
  if (u.protocol !== 'https:' || !TRUSTED_API_HOSTS.has(u.hostname)) {
    throw new Error(`Untrusted APPBENCH_API_ORIGIN: ${raw}`);
  }
  return u.origin;
}

function assertSafeDownloadUrl(urlStr) {
  const u = new URL(urlStr);
  if (process.env.APPBENCH_DEV_INSECURE === '1') return u.toString();
  if (u.protocol !== 'https:' || !TRUSTED_API_HOSTS.has(u.hostname)) {
    throw new Error(`拒绝从非官方安全域名下载资产包: ${u.origin}`);
  }
  return u.toString();
}

function copySafeTree(srcDir, dstDir) {
  fs.mkdirSync(dstDir, { recursive: true, mode: 0o700 });
  for (const name of fs.readdirSync(srcDir)) {
    const srcPath = path.join(srcDir, name);
    const dstPath = path.join(dstDir, name);
    const st = fs.lstatSync(srcPath);
    if (st.isSymbolicLink()) {
      throw new Error(`安全拦截：归档包包含非法符号链接 (${name})`);
    }
    if (st.isDirectory()) {
      copySafeTree(srcPath, dstPath);
    } else if (st.isFile()) {
      fs.copyFileSync(srcPath, dstPath);
    } else {
      throw new Error(`安全拦截：归档包包含非常规文件节点 (${name})`);
    }
  }
}

/**
 * Safely inspects & extracts a Pro `.tar.gz` archive into `PRO_DIR`:
 * - Blocks path traversal (`..`), absolute paths, backslashes, and unexpected top-level entries
 * - Extracts into a `0700` staging directory with `--no-same-owner --no-same-permissions`
 * - Rejects any symlink or special file via `fs.lstatSync` before copying whitelist directories
 */
export function extractProArchiveSafe(archivePath) {
  const resolvedArchive = path.resolve(archivePath);
  if (!fs.existsSync(resolvedArchive)) {
    throw new Error(`找不到归档文件: ${resolvedArchive}`);
  }

  const listOut = execFileSync('tar', ['-tzf', resolvedArchive], {
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });

  const allowedTop = new Set(['.', 'styles', 'fonts', 'manifest.json']);
  for (const rawLine of listOut.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const norm = line.replace(/^\.\//, '').replace(/\/+$/, '');
    if (!norm) continue;
    if (line.startsWith('/') || line.includes('\\')) {
      throw new Error(`安全拦截：归档包包含非法绝对路径 (${line})`);
    }
    const segs = norm.split('/');
    if (segs.some((s) => s === '..')) {
      throw new Error(`安全拦截：归档包包含目录穿越路径 (${line})`);
    }
    if (!allowedTop.has(segs[0])) {
      throw new Error(`安全拦截：归档包包含未授权顶层条目 (${segs[0]})`);
    }
  }

  const tmpStageRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-stage-'));
  try {
    const tarArgs = ['-xzf', resolvedArchive, '-C', tmpStageRoot];
    if (process.platform !== 'win32') {
      tarArgs.splice(2, 0, '--no-same-owner', '--no-same-permissions');
    }
    execFileSync('tar', tarArgs);

    // Verify zero symlinks or special nodes anywhere in staged tree
    const verifyNoSymlinks = (dir) => {
      for (const name of fs.readdirSync(dir)) {
        const p = path.join(dir, name);
        const st = fs.lstatSync(p);
        if (st.isSymbolicLink() || (!st.isFile() && !st.isDirectory())) {
          throw new Error(`安全拦截：拒绝解压包含符号链接或特殊文件的归档 (${name})`);
        }
        if (st.isDirectory()) verifyNoSymlinks(p);
      }
    };
    verifyNoSymlinks(tmpStageRoot);

    fs.mkdirSync(PRO_DIR, { recursive: true, mode: 0o700 });
    for (const sub of ['styles', 'fonts']) {
      const sDir = path.join(tmpStageRoot, sub);
      if (fs.existsSync(sDir) && fs.lstatSync(sDir).isDirectory()) {
        copySafeTree(sDir, path.join(PRO_DIR, sub));
      }
    }
    const mf = path.join(tmpStageRoot, 'manifest.json');
    if (fs.existsSync(mf) && fs.lstatSync(mf).isFile()) {
      fs.copyFileSync(mf, path.join(PRO_DIR, 'manifest.json'));
    }
  } finally {
    fs.rmSync(tmpStageRoot, { recursive: true, force: true });
  }
}

function getHardwareDeviceId() {
  let rawHw = '';
  try {
    if (process.platform === 'darwin') {
      const out = execFileSync('ioreg', ['-rd1', '-c', 'IOPlatformExpertDevice'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      const m = out.match(/"IOPlatformUUID"\s*=\s*"([^"]+)"/);
      if (m) rawHw = m[1];
    } else if (process.platform === 'linux') {
      for (const p of ['/etc/machine-id', '/var/lib/dbus/machine-id']) {
        if (fs.existsSync(p)) {
          rawHw = fs.readFileSync(p, 'utf8').trim();
          if (rawHw) break;
        }
      }
    } else if (process.platform === 'win32') {
      const out = execFileSync('reg', ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      const m = out.match(/MachineGuid\s+REG_SZ\s+(\S+)/i);
      if (m) rawHw = m[1];
    }
  } catch {}

  if (!rawHw) {
    const idFile = path.join(os.homedir(), '.appbench', '.device-id');
    try {
      if (fs.existsSync(idFile)) {
        rawHw = fs.readFileSync(idFile, 'utf8').trim();
      } else {
        rawHw = `${os.hostname()}:${os.platform()}:${os.arch()}:${crypto.randomUUID()}`;
        fs.mkdirSync(path.dirname(idFile), { recursive: true, mode: 0o700 });
        fs.writeFileSync(idFile, rawHw, { mode: 0o600 });
      }
    } catch {
      rawHw = `${os.hostname()}:${os.platform()}:${os.arch()}:${os.userInfo().username}`;
    }
  }

  return crypto.createHash('sha256').update(`sb-hw-v1:${rawHw}`).digest('hex').slice(0, 32);
}

export async function activatePro(rawKey, { throwOnError = false, silent = false } = {}) {
  const fail = (msg) => {
    if (throwOnError) throw new Error(msg);
    console.error(msg);
    process.exit(1);
  };
  const log = (...args) => {
    if (!silent) console.log(...args);
  };

  const licenseKey = String(rawKey || '').trim().toUpperCase();
  if (!/^(?:SCREENBENCH|APPBENCH)-PRO-[A-Z0-9]{8,40}$/.test(licenseKey)) {
    return fail('用法: screenbench activate SCREENBENCH-PRO-XXXXXXXX');
  }

  let apiOrigin;
  try {
    apiOrigin = resolveApiOrigin();
  } catch (err) {
    return fail(err.message);
  }

  const deviceId = getHardwareDeviceId();
  const deviceName = `${os.hostname()} (${os.platform()}-${os.arch()})`.slice(0, 72);

  log(`正在验证授权码并校验本机设备指纹 …`);
  const res = await fetch(`${apiOrigin}/api/pro/cli-activate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ licenseKey, deviceId, deviceName }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok || !data.proArchiveUrl) {
    return fail(`激活失败：${data.error || `HTTP ${res.status}`}`);
  }

  let safeArchiveUrl;
  try {
    safeArchiveUrl = assertSafeDownloadUrl(data.proArchiveUrl);
  } catch (err) {
    return fail(`激活失败：${err.message}`);
  }

  const quotaInfo = data.devicesUsed && data.maxDevices ? `（已绑定设备 ${data.devicesUsed}/${data.maxDevices} 台）` : '';
  log(`授权验证通过${quotaInfo}，正在通过加密签名通道下载 ScreenBench Pro 商业资产包…`);
  const dlRes = await fetch(safeArchiveUrl);
  if (!dlRes.ok) {
    return fail(`下载 Pro 资产包失败（HTTP ${dlRes.status}）`);
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-pro-'));
  const tmpFile = path.join(tmpDir, 'pro.tar.gz');
  try {
    const buf = Buffer.from(await dlRes.arrayBuffer());
    if (buf.length < 128 || buf.length > 150 * 1024 * 1024) {
      throw new Error('下载的归档包大小异常');
    }
    fs.writeFileSync(tmpFile, buf, { mode: 0o600, flag: 'wx' });
    extractProArchiveSafe(tmpFile);
    fs.writeFileSync(
      path.join(PRO_DIR, 'license.json'),
      JSON.stringify({ licenseKey, deviceId, activatedAt: new Date().toISOString() }, null, 2),
      { mode: 0o600 },
    );
  } catch (err) {
    return fail(`安装失败：${err?.message || err}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const count = fs.existsSync(path.join(PRO_DIR, 'styles')) ? fs.readdirSync(path.join(PRO_DIR, 'styles')).length : 0;
  log(`\n  ✓ ScreenBench Pro 激活成功！已安装至 ${PRO_DIR} ${quotaInfo}`);
  log(`    - 已永久解锁 ${count} 套商业 Pro 风格，重启工作台或 MCP 会话即可直接使用。\n`);
  return { ok: true, count, devicesUsed: data.devicesUsed || 1, maxDevices: data.maxDevices || 2, licenseKey };
}
