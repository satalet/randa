// Run with: node --test test/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

function element(dataset = {}) {
  const listeners = new Map();
  const attributes = new Map();
  return {
    dataset, children: [], textContent: '',
    set innerHTML(value) { assert.equal(value, ''); this.children = []; },
    classList: { add() {}, remove() {}, toggle() {} },
    setAttribute(name, value) { attributes.set(name, String(value)); },
    getAttribute(name) { return attributes.get(name); },
    addEventListener(name, listener) { listeners.set(name, listener); },
    click() { listeners.get('click')(); },
    append(...children) { this.children.push(...children); },
    appendChild(child) { this.append(child); }
  };
}

let loadId = 0;
function localStore(initial = []) {
  const data = new Map([['randa-history', JSON.stringify(initial)]]);
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key)
  };
}

async function openCalculator(storage) {
  const ids = Object.fromEntries(
    ['expression', 'preview', 'history-list', 'history-panel', 'angle-toggle']
      .map(id => [id, element()])
  );
  const button = ids['angle-toggle'];
  button.dataset.action = 'angle';
  button.textContent = 'DEG';
  button.setAttribute('aria-pressed', false);
  const equals = element({ action: 'equals' });
  const clear = element({ action: 'clear' });
  const insert = ['sin(', '3', '0', ')'].map(value => element({ insert: value }));
  const document = {
    getElementById: (id) => ids[id],
    querySelectorAll: (selector) => selector === '[data-insert]' ? insert : [button, equals, clear],
    querySelector: () => equals,
    createElement: () => element(),
    addEventListener() {}
  };
  const saved = Object.fromEntries(['document', 'localStorage'].map(
    key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  Object.defineProperty(globalThis, 'document', { value: document, configurable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  try {
    await import(`../app.js?test-load=${++loadId}`);
  } finally {
    for (const [key, descriptor] of Object.entries(saved)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
  // Event handlers use the document and storage globals while the page is active.
  function interact(action) {
    Object.defineProperty(globalThis, 'document', { value: document, configurable: true });
    Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
    try { return action(); }
    finally {
      for (const [key, descriptor] of Object.entries(saved)) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor);
        else delete globalThis[key];
      }
    }
  }
  return {
    button,
    angle: () => interact(() => button.click()),
    enterSin30: () => interact(() => insert.forEach(key => key.click())),
    equals: () => interact(() => equals.click()),
    recall: (index = 0) => interact(() => ids['history-list'].children[index].children[0].click()),
    recallResult: (index = 0) => interact(() => ids['history-list'].children[index].children[1].click()),
    preview: () => ids.preview.textContent,
    expression: () => ids.expression.textContent
  };
}

test('history restores DEG and RAD expressions after a reload', async () => {
  const storage = localStore();
  const first = await openCalculator(storage);
  first.enterSin30();
  first.equals();
  assert.deepEqual(JSON.parse(storage.getItem('randa-history'))[0],
    { expr: 'sin(30)', result: '0.5', angleMode: 'DEG' });
  const second = await openCalculator(storage);
  second.angle();
  second.recall();
  assert.equal(second.button.textContent, 'DEG');
  assert.equal(second.button.getAttribute('aria-pressed'), 'false');
  assert.equal(second.preview(), '= 0.5');
  second.angle();
  const rad = second.preview();
  assert.notEqual(rad, '= 0.5');
  second.equals();
  const third = await openCalculator(storage);
  third.recall();
  assert.equal(third.button.textContent, 'RAD');
  assert.equal(third.button.getAttribute('aria-pressed'), 'true');
  assert.equal(third.preview(), rad);
  third.equals();
  assert.equal(third.expression(), rad.slice(2));
});

test('legacy history keeps the current angle mode and can reuse the saved result', async () => {
  const page = await openCalculator(localStore([{ expr: 'sin(30)', result: '0.5' }]));
  page.angle();
  page.recallResult();
  assert.equal(page.expression(), '0.5');
  assert.equal(page.button.textContent, 'RAD');
  page.recall();
  assert.equal(page.expression(), 'sin(30)');
  assert.equal(page.button.textContent, 'RAD');
});
