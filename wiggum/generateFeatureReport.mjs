#!/usr/bin/env node
import { mkdirSync, writeFileSync, readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { createRequire } from 'module';
const _require = createRequire(import.meta.url);
const { formatAmsterdam } = _require('./formatAmsterdam.js');

const REPORTS_DIR = 'wiggum/reports';
const INDEX_FILE  = 'wiggum/report.html';

export function ensureReportsDir() {
  mkdirSync(REPORTS_DIR, { recursive: true });
}

export function generateFeatureReport(featureName, data = {}) {
  ensureReportsDir();
  const filePath = join(REPORTS_DIR, `${featureName}.html`);
  writeFileSync(filePath, buildFeatureHtml(featureName, data), 'utf8');
  return filePath;
}

export function buildFeatureHtml(featureName, data = {}) {
  const rawDate  = data.runDate || data.startedAt || new Date().toISOString();
  const retro    = data.retrospective ?? {};
  const { commit='—', health='—', badge='idle', why='',
          capabilities=[], taskGroups=[], pipeline={}, loops={} } = data;
  const demo             = data.demo             ?? [];
  const agentReports     = data.agentReports     ?? [];
  const issues           = data.issues           ?? retro.issues          ?? [];
  const wins             = data.wins             ?? retro.wins            ?? [];
  const recommendations  = data.recommendations  ?? retro.recommendations ?? [];
  const topRecommendation = data.topRecommendation ?? retro.topRecommendation ?? '';
  const phaseTiming       = data.phaseTiming      ?? retro.phaseTiming     ?? [];

  const formattedDate = _fmt(rawDate);

  const capRows = capabilities.length
    ? capabilities.map(c => `<tr><td>${e(c.name??c)}</td><td>${c.requirements??'—'}</td><td>${c.scenarios??'—'}</td></tr>`).join('')
    : '<tr><td colspan="3">—</td></tr>';

  const taskHtml = taskGroups.map(g => {
    const items = (g.tasks??[]).map(t => {
      if (typeof t==='string') return `<li>${e(t)}</li>`;
      const id = t.id!=null ? e(String(t.id)) : null;
      const lb = t.desc!=null ? e(String(t.desc)) : t.description!=null ? e(String(t.description)) : null;
      const tx = id&&lb ? `${id} — ${lb}` : id??lb??e(JSON.stringify(t));
      return `<li>${tx}${t.done?' ✅':''}</li>`;
    }).join('');
    return `<p><strong>${e(g.title)}</strong></p><ul>${items}</ul>`;
  }).join('');

  const ICONS = {idle:'⬜',running:'🔄',done:'✅',failed:'❌',skipped:'⏭️'};
  const pipeRows = Object.entries(pipeline).map(([ph,st]) =>
    `<tr><td>${ICONS[st]||'⬜'} ${e(ph)}</td><td>${e(st)}</td><td>${_dur(phaseTiming,ph)}</td><td>${loops[`dev_${ph}`]??'—'}</td></tr>`
  ).join('');

  const loopRows = Object.entries(loops).map(([k,n]) =>
    `<tr><td>${e(k.replace('dev_','dev ↔ '))}</td><td>${n}${n>1?' ⚠️':''}</td></tr>`
  ).join('');

  const demoRows = demo.map(s => {
    const img = s.screenshot ? `<img class="img-thumb" src="data:image/png;base64,${s.screenshot}" alt="${e(s.scenario??s.name??'')}" style="cursor:pointer" onclick="openLightbox(this.src)">` : '—';
    const scenario = s.scenario || s.name || '—';
    const result   = s.result   || (s.passed === true ? 'ok' : s.passed === false ? 'failed' : '—');
    return `<tr><td>${e(scenario)}</td><td><span class="badge ${e(result)}">${e(result)}</span></td><td>${img}</td><td>${e(s.notes??'')}</td></tr>`;
  }).join('');

  const agentReportHtml = agentReports.map(r => {
    const st  = r.status || '—';
    const bc  = {'done':'ok','approved':'ok','ok':'ok','needs-work':'needs-work','failed':'failed'}[st] || 'idle';
    const dur = r.durationSeconds != null ? (r.durationSeconds >= 60 ? `${Math.floor(r.durationSeconds/60)}m ${r.durationSeconds%60}s` : `${r.durationSeconds}s`) : '—';
    const skip = new Set(['startedAt','completedAt','durationSeconds','tokensUsed','agent']);
    const rows = Object.entries(r).filter(([k]) => !skip.has(k) && k !== 'status').map(([k,v]) => {
      if (Array.isArray(v)) {
        const items = v.map(item => typeof item === 'string' ? `<li>${e(item)}</li>` : `<li><pre style="margin:0;font-size:.8em;white-space:pre-wrap">${e(JSON.stringify(item,null,2))}</pre></li>`).join('');
        return `<tr><td style="width:130px;color:#8b949e">${e(k)}</td><td><ul style="margin:2px 0;padding-left:16px">${items}</ul></td></tr>`;
      }
      return `<tr><td style="width:130px;color:#8b949e">${e(k)}</td><td>${e(String(v??'—'))}</td></tr>`;
    }).join('');
    return `<details style="margin-bottom:8px;border:1px solid #30363d;border-radius:4px"><summary style="padding:6px 10px;cursor:pointer;background:#161b22;list-style:none;display:flex;justify-content:space-between"><span><strong>${e(r.agent)}</strong></span><span><span class="badge ${bc}">${e(st)}</span> <span style="color:#8b949e;font-size:.85em">${dur}</span></span></summary><div style="padding:8px 10px"><table>${rows}</table></div></details>`;
  }).join('');

  const issueRows = issues.map(i =>
    `<tr><td>${e(i.phase??'')}</td><td class="sev-${e(i.severity??'')}">${e(i.severity??'')}</td><td>${e(i.what??'')}</td><td>${e(i.how??'')}</td></tr>`
  ).join('');

  const CSS = `body{font-family:system-ui,sans-serif;max-width:960px;margin:40px auto;padding:0 20px;background:#0d1117;color:#c9d1d9}
  h1{color:#58a6ff}.back{display:inline-block;margin-bottom:20px;color:#58a6ff;text-decoration:none;font-size:.9em}
  .sec{border:1px solid #30363d;border-radius:6px;margin:16px 0;padding:12px 16px}
  .badge{display:inline-block;padding:2px 8px;border-radius:12px;font-size:.8em;font-weight:600}
  .badge.approved,.badge.done,.badge.ok,.badge.green{background:#1a4731;color:#3fb950}
  .badge.failed,.badge.red{background:#4d1a1a;color:#f85149}
  .badge.needs-work,.badge.yellow{background:#3d2a00;color:#d29922}
  table{width:100%;border-collapse:collapse;font-size:.88em;margin-top:8px}
  th{text-align:left;padding:6px 8px;background:#161b22;color:#8b949e;border-bottom:1px solid #30363d}
  td{padding:6px 8px;border-bottom:1px solid #21262d;vertical-align:top}
  .sev-high{color:#f85149;font-weight:600}.sev-medium{color:#d29922}
  .img-thumb{max-width:180px;border:1px solid #30363d;border-radius:4px;cursor:pointer}
  code{background:#161b22;padding:1px 5px;border-radius:4px;font-size:.9em}
  ul{margin:4px 0;padding-left:20px}li{margin:2px 0;font-size:.9em}
  .meta{color:#8b949e;font-size:.85em}
  #lightbox{display:none;position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,.85);z-index:999;align-items:center;justify-content:center}
  #lightbox.open{display:flex}#lightbox img{max-width:90%;max-height:90%;border-radius:6px;border:2px solid #30363d}
  details summary::-webkit-details-marker{display:none}`;

  return `<!DOCTYPE html><html lang="nl"><head><meta charset="UTF-8">
<title>Wiggum — ${e(featureName)}</title><style>${CSS}</style></head><body>
<a class="back" href="../report.html">← Terug naar overzicht</a>
<h1>🦆 ${e(featureName)}</h1>
<p class="meta">Commit: <code>${e(commit)}</code> &nbsp;·&nbsp; Run date: ${e(formattedDate)} &nbsp;·&nbsp; <span class="badge ${e(badge)}">${e(health)}</span></p>
<div class="sec"><h3>Why</h3>${why}</div>
<div class="sec"><h3>What</h3><table><tr><th>Capability</th><th>Requirements</th><th>Scenarios</th></tr>${capRows}</table></div>
<div class="sec"><h3>How</h3>${taskHtml||'<p>—</p>'}</div>
<div class="sec"><h3>Pipeline</h3><table><tr><th>Phase</th><th>Status</th><th>Duration</th><th>Loops</th></tr>${pipeRows}</table>${loopRows?`<table style="margin-top:12px"><tr><th>Loop</th><th>Count</th></tr>${loopRows}</table>`:''}</div>
<div class="sec"><h3>Demo</h3><table><tr><th>Scenario</th><th>Result</th><th>Screenshot</th><th>Notes</th></tr>${demoRows||'<tr><td colspan="4">—</td></tr>'}</table></div>
<div class="sec"><h3>Agent Reports</h3>${agentReportHtml||'<p style="color:#8b949e">—</p>'}</div>
<div class="sec"><h3>Retrospective</h3>
${wins.length?`<p><strong>Wins</strong></p><ul>${wins.map(w=>`<li>${e(w)}</li>`).join('')}</ul>`:''}
${issueRows?`<table><tr><th>Phase</th><th>Severity</th><th>Issue</th><th>Fix</th></tr>${issueRows}</table>`:''}
${topRecommendation?`<p><strong>Top recommendation:</strong> ${e(topRecommendation)}</p>`:''}
</div>
<div id="lightbox" onclick="closeLightbox()"><img id="lightbox-img" src="" alt=""></div>
<script>function openLightbox(src){var lb=document.getElementById('lightbox');document.getElementById('lightbox-img').src=src;lb.classList.add('open');}function closeLightbox(){var lb=document.getElementById('lightbox');lb.classList.remove('open');document.getElementById('lightbox-img').src='';}</script>
</body></html>`;
}

export function generateIndexReport(reportsDir=REPORTS_DIR, indexFile=INDEX_FILE) {
  let files = [];
  try { files = readdirSync(reportsDir).filter(f=>f.endsWith('.html')); } catch(_){}

  const EMOJI = {green:'🟢',approved:'🟢',done:'🟢',ok:'🟢',yellow:'🟡','needs-work':'🟡',red:'🔴',failed:'🔴'};

  const rows = files.map(filename => {
    const name = filename.replace(/\.html$/,'');
    let raw = '';
    try { raw = readFileSync(join(reportsDir,filename),'utf8'); } catch(_){}
    const commit   = (raw.match(/<code>([^<]+)<\/code>/)||['','—'])[1];
    const runDate  = (raw.match(/Run date:\s*([^&<]+)/)||['','—'])[1].trim();
    const bm       = raw.match(/<span class="badge ([^"]+)">([^<]+)<\/span>/);
    const bClass   = bm?bm[1]:'';
    const health   = bm?bm[2]:'—';
    const topRec   = (raw.match(/<p><strong>Top recommendation:<\/strong>\s*([^<]+)<\/p>/)||['','—'])[1].trim();
    const emoji    = EMOJI[bClass]??EMOJI[health?.toLowerCase()]??'⬜';
    return { name, commit, runDate, bClass, health, topRec, emoji };
  });

  const CSS2 = `body{font-family:system-ui,sans-serif;max-width:960px;margin:40px auto;padding:0 20px;background:#0d1117;color:#c9d1d9}
  h1,h2{color:#58a6ff}.meta{color:#8b949e;font-size:.85em;margin-bottom:24px}
  .badge{display:inline-block;padding:2px 8px;border-radius:12px;font-size:.8em;font-weight:600}
  .badge.approved,.badge.done,.badge.ok,.badge.green{background:#1a4731;color:#3fb950}
  .badge.failed,.badge.red{background:#4d1a1a;color:#f85149}
  .badge.needs-work,.badge.yellow{background:#3d2a00;color:#d29922}
  table{width:100%;border-collapse:collapse;font-size:.88em}
  th{text-align:left;padding:6px 8px;background:#161b22;color:#8b949e;border-bottom:1px solid #30363d}
  td{padding:6px 8px;border-bottom:1px solid #21262d;vertical-align:top}
  tr:last-child td{border-bottom:none}
  a{color:#58a6ff;text-decoration:none}a:hover{text-decoration:underline}
  code{background:#161b22;padding:1px 5px;border-radius:4px;font-size:.9em}
  section{border:1px solid #58a6ff33;border-radius:6px;padding:16px;margin-top:24px;background:#0d1a2a}`;

  const tableRows = rows.length
    ? rows.map(r=>`<tr><td><a href="reports/${e(r.name)}.html">${e(r.name)}</a></td><td>${e(r.runDate)}</td><td><code>${e(r.commit)}</code></td><td><span class="badge ${e(r.bClass)}">${e(r.health)}</span></td></tr>`).join('')
    : '<tr><td colspan="4">Geen rapporten gevonden</td></tr>';

  const summaryRows = rows.length
    ? rows.map(r=>`<tr><td><a href="reports/${e(r.name)}.html">${e(r.name)}</a></td><td>${r.emoji}</td><td>${e(r.topRec)}</td></tr>`).join('')
    : '<tr><td colspan="3">Geen rapporten gevonden</td></tr>';

  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">
<title>Wiggum Audit Log</title><style>${CSS2}</style></head><body>
<h1>🦆 Wiggum Audit Log</h1>
<p class="meta">Gegenereerd op: ${formatAmsterdam(new Date())}</p>
<table>
<tr><th>Feature</th><th>Run Date</th><th>Commit</th><th>Health</th></tr>
${tableRows}
</table>
<section id="summary"><h2>📋 Summary</h2>
<table><tr><th>Feature</th><th>Health</th><th>Top Recommendation</th></tr>
${summaryRows}</table></section>
</body></html>`;

  writeFileSync(indexFile, html, 'utf8');
  return rows.map(r=>r.name);
}

function _fmt(value) {
  if (value instanceof Date) return formatAmsterdam(value);
  const s = String(value);
  if (s.includes('(Amsterdam)')) return s;
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)||/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    try { return formatAmsterdam(s); } catch(_){}
  }
  return s;
}

function _dur(timing, phase) {
  const entry = (timing??[]).find(t=>t.phase===phase);
  if (!entry?.durationSeconds) return '—';
  const s = entry.durationSeconds;
  return s>=60 ? `${Math.floor(s/60)}m ${s%60}s` : `${s}s`;
}

function e(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
