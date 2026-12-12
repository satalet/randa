// Randa — scientific calculator engine (pure, no DOM)
// Tokenizer + shunting-yard evaluator. Works in browser (module) and Node (tests).

const FUNCTIONS = new Set([
  'sin', 'cos', 'tan', 'asin', 'acos', 'atan',
  'ln', 'log', 'sqrt', 'abs', 'exp'
]);

const CONSTANTS = {
  'π': Math.PI,
  'pi': Math.PI,
  'e': Math.E
};

function factorial(n) {
  if (n < 0 || !Number.isInteger(n)) throw new Error('Factorial needs a non-negative integer');
  if (n > 170) throw new Error('Overflow');
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

export function tokenize(input) {
  const tokens = [];
  let i = 0;
  const s = input.replace(/\s+/g, '');
  while (i < s.length) {
    const c = s[i];
    if (/[0-9.]/.test(c)) {
      let num = '';
      let dots = 0;
      while (i < s.length && /[0-9.]/.test(s[i])) {
        if (s[i] === '.') dots++;
        if (dots > 1) throw new Error('Bad number');
        num += s[i++];
      }
      tokens.push({ type: 'num', value: parseFloat(num) });
      continue;
    }
    if (/[a-z]/i.test(c)) {
      let name = '';
      while (i < s.length && /[a-z]/i.test(s[i])) name += s[i++];
      const lower = name.toLowerCase();
      if (FUNCTIONS.has(lower)) tokens.push({ type: 'func', value: lower });
      else if (lower in CONSTANTS) tokens.push({ type: 'num', value: CONSTANTS[lower] });
      else throw new Error('Unknown name: ' + name);
      continue;
    }
    if (c === 'π') { tokens.push({ type: 'num', value: Math.PI }); i++; continue; }
    if ('+-*/^'.includes(c)) { tokens.push({ type: 'op', value: c }); i++; continue; }
    if (c === '(') { tokens.push({ type: 'lparen' }); i++; continue; }
    if (c === ')') { tokens.push({ type: 'rparen' }); i++; continue; }
    if (c === '!') { tokens.push({ type: 'postfix', value: '!' }); i++; continue; }
    if (c === '%') { tokens.push({ type: 'postfix', value: '%' }); i++; continue; }
    throw new Error('Unexpected character: ' + c);
  }
  return tokens;
}

const PRECEDENCE = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 4 };
const RIGHT_ASSOC = new Set(['^']);

export function evaluate(input, angleMode = 'DEG') {
  const tokens = tokenize(input);
  const output = [];
  const stack = [];
  let prev = null;

  const toRad = (x) => angleMode === 'DEG' ? (x * Math.PI) / 180 : x;
  const fromRad = (x) => angleMode === 'DEG' ? (x * 180) / Math.PI : x;

  const applyFunc = (name, x) => {
    switch (name) {
      case 'sin': return Math.sin(toRad(x));
      case 'cos': return Math.cos(toRad(x));
      case 'tan': {
        const r = toRad(x);
        const c = Math.cos(r);
        if (Math.abs(c) < 1e-12) throw new Error('tan undefined');
        return Math.tan(r);
      }
      case 'asin': {
        if (x < -1 || x > 1) throw new Error('asin domain');
        return fromRad(Math.asin(x));
      }
      case 'acos': {
        if (x < -1 || x > 1) throw new Error('acos domain');
        return fromRad(Math.acos(x));
      }
      case 'atan': return fromRad(Math.atan(x));
      case 'ln': if (x <= 0) throw new Error('ln domain'); return Math.log(x);
      case 'log': if (x <= 0) throw new Error('log domain'); return Math.log10(x);
      case 'sqrt': if (x < 0) throw new Error('sqrt domain'); return Math.sqrt(x);
      case 'abs': return Math.abs(x);
      case 'exp': return Math.exp(x);
      default: throw new Error('Unknown function');
    }
  };

  for (const t of tokens) {
    if (t.type === 'num') {
      output.push(t);
    } else if (t.type === 'func') {
      stack.push(t);
    } else if (t.type === 'postfix') {
      output.push(t);
    } else if (t.type === 'op') {
      let op = t.value;
      // unary minus / plus
      if (!prev || prev.type === 'op' || prev.type === 'lparen' || prev.type === 'func') {
        if (op === '-') { stack.push({ type: 'func', value: 'neg' }); prev = t; continue; }
        if (op === '+') { prev = t; continue; }
      }
      while (stack.length) {
        const top = stack[stack.length - 1];
        if (top.type === 'op' &&
            (PRECEDENCE[top.value] > PRECEDENCE[op] ||
             (PRECEDENCE[top.value] === PRECEDENCE[op] && !RIGHT_ASSOC.has(op)))) {
          output.push(stack.pop());
        } else if (top.type === 'func') {
          output.push(stack.pop());
        } else break;
      }
      stack.push({ type: 'op', value: op });
    } else if (t.type === 'lparen') {
      stack.push(t);
    } else if (t.type === 'rparen') {
      let found = false;
      while (stack.length) {
        const top = stack.pop();
        if (top.type === 'lparen') { found = true; break; }
        output.push(top);
      }
      if (!found) throw new Error('Mismatched parentheses');
      if (stack.length && stack[stack.length - 1].type === 'func') {
        output.push(stack.pop());
      }
    }
    prev = t;
  }

  while (stack.length) {
    const top = stack.pop();
    if (top.type === 'lparen') throw new Error('Mismatched parentheses');
    output.push(top);
  }

  // implicit multiplication is inserted during tokenize? No — handle here:
  // We pre-processed tokens; implicit multiplication handled by a pass before parsing.

  const rpn = [];
  for (const t of output) rpn.push(t);

  const evalStack = [];
  for (const t of rpn) {
    if (t.type === 'num') {
      evalStack.push(t.value);
    } else if (t.type === 'postfix') {
      const x = evalStack.pop();
      if (x === undefined) throw new Error('Syntax error');
      evalStack.push(t.value === '!' ? factorial(x) : x / 100);
    } else if (t.type === 'func') {
      const x = evalStack.pop();
      if (x === undefined) throw new Error('Syntax error');
      evalStack.push(t.value === 'neg' ? -x : applyFunc(t.value, x));
    } else if (t.type === 'op') {
      const b = evalStack.pop();
      const a = evalStack.pop();
      if (a === undefined || b === undefined) throw new Error('Syntax error');
      switch (t.value) {
        case '+': evalStack.push(a + b); break;
        case '-': evalStack.push(a - b); break;
        case '*': evalStack.push(a * b); break;
        case '/':
          if (b === 0) throw new Error('Division by zero');
          evalStack.push(a / b);
          break;
        case '^': evalStack.push(Math.pow(a, b)); break;
      }
    }
  }
  if (evalStack.length !== 1) throw new Error('Syntax error');
  const result = evalStack[0];
  if (!Number.isFinite(result)) throw new Error('Overflow');
  return result;
}

// Insert implicit multiplication: 2(3+4), (2)(3), 2π, 3sin(30), )( etc.
export function normalize(input) {
  const tokens = tokenize(input);
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const next = tokens[i + 1];
    out.push(t);
    if (!next) break;
    const endOfValue =
      t.type === 'num' || t.type === 'rparen' || t.type === 'postfix';
    const startOfValue =
      next.type === 'num' || next.type === 'lparen' || next.type === 'func';
    if (endOfValue && startOfValue) out.push({ type: 'op', value: '*' });
  }
  // Re-render to a string the evaluator can tokenize (functions and π preserved).
  return out.map((t) => {
    if (t.type === 'num') return String(t.value);
    if (t.type === 'func') return t.value === 'neg' ? '-' : t.value;
    if (t.type === 'op') return t.value;
    if (t.type === 'postfix') return t.value;
    if (t.type === 'lparen') return '(';
    if (t.type === 'rparen') return ')';
    return '';
  }).join('');
}

export function calculate(input, angleMode = 'DEG') {
  return evaluate(normalize(input), angleMode);
}

export function formatResult(value) {
  if (!Number.isFinite(value)) return 'Error';
  const abs = Math.abs(value);
  if (abs !== 0 && (abs >= 1e12 || abs < 1e-9)) {
    return value.toExponential(8).replace(/\.?0+e/, 'e');
  }
  // Round away floating noise, keep up to 10 significant decimals.
  const rounded = parseFloat(value.toPrecision(12));
  return String(rounded);
}
