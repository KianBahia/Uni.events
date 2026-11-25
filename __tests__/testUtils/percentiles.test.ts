// Unit test for the R14 harness's percentile helper (test-utils/percentiles.ts), nearest-rank method.
import { percentile, summarize } from '../../test-utils/percentiles';

describe('percentile (nearest rank)', () => {
  const ten = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  it.each([
    [0, 1], // p0 -> rank 1
    [10, 1], // ceil(1.0) = 1
    [11, 2], // ceil(1.1) = 2
    [50, 5], // ceil(5.0) = 5
    [95, 10], // ceil(9.5) = 10
    [100, 10], // rank n
  ])('p%d of 1..10 is %d', (p, expected) => {
    expect(percentile(ten, p)).toBe(expected);
  });

  it('p95 of 1..200 is the 190th value', () => {
    const xs = Array.from({ length: 200 }, (_, i) => i + 1);
    expect(percentile(xs, 95)).toBe(190);
    expect(percentile(xs, 99)).toBe(198);
  });

  it('a single sample is every percentile', () => {
    for (const p of [0, 50, 95, 100]) expect(percentile([7], p)).toBe(7);
  });

  it('rejects an empty sample and an out-of-range p', () => {
    expect(() => percentile([], 50)).toThrow('empty');
    expect(() => percentile([1], -1)).toThrow('out of range');
    expect(() => percentile([1], 101)).toThrow('out of range');
  });
});

describe('summarize', () => {
  it('sorts the samples (without changing the input) and reports min, p50, p95, p99, max', () => {
    const samples = [5, 1, 4, 2, 3];
    const s = summarize(samples);
    expect(s).toEqual({ n: 5, min: 1, p50: 3, p95: 5, p99: 5, max: 5 });
    expect(samples).toEqual([5, 1, 4, 2, 3]);
  });
});
