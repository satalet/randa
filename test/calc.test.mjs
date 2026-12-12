// Tests for the Randa calculator engine. Run: node --test test/calc.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate, formatResult } from '../calc.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('arithmetic precedence', () => {
  assert.equal(calculate('2+3*4'), 14);
  assert.equal(calculate('(2+3)*4'), 20);
  assert.equal(calculate('10/4'), 2.5);
  assert.equal(calculate('7-10'), -3);
  assert.equal(calculate('2^10'), 1024);
  assert.equal(calculate('2^3^2'), 512); // right assoc
});

test('unary minus', () => {
  assert.equal(calculate('-5+3'), -2);
  assert.equal(calculate('2*-3'), -6);
  assert.equal(calculate('(-4)^2'), 16);
});

test('implicit multiplication', () => {
  assert.equal(calculate('2(3+4)'), 14);
  assert.equal(calculate('(2)(3)'), 6);
  close(calculate('2π'), 2 * Math.PI);
  assert.equal(calculate('3!2'), 12); // 3! × 2
});

test('trig in DEG', () => {
  close(calculate('sin(30)'), 0.5);
  close(calculate('cos(60)'), 0.5);
  close(calculate('tan(45)'), 1);
  close(calculate('asin(1)'), 90);
  close(calculate('acos(0)'), 90);
  close(calculate('atan(1)'), 45);
});

test('trig in RAD', () => {
  close(calculate('sin(pi/2)', 'RAD'), 1);
  close(calculate('cos(0)', 'RAD'), 1);
});

test('tan undefined at 90 deg', () => {
  assert.throws(() => calculate('tan(90)'), /undefined/);
});

test('logs and roots', () => {
  close(calculate('ln(e)'), 1);
  close(calculate('log(1000)'), 3);
  close(calculate('sqrt(144)'), 12);
  close(calculate('exp(0)'), 1);
  assert.equal(calculate('abs(-7)'), 7);
});

test('factorial and percent', () => {
  assert.equal(calculate('5!'), 120);
  assert.equal(calculate('0!'), 1);
  assert.equal(calculate('50%'), 0.5);
  assert.equal(calculate('200+10%'), 200.1);
  assert.throws(() => calculate('3.5!'));
});

test('domains and errors', () => {
  assert.throws(() => calculate('1/0'), /zero/i);
  assert.throws(() => calculate('sqrt(-1)'));
  assert.throws(() => calculate('ln(0)'));
  assert.throws(() => calculate('log(-5)'));
  assert.throws(() => calculate('asin(2)'));
  assert.throws(() => calculate('(2+3'));
  assert.throws(() => calculate('2+'));
});

test('constants and nesting', () => {
  close(calculate('π'), Math.PI);
  close(calculate('e^2'), Math.E ** 2);
  close(calculate('sqrt(9+sqrt(16))*2'), Math.sqrt(13) * 2);
  assert.equal(calculate('sin(30)^2+cos(30)^2'), 1);
});

test('format', () => {
  assert.equal(formatResult(0.1 + 0.2), '0.3');
  assert.equal(formatResult(1024), '1024');
  assert.equal(formatResult(1e15), '1e+15');
  assert.equal(formatResult(-0.5), '-0.5');
});

test('signed exponents and scientific notation', () => {
  assert.equal(calculate('-2^2'), -4);
  assert.equal(calculate('-(2)^2'), -4);
  assert.equal(calculate('2^-2^2'), 1/16);
  assert.equal(calculate('1e+15*2'), 2e15);
  assert.equal(calculate('1e-12*2'), 2e-12);
  assert.throws(() => calculate('2 3'));
  assert.throws(() => calculate('1.2.3'));
});
