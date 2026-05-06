#!/usr/bin/env node
import { readFileSync, writeFileSync, existsSync } from 'fs';

const [,, agent, status, extra] = process.argv;
const file = 'wiggum/status.json';
const s = JSON.parse(readFileSync(file, 'utf8'));

const resultFileMap = {
  'tdd-agent':            'wiggum/results/tdd.json',
  'developer-agent':      'wiggum/results/developer.json',
  'runtime-checker-agent':'wiggum/results/runtime.json',
  'code-reviewer-agent':  'wiggum/results/review.json',
  'demo-agent':           'wiggum/results/demo.json',
  'git-committer-agent':  'wiggum/results/git.json',
  'retrospective-agent':  'wiggum/results/retrospective.json',
};

if (agent && status) {
  s.pipeline[agent] = status;
  if (status === 'running') {
    // Sla de echte starttijd op — wordt gebruikt om result-JSON te patchen bij done
    s.phaseStartedAt = new Date().toISOString();
  }
  if (status === 'done' || status === 'failed') {
    // Patch result-JSON met echte gemeten timestamps — nooit vertrouwen op wat de agent schrijft
    const rf = resultFileMap[agent];
    if (rf && s.phaseStartedAt && existsSync(rf)) {
      try {
        const d = JSON.parse(readFileSync(rf, 'utf8'));
        const end = new Date().toISOString();
        d.startedAt = s.phaseStartedAt;
        d.completedAt = end;
        d.durationSeconds = Math.round((new Date(end) - new Date(s.phaseStartedAt)) / 1000);
        writeFileSync(rf, JSON.stringify(d, null, 2));
      } catch(_) {}
    }
    s.phaseStartedAt = null;
  }
}

if (extra) Object.assign(s, JSON.parse(extra));
s.lastUpdate = new Date().toISOString();
writeFileSync(file, JSON.stringify(s, null, 2));

// Read duration from result files (gebruikt resultFileMap van boven)
function readDuration(agentKey) {
  const path = resultFileMap[agentKey];
  if (!path || !existsSync(path)) return null;
  try {
    const d = JSON.parse(readFileSync(path, 'utf8'));
    if (d.startedAt && d.completedAt) {
      const sec = Math.round((new Date(d.completedAt) - new Date(d.startedAt)) / 1000);
      return isNaN(sec) ? null : sec;
    }
    return d.durationSeconds ?? null;
  } catch(_) { return null; }
}
function fmtDur(sec) {
  if (sec == null) return '';
  return sec >= 60 ? `${Math.floor(sec/60)}m ${sec%60}s` : `${sec}s`;
}

// Regenerate wiggum/progress.html
const icons  = { idle: '⬜', running: '🔄', done: '✅', failed: '❌', skipped: '⏭️' };
const colors = { idle: '#8b949e', running: '#d29922', done: '#3fb950', failed: '#f85149', skipped: '#8b949e' };

const ctx = s.currentTask
  ? `<p class="section">OpenSpec context</p>
<table>
  <tr><td>Change</td><td><strong>${s.task || '—'}</strong></td></tr>
  <tr><td>Spec</td><td>${s.currentSpec || '<span style="color:#8b949e">—</span>'}</td></tr>
  <tr><td>Task group</td><td>${s.currentTaskGroup || '<span style="color:#8b949e">—</span>'}</td></tr>
  <tr><td>Task</td><td><strong>${s.currentTask}</strong></td></tr>
  <tr><td>Agent</td><td>${s.currentTaskAgent || '<span style="color:#8b949e">—</span>'}</td></tr>
</table>`
  : (s.task ? `<p class="section">OpenSpec context</p><table><tr><td>Change</td><td><strong>${s.task}</strong></td></tr></table>` : '');

const rows = Object.entries(s.pipeline).map(([k, v]) => {
  const dur = v === 'done' || v === 'failed' ? fmtDur(readDuration(k)) : v === 'running' ? '🔄' : '';
  return `<tr><td>${icons[v] || '⬜'} <strong>${k}</strong></td><td style="color:${colors[v] || '#8b949e'}">${v}</td><td style="color:#8b949e;text-align:right">${dur}</td></tr>`;
}).join('');
const loopRows = Object.entries(s.loops || {}).map(([k, n]) =>
  `<tr><td>${k.replace('dev_', 'dev ↔ ')}</td><td>${n}${n > 1 ? ' ⚠️' : ''}</td></tr>`
).join('');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="refresh" content="3">
<title>Wiggum — ${s.task || 'idle'}</title>
<style>
  body { font-family: system-ui, sans-serif; max-width: 600px; margin: 40px auto; padding: 0 20px;
         background: #0d1117; color: #c9d1d9; }
  h1 { color: #58a6ff; margin-bottom: 4px; }
  .meta { color: #8b949e; font-size: 0.85em; margin-bottom: 24px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
  td { padding: 7px 10px; border-bottom: 1px solid #21262d; font-size: 0.95em; }
  tr:last-child td { border-bottom: none; }
  .section { color: #8b949e; font-size: 0.75em; text-transform: uppercase;
             letter-spacing: .08em; margin: 16px 0 6px; }
</style>
</head>
<body>
<h1>🦆 Wiggum</h1>
<p class="meta">Last update: ${new Date(s.lastUpdate).toLocaleTimeString()} &nbsp;·&nbsp; <em>Auto-refresh every 3s</em></p>
${ctx}
<p class="section">Pipeline</p>
<table><tr><th>Agent</th><th>Status</th><th style="text-align:right">Tijd</th></tr>${rows}</table>
<p class="section">Loop counts (> 1 = rework needed)</p>
<table>${loopRows}</table>
</body></html>`;
writeFileSync('wiggum/progress.html', html);
