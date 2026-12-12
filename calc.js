// Randa — scientific calculator engine (pure, no DOM)
// Tokenizer + precedence parser. Works in browser (module) and Node (tests).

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

function tokenize(input) {
  const tokens = [];
  for (let rest = input.trimStart(); rest; rest = rest.trimStart()) {
    const number = rest.match(/^(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:e[+-]?[0-9]+)?/i);
    const name = rest.match(/^[a-z]+/i);
    const lexeme = (number || name)?.[0] ?? rest[0];
    const word = lexeme.toLowerCase();
    const prev = tokens.at(-1);
    let token;
    if (number) token = {type: 'num', value: Number(lexeme), literal: true};
    else if (FUNCTIONS.has(word)) token = {type: 'func', value: word};
    else if (Object.hasOwn(CONSTANTS, word)) token = {type: 'num', value: CONSTANTS[word]};
    else if ('+-*/^()!%'.includes(lexeme)) token = {type: lexeme};
    else throw new Error('Invalid input');
    if (prev?.literal && token.literal) throw new Error('Missing operator');
    if (['num', ')', '!', '%'].includes(prev?.type) && ['num', '(', 'func'].includes(token.type)) tokens.push({type: '*'});
    tokens.push(token);
    rest = rest.slice(lexeme.length);
  }
  return tokens;
}

export function calculate(input, angleMode = 'DEG') {
  if (input.length > 4096) throw new Error('Expression too long');
  const tokens = tokenize(input);
  let at = 0;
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

  const infix = {'+': 1, '-': 1, '*': 2, '/': 2, '^': 4};
  const peek = () => tokens[at]?.type;
  function take(type) {
    if (peek() !== type) throw new Error('Mismatched parentheses');
    at++;
  }
  function expr(min = 0) {
    const t = tokens[at++];
    let left;
    if (t?.type === 'num') left = t.value;
    else if (t?.type === '-' || t?.type === '+') left = (t.type === '-' ? -1 : 1) * expr(3);
    else if (t?.type === '(' || t?.type === 'func') {
      if (t.type === 'func') take('(');
      left = expr();
      take(')');
      if (t.type === 'func') left = applyFunc(t.value, left);
    } else throw new Error('Syntax error');
    for (;;) {
      const op = peek();
      if (op === '!' || op === '%') {
        at++;
        left = op === '!' ? factorial(left) : left / 100;
        continue;
      }
      if (!infix[op] || infix[op] < min) return left;
      at++;
      const right = expr(infix[op] + (op === '^' ? 0 : 1));
      if (op === '+') left += right;
      if (op === '-') left -= right;
      if (op === '*') left *= right;
      if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        left /= right;
      }
      if (op === '^') left **= right;
    }
  }
  const result = expr();
  if (at !== tokens.length) throw new Error('Syntax error');
  if (!Number.isFinite(result)) throw new Error(Number.isNaN(result) ? 'Undefined result' : 'Overflow');
  return result;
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
