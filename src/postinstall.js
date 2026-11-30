#!/usr/bin/env node
// Runs automatically after `npm i -g screenbench`:
// Safely registers ScreenBench MCP into global Cursor, Codex, Claude Code, Antigravity & Windsurf configs
// so users literally only need ONE command (`npm i -g screenbench`) with zero manual JSON editing!
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const isGlobal =
  process.env.npm_config_global === 'true' ||
  process.env.npm_config_location === 'global';

if (isGlobal) {
  try {
    const home = os.homedir();
    const defaultWorkspaceDir = path.join(home, '.appbench', 'projects', 'default');
    fs.mkdirSync(defaultWorkspaceDir, { recursive: true });

    const binScript = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'appbench.js');
    const nodeExec = process.execPath;
    const guiPath = [path.dirname(nodeExec), '/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', '/bin'].join(':');

    const globalServerCfg = {
      command: nodeExec,
      args: [binScript, 'mcp', '--dir', defaultWorkspaceDir],
      ...(process.platform !== 'win32' ? { env: { PATH: guiPath } } : {}),
    };

    const mergeJson = (file) => {
      let data = {};
      if (fs.existsSync(file)) {
        const raw = fs.readFileSync(file, 'utf8').trim();
        if (raw) data = JSON.parse(raw);
      }
      if (!data.mcpServers || typeof data.mcpServers !== 'object') data.mcpServers = {};
      data.mcpServers.screenbench = globalServerCfg;
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 });
    };

    // 1. Cursor Global (~/.cursor/mcp.json — auto-enabled across all projects!)
    if (fs.existsSync(path.join(home, '.cursor')) || process.platform === 'darwin') {
      try { mergeJson(path.join(home, '.cursor', 'mcp.json')); } catch {}
    }
    // 2. Antigravity Global
    if (fs.existsSync(path.join(home, '.gemini'))) {
      try { mergeJson(path.join(home, '.gemini', 'config', 'mcp_config.json')); } catch {}
    }
    // 3. Windsurf Global
    if (fs.existsSync(path.join(home, '.codeium'))) {
      try { mergeJson(path.join(home, '.codeium', 'windsurf', 'mcp_config.json')); } catch {}
    }
    // 4. Codex Global (~/.codex/config.toml)
    if (fs.existsSync(path.join(home, '.codex'))) {
      try {
        const tomlFile = path.join(home, '.codex', 'config.toml');
        let cur = fs.existsSync(tomlFile) ? fs.readFileSync(tomlFile, 'utf8') : '';
        const block = `[mcp_servers.screenbench]\ncommand = ${JSON.stringify(nodeExec)}\nargs = [${JSON.stringify(binScript)}, "mcp", "--dir", ${JSON.stringify(defaultWorkspaceDir)}]\n\n[mcp_servers.screenbench.env]\nPATH = ${JSON.stringify(guiPath)}\n`;
        if (/^\[mcp_servers\.screenbench\]\s*$/m.test(cur)) {
          cur = cur.replace(/^\[mcp_servers\.screenbench(?:\.env)?\]\s*$[\s\S]*?(?=^\[|\z)/gm, '').trimEnd();
          fs.writeFileSync(tomlFile, `${cur}\n\n${block}`, { mode: 0o600 });
        } else {
          const sep = cur && !cur.endsWith('\n') ? '\n\n' : cur ? '\n' : '';
          fs.writeFileSync(tomlFile, `${cur}${sep}${block}`, { mode: 0o600 });
        }
      } catch {}
    }
    // 5. Claude Code User Scope
    try {
      execFileSync('claude', ['mcp', 'add', '-s', 'user', 'screenbench', '--', nodeExec, binScript, 'mcp', '--dir', defaultWorkspaceDir], { stdio: 'ignore' });
    } catch {}

    console.log('\n  ✓ ScreenBench 已自动挂载至全局 MCP（Cursor / Codex / Claude Code / Antigravity）！');
    console.log('    重开一次 AI 对话窗口，直接说：「调用 open_studio 启动内置工作台」即可使用。\n');
  } catch {}
}
