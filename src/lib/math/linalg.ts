/**
 * Small dense linear-algebra helpers for stability analysis of the
 * Wu Xing model (5×5). Eigenvalues are computed via the characteristic
 * polynomial (Faddeev–LeVerrier) and the Durand–Kerner root finder.
 * Adequate for small, well-scaled matrices; not a general LAPACK replacement.
 */

export type Matrix = number[][];
export interface Complex {
  re: number;
  im: number;
}

export function identity(n: number): Matrix {
  return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
}

export function matMul(a: Matrix, b: Matrix): Matrix {
  const n = a.length;
  const m = b[0].length;
  const k = b.length;
  const out: Matrix = Array.from({ length: n }, () => new Array(m).fill(0));
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    let s = 0;
    for (let l = 0; l < k; l++) s += a[i][l] * b[l][j];
    out[i][j] = s;
  }
  return out;
}

export function trace(a: Matrix): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i][i];
  return s;
}

/**
 * Characteristic polynomial coefficients c[0..n] of det(λI − A) = λ^n + c1 λ^(n−1) + … + cn,
 * returned with c[0] = 1.
 */
export function charPoly(a: Matrix): number[] {
  const n = a.length;
  const c = new Array(n + 1).fill(0);
  c[0] = 1;
  let m: Matrix = Array.from({ length: n }, () => new Array(n).fill(0)); // M0 = 0
  for (let k = 1; k <= n; k++) {
    // M_k = A M_{k-1} + c_{k-1} I
    const am = matMul(a, m);
    for (let i = 0; i < n; i++) am[i][i] += c[k - 1];
    m = am;
    c[k] = -trace(matMul(a, m)) / k;
  }
  return c;
}

const cAdd = (x: Complex, y: Complex): Complex => ({ re: x.re + y.re, im: x.im + y.im });
const cSub = (x: Complex, y: Complex): Complex => ({ re: x.re - y.re, im: x.im - y.im });
const cMul = (x: Complex, y: Complex): Complex => ({ re: x.re * y.re - x.im * y.im, im: x.re * y.im + x.im * y.re });
const cDiv = (x: Complex, y: Complex): Complex => {
  const d = y.re * y.re + y.im * y.im || 1e-300;
  return { re: (x.re * y.re + x.im * y.im) / d, im: (x.im * y.re - x.re * y.im) / d };
};

/** Roots of a monic polynomial with coefficients c[0]=1, c[1..n]. Durand–Kerner. */
export function polyRoots(c: number[], iterations = 500): Complex[] {
  const n = c.length - 1;
  if (n < 1) return [];
  const evalP = (z: Complex): Complex => {
    let r: Complex = { re: c[0], im: 0 };
    for (let i = 1; i <= n; i++) r = cAdd(cMul(r, z), { re: c[i], im: 0 });
    return r;
  };
  // scale initial guesses by a Cauchy bound
  const bound = 1 + Math.max(...c.slice(1).map((x) => Math.abs(x)));
  const seed: Complex = { re: 0.4, im: 0.9 };
  let roots: Complex[] = [];
  let p: Complex = { re: 1, im: 0 };
  for (let i = 0; i < n; i++) {
    roots.push({ re: p.re * bound * 0.5, im: p.im * bound * 0.5 });
    p = cMul(p, seed);
  }
  for (let it = 0; it < iterations; it++) {
    let delta = 0;
    const next = roots.map((r, i) => {
      let denom: Complex = { re: 1, im: 0 };
      for (let j = 0; j < n; j++) if (j !== i) denom = cMul(denom, cSub(r, roots[j]));
      const step = cDiv(evalP(r), denom);
      delta = Math.max(delta, Math.hypot(step.re, step.im));
      return cSub(r, step);
    });
    roots = next;
    if (delta < 1e-12) break;
  }
  return roots.map((r) => ({ re: Math.abs(r.re) < 1e-10 ? 0 : r.re, im: Math.abs(r.im) < 1e-9 ? 0 : r.im }));
}

export function eigenvalues(a: Matrix): Complex[] {
  return polyRoots(charPoly(a));
}

/** Central-difference Jacobian of f: R^n → R^n at x. */
export function numericJacobian(f: (x: number[]) => number[], x: number[], h = 1e-5): Matrix {
  const n = x.length;
  const J: Matrix = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let j = 0; j < n; j++) {
    const xp = x.slice();
    const xm = x.slice();
    xp[j] += h;
    xm[j] -= h;
    const fp = f(xp);
    const fm = f(xm);
    for (let i = 0; i < n; i++) J[i][j] = (fp[i] - fm[i]) / (2 * h);
  }
  return J;
}
