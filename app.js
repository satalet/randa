import { calculate, formatResult } from './calc.js';

const exprEl = document.getElementById('expression');
const previewEl = document.getElementById('preview');
const historyList = document.getElementById('history-list');
const historyPanel = document.getElementById('history-panel');
const angleBtn = document.getElementById('angle-toggle');

let expression = '';
let angleMode = 'DEG';
let lastAnswer = null;
let memory = 0;
let history = [];

try {
  history = JSON.parse(localStorage.getItem('randa-history') || '[]');
} catch { history = []; }

const pretty = (s) => s
  .replace(/\*/g, '×')
  .replace(/\//g, '÷')
  .replace(/pi/g, 'π');

const raw = (s) => s.replace(/×/g, '*').replace(/÷/g, '/');

function render() {
  exprEl.textContent = pretty(expression) || '0';
  exprEl.classList.toggle('placeholder', !expression);
  updatePreview();
}

function updatePreview() {
  if (!expression) { previewEl.textContent = ''; return; }
  try {
    const value = calculate(raw(expression), angleMode);
    previewEl.textContent = '= ' + formatResult(value);
    previewEl.classList.remove('error');
  } catch {
    previewEl.textContent = '';
  }
}

function commit() {
  if (!expression) return;
  try {
    const value = calculate(raw(expression), angleMode);
    const formatted = formatResult(value);
    history.unshift({ expr: pretty(expression), result: formatted, angleMode });
    history = history.slice(0, 60);
    localStorage.setItem('randa-history', JSON.stringify(history));
    lastAnswer = value;
    expression = formatted;
    renderHistory();
    render();
    previewEl.textContent = '';
    flashEquals();
  } catch (e) {
    previewEl.textContent = e.message || 'Error';
    previewEl.classList.add('error');
    shake();
  }
}

function insert(text) {
  const mapped = { '×': '*', '÷': '/', '−': '-', '√': 'sqrt(', 'x²': '^2', 'xʸ': '^' }[text] ?? text;
  expression += mapped;
  render();
}

function backspace() {
  // Remove a whole function name if the expression ends with one.
  const fn = expression.match(/(sqrt|asin|acos|atan|sin|cos|tan|log|ln|abs|exp)\($/);
  expression = fn ? expression.slice(0, -fn[0].length) : expression.slice(0, -1);
  render();
}

function clearAll() {
  expression = '';
  previewEl.classList.remove('error');
  render();
}

function setAngleMode(mode) {
  angleMode = mode;
  angleBtn.textContent = angleMode;
  angleBtn.setAttribute('aria-pressed', angleMode === 'RAD');
}

function toggleAngle() {
  setAngleMode(angleMode === 'DEG' ? 'RAD' : 'DEG');
  updatePreview();
}

function renderHistory() {
  historyList.innerHTML = '';
  if (!history.length) {
    const li = document.createElement('li');
    li.className = 'history-empty';
    li.textContent = 'No calculations yet';
    historyList.appendChild(li);
    return;
  }
  for (const item of history) {
    const li = document.createElement('li');
    const e = document.createElement('button');
    e.className = 'history-expr';
    e.textContent = item.expr;
    e.title = 'Reuse expression';
    e.addEventListener('click', () => {
      if (item.angleMode === 'DEG' || item.angleMode === 'RAD') {
        setAngleMode(item.angleMode);
      }
      expression = raw(item.expr);
      render();
    });
    const r = document.createElement('button');
    r.className = 'history-result';
    r.textContent = '= ' + item.result;
    r.title = 'Reuse result';
    r.addEventListener('click', () => { expression += item.result; render(); });
    li.append(e, r);
    historyList.appendChild(li);
  }
}

function flashEquals() {
  const eq = document.querySelector('[data-action="equals"]');
  eq.classList.remove('flash');
  void eq.offsetWidth;
  eq.classList.add('flash');
}

function shake() {
  const card = document.getElementById('calculator');
  card.classList.remove('shake');
  void card.offsetWidth;
  card.classList.add('shake');
}

document.querySelectorAll('[data-insert]').forEach((btn) => {
  btn.addEventListener('click', () => insert(btn.dataset.insert));
});

document.querySelectorAll('[data-action]').forEach((btn) => {
  btn.addEventListener('click', () => {
    switch (btn.dataset.action) {
      case 'equals': commit(); break;
      case 'backspace': backspace(); break;
      case 'clear': clearAll(); break;
      case 'angle': toggleAngle(); break;
      case 'ans': if (lastAnswer !== null) { expression += formatResult(lastAnswer); render(); } break;
      case 'history': historyPanel.classList.toggle('open'); break;
      case 'history-clear':
        history = [];
        localStorage.removeItem('randa-history');
        renderHistory();
        break;
      case 'mc': memory = 0; break;
      case 'mr': expression += formatResult(memory); render(); break;
      case 'm-plus':
        try { memory += calculate(raw(expression) || '0', angleMode); } catch {}
        break;
      case 'm-minus':
        try { memory -= calculate(raw(expression) || '0', angleMode); } catch {}
        break;
    }
  });
});

const KEYMAP = {
  '0': '0', '1': '1', '2': '2', '3': '3', '4': '4',
  '5': '5', '6': '6', '7': '7', '8': '8', '9': '9',
  '.': '.', '+': '+', '-': '-', '*': '*', '/': '/',
  '^': '^', '(': '(', ')': ')', '!': '!', '%': '%',
  'p': 'π', 'P': 'π'
};

document.addEventListener('keydown', (ev) => {
  if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
  if (KEYMAP[ev.key]) { insert(KEYMAP[ev.key]); ev.preventDefault(); }
  else if (ev.key === 'Enter' || ev.key === '=') { commit(); ev.preventDefault(); }
  else if (ev.key === 'Backspace') { backspace(); ev.preventDefault(); }
  else if (ev.key === 'Escape') { clearAll(); ev.preventDefault(); }
});

renderHistory();
render();
