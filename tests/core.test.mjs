import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clamp, balance, route, validXY } from '../src/core/field.mjs';

test('clamp holds 0..1', () => { assert.equal(clamp(-1), 0); assert.equal(clamp(2), 1); assert.equal(clamp(0.3), 0.3); });
test('linear balance sums to 1', () => { const [a, b] = balance(0.25); assert.equal(a + b, 1); });
test('equal-power balance keeps power', () => { const [a, b] = balance(0.4, 'equalPower'); assert.ok(Math.abs(a * a + b * b - 1) < 1e-12); });
test('route clamps once', () => { assert.equal(route(1, 0.8, 0.5), 1); assert.equal(route(0, 0.2, 0.5, 1, true), 0); assert.equal(route(0.5, 0.5, 0.5, 1, true), 0.5); });
test('adapter rejects NaN', () => { assert.equal(validXY(NaN, 0), false); assert.equal(validXY(0.1, 0.2), true); });
