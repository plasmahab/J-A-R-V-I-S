import test from 'node:test';
import assert from 'node:assert/strict';
import {
  base64ToFloat32FromPcm16,
  computeRmsLevel,
  float32ToPcm16Base64,
} from './audioPcm.ts';

test('float32ToPcm16Base64 and base64ToFloat32FromPcm16 round-trip accurately', () => {
  const input = new Float32Array([-1, -0.5, 0, 0.5, 0.99]);
  const b64 = float32ToPcm16Base64(input);
  const out = base64ToFloat32FromPcm16(b64);

  assert.equal(out.length, input.length);
  for (let i = 0; i < input.length; i++) {
    assert.ok(Math.abs(out[i] - input[i]) < 0.001, `mismatch at ${i}: ${out[i]} vs ${input[i]}`);
  }
});

test('float32ToPcm16Base64 clamps out-of-range samples safely', () => {
  const b64 = float32ToPcm16Base64(new Float32Array([-2.5, 3.2]));
  const out = base64ToFloat32FromPcm16(b64);
  assert.ok(out[0] <= -0.999);
  assert.ok(out[1] >= 0.999);
});

test('computeRmsLevel returns bounded RMS energy', () => {
  assert.equal(computeRmsLevel(new Float32Array([])), 0);
  assert.equal(computeRmsLevel(new Float32Array([0, 0, 0])), 0);
  assert.ok(Math.abs(computeRmsLevel(new Float32Array([0.5, -0.5])) - 0.5) < 0.0001);
});
