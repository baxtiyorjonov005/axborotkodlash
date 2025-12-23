
/* === Shannon–Fano (kengaytirilgan) === */
function buildFrequency(text) {
  const m = new Map();
  for (const ch of text) m.set(ch, (m.get(ch) || 0) + 1);
  return m;
}
function sortByFreq(freq) {
  return Array.from(freq.entries()).sort((a, b) => b[1] - a[1]);
}

// Returns codes and also steps (groups during splitting) for animation
function shannonFanoWithSteps(list) {
  const codes = {};
  const steps = [];
  function split(arr, prefix) {
    steps.push({ arr: arr.map(x => x[0]), prefix });
    if (arr.length === 1) { codes[arr[0][0]] = prefix || '0'; return; }
    const total = arr.reduce((s, v) => s + v[1], 0);
    let acc = 0, idx = 0;
    for (let i = 0; i < arr.length; i++) { acc += arr[i][1]; if (acc >= total / 2) { idx = i; break; } }
    const left = arr.slice(0, idx + 1);
    const right = arr.slice(idx + 1);
    split(left, prefix + '0');
    if (right.length) split(right, prefix + '1');
  }
  split(list, '');
  return { codes, steps };
}

function encode(text, codes) { let out = ''; for (const c of text) out += (codes[c] || ''); return out; }
function decode(bits, codes) { const rev = {}; for (const k in codes) rev[codes[k]] = k; let res = '', buf = ''; for (const b of bits) { buf += b; if (rev[buf]) { res += rev[buf]; buf = ''; } } return res; }

// Build simple binary tree from code map for SVG drawing
function buildTreeFromCodes(codes) {
  const root = { name: null, left: null, right: null };
  for (const ch in codes) { const code = codes[ch]; let node = root; for (const b of code) { if (b === '0') { if (!node.left) node.left = { name: null, left: null, right: null }; node = node.left; } else { if (!node.right) node.right = { name: null, left: null, right: null }; node = node.right; } } node.name = ch; }
  return root;
}

// compute positions (simple algorithm): x = inorder index, y = depth * vgap
function layoutTree(root) {
  let x = 0; const nodes = [];
  function dfs(n, depth) { if (!n) return; dfs(n.left, depth + 1); const cx = x++; nodes.push({ node: n, depth, x: cx }); dfs(n.right, depth + 1); }
  dfs(root, 0);
  const maxDepth = Math.max(0, ...nodes.map(n => n.depth));
  // normalize x to svg width later
  return { nodes, maxDepth };
}

function renderSvg(root) {
  const svg = document.getElementById('treeSvg'); while (svg.firstChild) svg.removeChild(svg.firstChild);
  if (!root) return;
  const { nodes, maxDepth } = layoutTree(root);
  if (nodes.length === 0) return;
  const width = svg.clientWidth || 800;
  const height = svg.clientHeight || 260;
  const hgap = width / (nodes.length + 1);
  const vgap = Math.max(60, height / (maxDepth + 2));
  const nodeMap = new Map();
  nodes.forEach(n => {
    const cx = (n.x + 1) * hgap;
    const cy = (n.depth + 1) * vgap;
    nodeMap.set(n.node, { x: cx, y: cy });
  });
  // draw links
  nodes.forEach(n => {
    const p = nodeMap.get(n.node);
    if (n.node.left) { const c = nodeMap.get(n.node.left); const line = document.createElementNS('http://www.w3.org/2000/svg', 'line'); line.setAttribute('x1', p.x); line.setAttribute('y1', p.y); line.setAttribute('x2', c.x); line.setAttribute('y2', c.y); line.setAttribute('stroke', 'rgba(255,255,255,0.08)'); line.setAttribute('stroke-width', '1.5'); svg.appendChild(line); }
    if (n.node.right) { const c = nodeMap.get(n.node.right); const line = document.createElementNS('http://www.w3.org/2000/svg', 'line'); line.setAttribute('x1', p.x); line.setAttribute('y1', p.y); line.setAttribute('x2', c.x); line.setAttribute('y2', c.y); line.setAttribute('stroke', 'rgba(255,255,255,0.08)'); line.setAttribute('stroke-width', '1.5'); svg.appendChild(line); }
  });
  // draw nodes
  nodes.forEach(n => {
    const p = nodeMap.get(n.node);
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    const circ = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circ.setAttribute('cx', p.x); circ.setAttribute('cy', p.y); circ.setAttribute('r', 18); circ.setAttribute('fill', 'rgba(255,255,255,0.03)'); circ.setAttribute('stroke', 'rgba(255,255,255,0.06)');
    const txt = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    txt.setAttribute('x', p.x); txt.setAttribute('y', p.y + 5); txt.setAttribute('font-size', '12'); txt.setAttribute('text-anchor', 'middle'); txt.setAttribute('fill', 'var(--text)');
    txt.textContent = n.node.name ? (n.node.name === ' ' ? '␣' : n.node.name) : '';
    g.appendChild(circ); g.appendChild(txt); svg.appendChild(g);
  });
}

// UI logic
const inputText = document.getElementById('inputText');
const freqsArea = document.getElementById('freqsArea');
const codesTable = document.getElementById('codesTable');
const encodedArea = document.getElementById('encodedArea');
const decodedArea = document.getElementById('decodedArea');
const charCount = document.getElementById('charCount');
const avgBits = document.getElementById('avgBits');
const encLen = document.getElementById('encLen');
const fileInput = document.getElementById('fileInput');
let current = { codes: {}, enc: '', steps: [] };

function renderFreqs(list) { freqsArea.innerHTML = ''; for (const [ch, f] of list) { const d = document.createElement('div'); d.className = 'freq-item'; d.innerHTML = `<strong>${escapeHtml(ch === ' ' ? 'space' : ch)}</strong> <span style="float:right;color:var(--muted)">${f}</span>`; freqsArea.appendChild(d); } }
function renderCodes(list, codes) { codesTable.innerHTML = ''; for (const [ch, f] of list) { const tr = document.createElement('tr'); tr.innerHTML = `<td>${escapeHtml(ch === ' ' ? 'space' : ch)}</td><td>${f}</td><td><code>${codes[ch]}</code></td>`; codesTable.appendChild(tr); } }
function escapeHtml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

document.getElementById('buildBtn').addEventListener('click', () => {
  const text = inputText.value || '';
  const freq = buildFrequency(text);
  const list = sortByFreq(freq);
  charCount.textContent = text.length;
  renderFreqs(list);
  const res = shannonFanoWithSteps(list);
  current.codes = res.codes; current.steps = res.steps; current.enc = '';
  renderCodes(list, current.codes);
  avgBits.textContent = (list.reduce((s, [c, f]) => s + f * (current.codes[c] || 0).length, 0) / Math.max(1, text.length)).toFixed(3);
  encodedArea.textContent = '—'; decodedArea.textContent = '—'; encLen.textContent = '—';
  // svg
  const tree = buildTreeFromCodes(current.codes);
  renderSvg(tree);
});

document.getElementById('encodeBtn').addEventListener('click', () => {
  if (!Object.keys(current.codes).length) { alert('Avval jadval yarating.'); return; }
  const text = inputText.value || '';
  current.enc = encode(text, current.codes);
  encodedArea.textContent = current.enc || '—'; encLen.textContent = current.enc.length;
});

document.getElementById('decodeBtn').addEventListener('click', () => {
  if (!current.enc) { alert('Avval kodlang.'); return; }
  decodedArea.textContent = decode(current.enc, current.codes);
});

document.getElementById('clearBtn').addEventListener('click', () => {
  inputText.value = ''; freqsArea.innerHTML = ''; codesTable.innerHTML = ''; encodedArea.textContent = '—'; decodedArea.textContent = '—'; avgBits.textContent = '—'; encLen.textContent = '—'; charCount.textContent = '0'; current = { codes: {}, enc: '', steps: [] }; const svg = document.getElementById('treeSvg'); while (svg.firstChild) svg.removeChild(svg.firstChild);
});

// file load
fileInput.addEventListener('change', (e) => {
  const f = e.target.files[0]; if (!f) return; const reader = new FileReader(); reader.onload = () => { inputText.value = reader.result; document.getElementById('buildBtn').click(); }; reader.readAsText(f);
});

// download codes as JSON
document.getElementById('downloadBtn').addEventListener('click', () => {
  if (!Object.keys(current.codes).length) { alert('Kod jadvali mavjud emas.'); return; }
  const blob = new Blob([JSON.stringify(current.codes, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'shannonfano_codes.json'; a.click(); URL.revokeObjectURL(url);
});

// animation: show splitting steps, highlight frequency list and svg nodes (basic)
let animInterval = null;
document.getElementById('animBtn').addEventListener('click', () => {
  if (!current.steps || current.steps.length === 0) { alert('Avval jadval yarating.'); return; }
  if (animInterval) { clearInterval(animInterval); animInterval = null; document.getElementById('animBtn').textContent = 'Bosqichma-bosqich animatsiya'; return; }
  const steps = current.steps; let i = 0; document.getElementById('animBtn').textContent = 'To‘xtatish';
  // show steps in freqsArea by coloring items
  const items = Array.from(freqsArea.children);
  animInterval = setInterval(() => {
    const s = steps[i];
    // highlight items in current step
    items.forEach(it => { it.style.opacity = '0.35'; });
    for (const ch of s.arr) {
      for (const it of items) { if (it.textContent.trim().startsWith(ch) || (ch === ' ' && it.textContent.includes('space'))) { it.style.opacity = '1'; it.style.boxShadow = 'inset 0 0 0 2px rgba(168,85,247,0.12)'; } }
    }
    i++; if (i >= steps.length) { clearInterval(animInterval); animInterval = null; document.getElementById('animBtn').textContent = 'Bosqichma-bosqich animatsiya'; }
  }, 900);
});

// helper: initial build
document.getElementById('buildBtn').click();

