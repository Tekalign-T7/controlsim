export interface LinearKTerm {
  c: number; // constant part
  k: number; // coefficient of K
}

export type PolyK = LinearKTerm[]; // index = power of s

export interface RouthRow {
  power: number;
  label: string;
  values: number[];
  isEpsilonSubstituted?: boolean;
  isAuxiliaryDerivative?: boolean;
  auxiliaryPolyLatex?: string;
}

export interface ComplexRoot {
  real: number;
  imag: number;
}

export type RouthSpecialCase = 'none' | 'first-zero' | 'all-zero';

export interface RouthAnalysisResult {
  valid: boolean;
  error?: string;
  coeffs: number[]; // descending powers [a_n, a_{n-1}, ..., a_0]
  order: number;
  charPolyLatex: string;
  tfLatex: string;
  rows: RouthRow[];
  col1: number[];
  signChanges: number;
  specialCase: RouthSpecialCase;
  specialCaseNotes: string[];
  poles: ComplexRoot[];
  openLoopPoles: ComplexRoot[];
  openLoopZeros: ComplexRoot[];
  lhpCount: number;
  jwCount: number;
  rhpCount: number;
  stabilityStatus: 'Stable' | 'Marginally Stable' | 'Unstable';
}

function addPolyK(a: PolyK, b: PolyK): PolyK {
  const len = Math.max(a.length, b.length);
  const res: PolyK = [];
  for (let i = 0; i < len; i++) {
    const ta = a[i] ?? { c: 0, k: 0 };
    const tb = b[i] ?? { c: 0, k: 0 };
    res.push({ c: ta.c + tb.c, k: ta.k + tb.k });
  }
  return trimPolyK(res);
}

function subPolyK(a: PolyK, b: PolyK): PolyK {
  const len = Math.max(a.length, b.length);
  const res: PolyK = [];
  for (let i = 0; i < len; i++) {
    const ta = a[i] ?? { c: 0, k: 0 };
    const tb = b[i] ?? { c: 0, k: 0 };
    res.push({ c: ta.c - tb.c, k: ta.k - tb.k });
  }
  return trimPolyK(res);
}

function mulPolyK(a: PolyK, b: PolyK): PolyK {
  const res: PolyK = Array.from({ length: a.length + b.length - 1 }, () => ({ c: 0, k: 0 }));
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      // Assume K doesn't multiply K in linear characteristic eq D(s) + K*N(s)
      const c = a[i].c * b[j].c;
      const k = a[i].c * b[j].k + a[i].k * b[j].c;
      res[i + j].c += c;
      res[i + j].k += k;
    }
  }
  return trimPolyK(res);
}

function trimPolyK(p: PolyK): PolyK {
  let end = p.length - 1;
  while (end > 0 && Math.abs(p[end].c) < 1e-12 && Math.abs(p[end].k) < 1e-12) {
    end--;
  }
  return p.slice(0, end + 1);
}

type Token =
  | { type: 'num'; val: number }
  | { type: 'var'; name: 's' | 'k' }
  | { type: 'op'; op: '+' | '-' | '*' | '^' }
  | { type: 'lparen' }
  | { type: 'rparen' };

function tokenizePoly(input: string): Token[] {
  const cleaned = input.replace(/\s+/g, '').replace(/²/g, '^2').replace(/³/g, '^3');
  const raw: Token[] = [];
  let i = 0;

  while (i < cleaned.length) {
    const ch = cleaned[i];
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let j = i;
      while (j < cleaned.length && ((cleaned[j] >= '0' && cleaned[j] <= '9') || cleaned[j] === '.')) {
        j++;
      }
      const val = parseFloat(cleaned.slice(i, j));
      if (!Number.isFinite(val)) throw new Error(`Invalid number near "${cleaned.slice(i, j)}"`);
      raw.push({ type: 'num', val });
      i = j;
    } else if (ch === 's' || ch === 'S') {
      raw.push({ type: 'var', name: 's' });
      i++;
    } else if (ch === 'k' || ch === 'K') {
      raw.push({ type: 'var', name: 'k' });
      i++;
    } else if (ch === '+' || ch === '-' || ch === '*' || ch === '^') {
      raw.push({ type: 'op', op: ch });
      i++;
    } else if (ch === '(') {
      raw.push({ type: 'lparen' });
      i++;
    } else if (ch === ')') {
      raw.push({ type: 'rparen' });
      i++;
    } else {
      throw new Error(`Unsupported character "${ch}" in expression`);
    }
  }

  // Insert implicit '*' between:
  // (num|var|rparen) followed by (var|lparen|num)
  const tokens: Token[] = [];
  for (let idx = 0; idx < raw.length; idx++) {
    const curr = raw[idx];
    if (idx > 0) {
      const prev = raw[idx - 1];
      const prevEndsAtom =
        prev.type === 'num' || prev.type === 'var' || prev.type === 'rparen';
      const currStartsAtom =
        curr.type === 'num' || curr.type === 'var' || curr.type === 'lparen';
      if (prevEndsAtom && currStartsAtom) {
        tokens.push({ type: 'op', op: '*' });
      }
    }
    tokens.push(curr);
  }
  return tokens;
}

function parseCommaSeparatedPoly(trimmed: string): PolyK | null {
  // Strip optional surrounding brackets [1, 2, 3, 4]
  const stripped =
    trimmed.startsWith('[') && trimmed.endsWith(']')
      ? trimmed.slice(1, -1).trim()
      : trimmed;

  if (!stripped.includes(',')) return null;

  const rawParts = stripped.split(',').map((p) => p.trim());
  if (rawParts.some((p) => p.length === 0)) {
    throw new Error('Empty coefficient in comma-separated list.');
  }

  const res: PolyK = [];
  const n = rawParts.length - 1;
  for (let i = 0; i < rawParts.length; i++) {
    const valStr = rawParts[i];
    // Allow numeric coefficients or simple scalar K expressions like "K" or "2K"
    if (/^[+-]?\d*\.?\d+$/.test(valStr)) {
      const val = parseFloat(valStr);
      if (!Number.isFinite(val)) throw new Error(`Invalid coefficient "${valStr}"`);
      res[n - i] = { c: val, k: 0 };
    } else {
      const parsed = parsePolynomialExpr(valStr);
      if (parsed.length > 1) {
        throw new Error(`Coefficient "${valStr}" in comma list cannot contain s powers.`);
      }
      res[n - i] = parsed[0] ?? { c: 0, k: 0 };
    }
  }
  return trimPolyK(res);
}

export function parsePolynomialExpr(expr: string): PolyK {
  const trimmed = expr.trim();
  if (!trimmed) throw new Error('Polynomial expression cannot be empty.');

  const commaPoly = parseCommaSeparatedPoly(trimmed);
  if (commaPoly) return commaPoly;

  const tokens = tokenizePoly(trimmed);
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpr(): PolyK {
    let left = parseTerm();
    while (
      (peek()?.type === 'op' && (peek() as { type: 'op'; op: string }).op === '+') ||
      (peek()?.type === 'op' && (peek() as { type: 'op'; op: string }).op === '-')
    ) {
      const op = (consume() as { type: 'op'; op: '+' | '-' }).op;
      const right = parseTerm();
      left = op === '+' ? addPolyK(left, right) : subPolyK(left, right);
    }
    return left;
  }

  function parseTerm(): PolyK {
    let left = parseUnary();
    while (peek()?.type === 'op' && (peek() as { type: 'op'; op: string }).op === '*') {
      consume();
      const right = parseUnary();
      left = mulPolyK(left, right);
    }
    return left;
  }

  function parseUnary(): PolyK {
    if (peek()?.type === 'op') {
      const op = (peek() as { type: 'op'; op: string }).op;
      if (op === '+' || op === '-') {
        consume();
        const inner = parseUnary();
        return op === '-' ? subPolyK([{ c: 0, k: 0 }], inner) : inner;
      }
    }
    return parsePower();
  }

  function parsePower(): PolyK {
    let base = parsePrimary();
    if (peek()?.type === 'op' && (peek() as { type: 'op'; op: string }).op === '^') {
      consume();
      const expTok = consume();
      if (
        !expTok ||
        expTok.type !== 'num' ||
        !Number.isInteger(expTok.val) ||
        expTok.val < 0 ||
        expTok.val > 12
      ) {
        throw new Error('Exponents must be non-negative integers up to 12.');
      }
      let res: PolyK = [{ c: 1, k: 0 }];
      for (let i = 0; i < expTok.val; i++) {
        res = mulPolyK(res, base);
      }
      base = res;
    }
    return base;
  }

  function parsePrimary(): PolyK {
    const tok = peek();
    if (!tok) throw new Error('Unexpected end of expression.');
    if (tok.type === 'num') {
      consume();
      return [{ c: tok.val, k: 0 }];
    }
    if (tok.type === 'var') {
      consume();
      if (tok.name === 's') {
        return [{ c: 0, k: 0 }, { c: 1, k: 0 }];
      }
      return [{ c: 0, k: 1 }];
    }
    if (tok.type === 'lparen') {
      consume();
      const inner = parseExpr();
      const close = consume();
      if (!close || close.type !== 'rparen') {
        throw new Error('Missing closing parenthesis ")".');
      }
      return inner;
    }
    throw new Error('Unexpected token in polynomial expression.');
  }

  const result = parseExpr();
  if (pos < tokens.length) {
    throw new Error('Unexpected trailing tokens in expression.');
  }
  return result;
}

export function evaluatePolyK(poly: PolyK, K: number): number[] {
  // Returns descending coefficients [a_n, a_{n-1}, ..., a_0]
  const raw = poly.map((term) => term.c + term.k * K);
  let top = raw.length - 1;
  while (top > 0 && Math.abs(raw[top]) < 1e-12) {
    top--;
  }
  const desc: number[] = [];
  for (let i = top; i >= 0; i--) {
    desc.push(raw[i]);
  }
  return desc;
}

function formatCoeffStr(absC: number): string {
  if (Number.isInteger(absC) || Math.abs(absC - Math.round(absC)) < 1e-6) {
    return Math.round(absC).toString();
  }
  return absC.toFixed(3).replace(/\.?0+$/, '');
}

export function formatPolyLatex(descCoeffs: number[], variable = 's'): string {
  const n = descCoeffs.length - 1;
  if (n < 0) return '0';
  const parts: string[] = [];
  for (let i = 0; i < descCoeffs.length; i++) {
    const c = descCoeffs[i];
    const p = n - i;
    if (Math.abs(c) < 1e-9 && descCoeffs.length > 1) continue;
    const rounded = formatCoeffStr(Math.abs(c));
    const sign = c < 0 ? '-' : '+';
    let term = '';
    if (p === 0) {
      term = rounded;
    } else if (p === 1) {
      term = rounded === '1' ? variable : `${rounded}${variable}`;
    } else {
      term = rounded === '1' ? `${variable}^{${p}}` : `${rounded}${variable}^{${p}}`;
    }
    if (parts.length === 0) {
      parts.push(c < 0 ? `-${term}` : term);
    } else {
      parts.push(`${sign} ${term}`);
    }
  }
  return parts.length > 0 ? parts.join(' ') : '0';
}

export function formatPolyPlain(descCoeffs: number[], variable = 's'): string {
  const n = descCoeffs.length - 1;
  if (n < 0) return '0';
  const parts: string[] = [];
  for (let i = 0; i < descCoeffs.length; i++) {
    const c = descCoeffs[i];
    const p = n - i;
    if (Math.abs(c) < 1e-9 && descCoeffs.length > 1) continue;
    const rounded = formatCoeffStr(Math.abs(c));
    const sign = c < 0 ? '-' : '+';
    let term = '';
    if (p === 0) {
      term = rounded;
    } else if (p === 1) {
      term = rounded === '1' ? variable : `${rounded}${variable}`;
    } else {
      term = rounded === '1' ? `${variable}^${p}` : `${rounded}${variable}^${p}`;
    }
    if (parts.length === 0) {
      parts.push(c < 0 ? `-${term}` : term);
    } else {
      parts.push(`${sign} ${term}`);
    }
  }
  return parts.length > 0 ? parts.join(' ') : '0';
}

// Complex arithmetic helpers for Durand-Kerner root solver
interface Cpx {
  re: number;
  im: number;
}

const cSub = (a: Cpx, b: Cpx): Cpx => ({ re: a.re - b.re, im: a.im - b.im });
const cMul = (a: Cpx, b: Cpx): Cpx => ({
  re: a.re * b.re - a.im * b.im,
  im: a.re * b.im + a.im * b.re,
});
const cDiv = (a: Cpx, b: Cpx): Cpx => {
  const d = b.re * b.re + b.im * b.im || 1e-18;
  return {
    re: (a.re * b.re + a.im * b.im) / d,
    im: (a.im * b.re - a.re * b.im) / d,
  };
};

export function solvePolynomialRoots(descCoeffs: number[]): ComplexRoot[] {
  let start = 0;
  while (start < descCoeffs.length - 1 && Math.abs(descCoeffs[start]) < 1e-12) {
    start++;
  }
  const coeffs = descCoeffs.slice(start);
  const n = coeffs.length - 1;
  if (n <= 0) return [];
  if (n === 1) {
    return [{ real: -coeffs[1] / coeffs[0], imag: 0 }];
  }
  if (n === 2) {
    const a = coeffs[0];
    const b = coeffs[1];
    const c = coeffs[2];
    const disc = b * b - 4 * a * c;
    if (disc >= 0) {
      const sq = Math.sqrt(disc);
      return [
        { real: (-b + sq) / (2 * a), imag: 0 },
        { real: (-b - sq) / (2 * a), imag: 0 },
      ];
    }
    const sq = Math.sqrt(-disc);
    return [
      { real: -b / (2 * a), imag: sq / (2 * a) },
      { real: -b / (2 * a), imag: -sq / (2 * a) },
    ];
  }

  // Factor out zero roots (s = 0) first for stability
  let zeroCount = 0;
  let end = coeffs.length - 1;
  while (end > 0 && Math.abs(coeffs[end]) < 1e-12) {
    zeroCount++;
    end--;
  }
  const reduced = coeffs.slice(0, end + 1);
  const deg = reduced.length - 1;
  const roots: ComplexRoot[] = [];
  for (let z = 0; z < zeroCount; z++) {
    roots.push({ real: 0, imag: 0 });
  }
  if (deg <= 0) return roots;
  if (deg <= 2) {
    return [...roots, ...solvePolynomialRoots(reduced)];
  }

  // Normalize monic polynomial
  const lead = reduced[0];
  const monic = reduced.map((c) => c / lead);

  // Fujiwara root radius bound: accurate even for huge K (e.g. K = 1e10)
  let radius = 1;
  for (let i = 1; i < monic.length; i++) {
    if (Math.abs(monic[i]) > 0) {
      radius = Math.max(radius, 2 * Math.pow(Math.abs(monic[i]), 1 / i));
    }
  }

  const z: Cpx[] = [];
  for (let i = 0; i < deg; i++) {
    const angle = (2 * Math.PI * i) / deg + 0.137;
    z.push({
      re: radius * Math.cos(angle) - 0.07 * i,
      im: radius * Math.sin(angle),
    });
  }

  const evalMonic = (pt: Cpx): Cpx => {
    let acc: Cpx = { re: monic[0], im: 0 };
    for (let i = 1; i < monic.length; i++) {
      acc = cMul(acc, pt);
      acc.re += monic[i];
    }
    return acc;
  };

  const stopTol = 1e-10 * Math.max(1, radius);
  for (let iter = 0; iter < 160; iter++) {
    let maxStep = 0;
    for (let i = 0; i < deg; i++) {
      const pVal = evalMonic(z[i]);
      let denom: Cpx = { re: 1, im: 0 };
      for (let j = 0; j < deg; j++) {
        if (i !== j) {
          denom = cMul(denom, cSub(z[i], z[j]));
        }
      }
      const delta = cDiv(pVal, denom);
      z[i] = cSub(z[i], delta);
      const stepMag = Math.hypot(delta.re, delta.im);
      if (stepMag > maxStep) maxStep = stepMag;
    }
    if (maxStep < stopTol) break;
  }

  for (const r of z) {
    const cleanIm = Math.abs(r.im) < 1e-5 ? 0 : r.im;
    const cleanRe = Math.abs(r.re) < 1e-6 ? 0 : r.re;
    roots.push({ real: cleanRe, imag: cleanIm });
  }

  return roots;
}

export function buildRouthAnalysis(
  mode: 'tf' | 'poly',
  numExpr: string,
  denExpr: string,
  polyExpr: string,
  gainK: number,
  optionalZerosExpr = '1'
): RouthAnalysisResult & { polyPreview: string; zerosPreview: string } {
  try {
    let charPolyDesc: number[] = [];
    let openLoopPoles: ComplexRoot[] = [];
    let openLoopZeros: ComplexRoot[] = [];
    let tfLatex = '';
    let polyPreview = '';
    let zerosPreview = '';

    if (mode === 'tf') {
      const numPoly = parsePolynomialExpr(numExpr);
      const denPoly = parsePolynomialExpr(denExpr);
      const numDesc = evaluatePolyK(numPoly, gainK);
      const denDesc = evaluatePolyK(denPoly, gainK);
      openLoopZeros = solvePolynomialRoots(numDesc);
      openLoopPoles = solvePolynomialRoots(denDesc);

      // P(s) = D(s) + K * N(s)
      const kScaledNum = numPoly.map((t) => ({ c: t.c * gainK, k: t.k * gainK }));
      const charPoly = addPolyK(denPoly, kScaledNum);
      charPolyDesc = evaluatePolyK(charPoly, gainK);

      const kStr = Number.isInteger(gainK)
        ? gainK.toString()
        : gainK.toFixed(2).replace(/\.?0+$/, '');
      tfLatex = `G(s)H(s) = \\frac{${kStr}\\left(${formatPolyLatex(numDesc)}\\right)}{${formatPolyLatex(denDesc)}}`;
      polyPreview = formatPolyPlain(charPolyDesc);
      zerosPreview = formatPolyPlain(numDesc);
    } else {
      const charPoly = parsePolynomialExpr(polyExpr);
      charPolyDesc = evaluatePolyK(charPoly, gainK);
      polyPreview = formatPolyPlain(charPolyDesc);

      // Parse optional N(s) zeros for s-Plane visualization
      if (optionalZerosExpr.trim().length > 0) {
        const zPoly = parsePolynomialExpr(optionalZerosExpr);
        const zDesc = evaluatePolyK(zPoly, gainK);
        openLoopZeros = solvePolynomialRoots(zDesc);
        zerosPreview = formatPolyPlain(zDesc);
      } else {
        zerosPreview = '1';
      }

      // If K appears symbolically in P(s), open-loop poles correspond to K = 0
      const hasK = charPoly.some((t) => Math.abs(t.k) > 1e-12);
      if (hasK) {
        openLoopPoles = solvePolynomialRoots(evaluatePolyK(charPoly, 0));
      } else {
        // Constant term a0 varied around base polynomial without a0
        const baseNoA0 = [...charPolyDesc];
        if (baseNoA0.length > 0) baseNoA0[baseNoA0.length - 1] = 0;
        openLoopPoles = solvePolynomialRoots(baseNoA0);
      }

      tfLatex = `P(s) = ${formatPolyLatex(charPolyDesc)} = 0`;
    }

    // Normalize sign if leading coefficient is negative so Routh criterion sign counting works properly
    if (charPolyDesc.length > 0 && charPolyDesc[0] < 0) {
      charPolyDesc = charPolyDesc.map((c) => -c);
    }

    const n = charPolyDesc.length - 1;
    if (n < 1) {
      return {
        valid: false,
        error: 'Characteristic polynomial must be at least 1st-order in s.',
        coeffs: charPolyDesc,
        order: 0,
        charPolyLatex: formatPolyLatex(charPolyDesc),
        tfLatex,
        polyPreview,
        zerosPreview,
        rows: [],
        col1: [],
        signChanges: 0,
        specialCase: 'none',
        specialCaseNotes: [],
        poles: [],
        openLoopPoles,
        openLoopZeros,
        lhpCount: 0,
        jwCount: 0,
        rhpCount: 0,
        stabilityStatus: 'Marginally Stable',
      };
    }

    const row0: number[] = [];
    const row1: number[] = [];
    for (let i = 0; i < charPolyDesc.length; i++) {
      if (i % 2 === 0) row0.push(charPolyDesc[i]);
      else row1.push(charPolyDesc[i]);
    }
    const numCols = Math.max(row0.length, row1.length);
    while (row0.length < numCols) row0.push(0);
    while (row1.length < numCols) row1.push(0);

    const rows: RouthRow[] = [
      { power: n, label: `s^{${n}}`, values: [...row0] },
      { power: n - 1, label: `s^{${n - 1}}`, values: [...row1] },
    ];

    let specialCase: RouthSpecialCase = 'none';
    const specialCaseNotes: string[] = [];
    const EPS = 1e-5;

    for (let r = 2; r <= n; r++) {
      const prev1 = rows[r - 1].values;
      const prev2 = rows[r - 2].values;

      // Check if previous row is ALL zeros (Case 2)
      const isPrevAllZero = prev1.every((v) => Math.abs(v) < 1e-8);
      if (isPrevAllZero) {
        specialCase = 'all-zero';
        const auxPower = n - (r - 2);

        // Replace prev1 with derivative dA/ds
        const derivRow: number[] = [];
        for (let c = 0; c < prev2.length; c++) {
          const termPow = auxPower - 2 * c;
          derivRow.push(termPow > 0 ? prev2[c] * termPow : 0);
        }
        while (derivRow.length < numCols) derivRow.push(0);

        // Format auxiliary polynomial LaTeX
        const auxTerms: string[] = [];
        for (let c = 0; c < prev2.length; c++) {
          const tp = auxPower - 2 * c;
          const val = prev2[c];
          if (tp < 0 || Math.abs(val) < 1e-8) continue;
          const absV = Math.abs(val);
          const vStr =
            Math.abs(absV - Math.round(absV)) < 1e-5
              ? Math.round(absV).toString()
              : absV.toFixed(2);
          const termStr = tp === 0 ? vStr : tp === 1 ? `${vStr}s` : `${vStr}s^{${tp}}`;
          if (auxTerms.length === 0) auxTerms.push(val < 0 ? `-${termStr}` : termStr);
          else auxTerms.push(`${val < 0 ? '-' : '+'} ${termStr}`);
        }
        const auxLatex = `A(s) = ${auxTerms.join(' ') || '0'}`;

        rows[r - 1] = {
          ...rows[r - 1],
          values: derivRow,
          isAuxiliaryDerivative: true,
          auxiliaryPolyLatex: auxLatex,
        };
        specialCaseNotes.push(
          `Row s^${n - (r - 1)} all zeros → dA(s)/ds from ${auxLatex}`
        );
      }

      // Re-read prev1 after possible auxiliary replacement
      const activePrev1 = rows[r - 1].values;
      let pivot = activePrev1[0];

      // Check Case 1: first column element is 0 while row has nonzero entries
      if (Math.abs(pivot) < 1e-8) {
        const hasNonZero = activePrev1.some((v) => Math.abs(v) >= 1e-8);
        if (hasNonZero) {
          if (specialCase === 'none') specialCase = 'first-zero';
          rows[r - 1].isEpsilonSubstituted = true;
          pivot = EPS;
          rows[r - 1].values[0] = EPS;
          specialCaseNotes.push(
            `Col 1 zero at s^${n - (r - 1)} → substituted ε → 0⁺`
          );
        } else {
          pivot = EPS;
        }
      }

      const nextVals: number[] = [];
      for (let c = 0; c < numCols - 1; c++) {
        const val = (pivot * prev2[c + 1] - prev2[0] * activePrev1[c + 1]) / pivot;
        nextVals.push(Math.abs(val) < 1e-10 ? 0 : val);
      }
      nextVals.push(0);

      rows.push({
        power: n - r,
        label: n - r === 0 ? 's^0' : `s^{${n - r}}`,
        values: nextVals,
      });
    }

    const col1 = rows.map((row) => row.values[0]);
    let signChanges = 0;
    for (let i = 0; i < col1.length - 1; i++) {
      const a = col1[i];
      const b = col1[i + 1];
      if ((a > 1e-9 && b < -1e-9) || (a < -1e-9 && b > 1e-9)) {
        signChanges++;
      }
    }

    const poles = solvePolynomialRoots(charPolyDesc);
    const lhpCount = poles.filter((p) => p.real < -1e-4).length;
    const jwCount = poles.filter((p) => Math.abs(p.real) <= 1e-4).length;
    const rhpCount = poles.filter((p) => p.real > 1e-4).length;

    let stabilityStatus: 'Stable' | 'Marginally Stable' | 'Unstable' = 'Stable';
    if (rhpCount > 0 || signChanges > 0) {
      stabilityStatus = 'Unstable';
    } else if (jwCount > 0 || specialCase === 'all-zero') {
      stabilityStatus = 'Marginally Stable';
    }

    return {
      valid: true,
      coeffs: charPolyDesc,
      order: n,
      charPolyLatex: `${formatPolyLatex(charPolyDesc)} = 0`,
      tfLatex,
      polyPreview,
      zerosPreview,
      rows,
      col1,
      signChanges,
      specialCase,
      specialCaseNotes,
      poles,
      openLoopPoles,
      openLoopZeros,
      lhpCount,
      jwCount,
      rhpCount,
      stabilityStatus,
    };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : 'Unable to parse polynomial expression.',
      coeffs: [],
      order: 0,
      charPolyLatex: '',
      tfLatex: '',
      polyPreview: '',
      zerosPreview: '',
      rows: [],
      col1: [],
      signChanges: 0,
      specialCase: 'none',
      specialCaseNotes: [],
      poles: [],
      openLoopPoles: [],
      openLoopZeros: [],
      lhpCount: 0,
      jwCount: 0,
      rhpCount: 0,
      stabilityStatus: 'Unstable',
    };
  }
}

export interface RootLocusBranchPoint {
  k: number;
  poles: ComplexRoot[];
}

export interface RootLocusDiagramData {
  branches: ComplexRoot[][]; // continuous branch paths [branchIdx][stepIdx]
  samples: RootLocusBranchPoint[];
  openLoopPoles: ComplexRoot[];
  openLoopZeros: ComplexRoot[];
  jwCrossings: ComplexRoot[];
  asymptoteCentroid: number;
  asymptoteAnglesRad: number[];
  excessPoles: number;
  equationLabel: string;
}

function pairRootsGreedily(prev: ComplexRoot[], next: ComplexRoot[]): ComplexRoot[] {
  const n = Math.min(prev.length, next.length);
  if (n === 0) return next;

  const pairs: Array<{ i: number; j: number; d: number }> = [];
  for (let i = 0; i < prev.length; i++) {
    for (let j = 0; j < next.length; j++) {
      const d = Math.hypot(prev[i].real - next[j].real, prev[i].imag - next[j].imag);
      pairs.push({ i, j, d });
    }
  }
  pairs.sort((a, b) => a.d - b.d);

  const matched = new Array<ComplexRoot>(prev.length);
  const usedPrev = new Set<number>();
  const usedNext = new Set<number>();

  for (const p of pairs) {
    if (!usedPrev.has(p.i) && !usedNext.has(p.j)) {
      usedPrev.add(p.i);
      usedNext.add(p.j);
      matched[p.i] = next[p.j];
    }
  }
  return matched.filter(Boolean);
}

export function computeRootLocusDiagram(
  mode: 'tf' | 'poly',
  numExpr: string,
  denExpr: string,
  polyExpr: string,
  gainK: number,
  kMax = 25,
  steps = 80
): RootLocusDiagramData {
  const empty: RootLocusDiagramData = {
    branches: [],
    samples: [],
    openLoopPoles: [],
    openLoopZeros: [],
    jwCrossings: [],
    asymptoteCentroid: 0,
    asymptoteAnglesRad: [],
    excessPoles: 0,
    equationLabel: '',
  };

  try {
    let basePoly: PolyK;
    let locusNumPoly: PolyK;
    let equationLabel = '';
    let activeParam = gainK;

    if (mode === 'tf') {
      locusNumPoly = parsePolynomialExpr(numExpr);
      basePoly = parsePolynomialExpr(denExpr);
      const numStr = formatPolyPlain(evaluatePolyK(locusNumPoly, gainK));
      const denStr = formatPolyPlain(evaluatePolyK(basePoly, gainK));
      const nParen = numStr.includes(' ') ? `(${numStr})` : numStr;
      equationLabel = `1 + K·${nParen} / (${denStr}) = 0 · active K = ${gainK.toFixed(2)}`;
    } else {
      const charPoly = parsePolynomialExpr(polyExpr);
      const hasK = charPoly.some((t) => Math.abs(t.k) > 1e-12);
      if (hasK) {
        basePoly = charPoly.map((t) => ({ c: t.c, k: 0 }));
        locusNumPoly = charPoly.map((t) => ({ c: t.k, k: 0 }));
        equationLabel = `P(s, K) = 0 · active K = ${gainK.toFixed(2)}`;
      } else {
        const desc = evaluatePolyK(charPoly, 0);
        const activeA0 = desc.length > 0 ? desc[desc.length - 1] : 0;
        activeParam = activeA0;
        basePoly = charPoly.map((t, idx) => (idx === 0 ? { c: 0, k: 0 } : t));
        locusNumPoly = [{ c: 1, k: 0 }];
        const baseStr = formatPolyPlain(evaluatePolyK(basePoly, 0));
        equationLabel = `1 + K / (${baseStr}) = 0 · active a₀ = ${formatCoeffStr(activeA0)}`;
      }
    }

    const nearKMax = Math.max(kMax, Math.abs(activeParam) * 1.4, 30);
    const openLoopPoles = solvePolynomialRoots(evaluatePolyK(basePoly, 0));
    const openLoopZeros = solvePolynomialRoots(evaluatePolyK(locusNumPoly, 0));

    const maxBaseRadius = Math.max(
      4,
      ...openLoopPoles.map((p) => Math.hypot(p.real, p.imag)),
      ...openLoopZeros.map((z) => Math.hypot(z.real, z.imag))
    );
    const farTargetRadius = Math.max(120, maxBaseRadius * 14);

    const solveAtK = (k: number): ComplexRoot[] => {
      const kScaledNum = locusNumPoly.map((term) => ({ c: term.c * k, k: term.k * k }));
      const charPolyAtK = addPolyK(basePoly, kScaledNum);
      const desc = evaluatePolyK(charPolyAtK, k);
      return solvePolynomialRoots(desc);
    };

    // Build coarse K checkpoints: quadratic near K=0..nearKMax, geometric tail to ∞
    const kCheckpoints: number[] = [0];
    const nearSteps = Math.max(24, Math.min(40, Math.round(steps * 0.4)));
    for (let i = 1; i <= nearSteps; i++) {
      const t = i / nearSteps;
      kCheckpoints.push(t * t * nearKMax);
    }
    let tailK = nearKMax;
    for (let m = 0; m < 80; m++) {
      tailK *= 1.28;
      kCheckpoints.push(tailK);
      if (tailK > 1e10) break;
    }

    const samples: RootLocusBranchPoint[] = [];
    const branches: ComplexRoot[][] = [];
    const nPoles = openLoopPoles.length;
    const nZeros = openLoopZeros.length;
    const excessPoles = Math.max(0, nPoles - nZeros);

    const baseStepTol = Math.max(0.025, maxBaseRadius * 0.015);
    const baseBendTol = Math.max(0.003, maxBaseRadius * 0.0022);
    const MAX_BASE_DEPTH = 7;
    const MAX_BREAK_DEPTH = 13;
    const MAX_SAMPLES = 900;

    const pushSample = (k: number, orderedRoots: ComplexRoot[]) => {
      orderedRoots.forEach((r, idx) => {
        if (branches[idx]) branches[idx].push(r);
      });
      samples.push({ k, poles: orderedRoots });
    };

    const emitInterval = (
      k0: number,
      r0: ComplexRoot[],
      k1: number,
      r1Raw: ComplexRoot[],
      depth: number
    ): ComplexRoot[] => {
      const r1 = pairRootsGreedily(r0, r1Raw);
      if (
        r1.length !== r0.length ||
        samples.length >= MAX_SAMPLES ||
        k1 - k0 <= 1e-9 * Math.max(1, k1)
      ) {
        pushSample(k1, r1);
        return r1;
      }

      const kMid = 0.5 * (k0 + k1);
      const rMidRaw = solveAtK(kMid);
      const rMid = pairRootsGreedily(r0, rMidRaw);

      let needsSplit = false;
      if (rMid.length === r0.length) {
        for (let idx = 0; idx < r0.length; idx++) {
          const p0 = r0[idx];
          const p1 = r1[idx];
          const pm = rMid[idx];

          const d01 = Math.hypot(p1.real - p0.real, p1.imag - p0.imag);
          const radial = Math.min(
            Math.hypot(p0.real, p0.imag),
            Math.hypot(p1.real, p1.imag)
          );
          const farFactor =
            radial > maxBaseRadius * 2.5 ? radial / (maxBaseRadius * 2.5) : 1;
          const effStepTol = baseStepTol * farFactor;
          const effBendTol = baseBendTol * farFactor;

          const wasReal = Math.abs(p0.imag) <= 1e-4;
          const nowReal = Math.abs(p1.imag) <= 1e-4;
          const crossBreak = wasReal !== nowReal;

          if (crossBreak && d01 > effStepTol * 0.25) {
            if (depth < MAX_BREAK_DEPTH) {
              needsSplit = true;
              break;
            }
          } else if (depth < MAX_BASE_DEPTH) {
            if (d01 > effStepTol) {
              needsSplit = true;
              break;
            }
            if (d01 > 1e-5) {
              const dx = p1.real - p0.real;
              const dy = p1.imag - p0.imag;
              const area2 = Math.abs(dx * (pm.imag - p0.imag) - dy * (pm.real - p0.real));
              const sag = area2 / d01;
              const dot0 =
                (pm.real - p0.real) * dx + (pm.imag - p0.imag) * dy;
              if (sag > effBendTol || dot0 < -1e-6 || dot0 > d01 * d01 * 1.05) {
                needsSplit = true;
                break;
              }
            }
          }
        }
      }

      if (!needsSplit) {
        pushSample(k1, r1);
        return r1;
      }

      const afterLeft = emitInterval(k0, r0, kMid, rMidRaw, depth + 1);
      return emitInterval(kMid, afterLeft, k1, r1Raw, depth + 1);
    };

    const sortedInit = [...openLoopPoles].sort(
      (a, b) => a.real - b.real || b.imag - a.imag
    );
    sortedInit.forEach((r) => branches.push([r]));
    samples.push({ k: 0, poles: sortedInit });

    let currentK = 0;
    let currentRoots = sortedInit;

    for (let i = 1; i < kCheckpoints.length; i++) {
      const nextK = kCheckpoints[i];
      const nextRaw = solveAtK(nextK);
      currentRoots = emitInterval(currentK, currentRoots, nextK, nextRaw, 0);
      currentK = nextK;

      if (samples.length >= MAX_SAMPLES) break;

      if (nextK > nearKMax && excessPoles > 0) {
        const farCount = currentRoots.filter(
          (r) => Math.hypot(r.real, r.imag) >= farTargetRadius
        ).length;
        if (farCount >= excessPoles) break;
      } else if (nextK > nearKMax && excessPoles === 0) {
        break;
      }
    }

    // Detect imaginary-axis crossings (jω) along every continuous branch
    const jwCrossings: ComplexRoot[] = [];
    for (const branch of branches) {
      for (let i = 1; i < branch.length; i++) {
        const p0 = branch[i - 1];
        const p1 = branch[i];
        // Ignore points already sitting on jω at start unless crossing strictly from one side to other
        if (
          (p0.real < -1e-4 && p1.real > 1e-4) ||
          (p0.real > 1e-4 && p1.real < -1e-4)
        ) {
          const frac = Math.abs(p0.real) / (Math.abs(p0.real) + Math.abs(p1.real));
          const rawIm = p0.imag + frac * (p1.imag - p0.imag);
          const imCross = Math.abs(rawIm) < 0.02 ? 0 : rawIm;
          if (Math.hypot(0, imCross) < farTargetRadius * 0.5) {
            const exists = jwCrossings.some(
              (c) => Math.abs(c.imag - imCross) < 1e-2
            );
            if (!exists) {
              jwCrossings.push({ real: 0, imag: imCross });
            }
          }
        }
      }
    }

    const sumP = openLoopPoles.reduce((acc, p) => acc + p.real, 0);
    const sumZ = openLoopZeros.reduce((acc, z) => acc + z.real, 0);
    const asymptoteCentroid = excessPoles > 0 ? (sumP - sumZ) / excessPoles : 0;
    const asymptoteAnglesRad =
      excessPoles > 0
        ? Array.from({ length: excessPoles }, (_, q) => ((2 * q + 1) * Math.PI) / excessPoles)
        : [];

    return {
      branches,
      samples,
      openLoopPoles,
      openLoopZeros,
      jwCrossings,
      asymptoteCentroid,
      asymptoteAnglesRad,
      excessPoles,
      equationLabel,
    };
  } catch {
    return empty;
  }
}

export function computeRootLocusSamples(
  numExpr: string,
  denExpr: string,
  kMax: number,
  steps = 60
): RootLocusBranchPoint[] {
  return computeRootLocusDiagram('tf', numExpr, denExpr, '', 0, kMax, steps).samples;
}

function mulDescPoly(a: number[], b: number[]): number[] {
  const res = new Array<number>(a.length + b.length - 1).fill(0);
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      res[i + j] += a[i] * b[j];
    }
  }
  return res;
}

export function rootsToDescCoeffs(roots: ComplexRoot[], leadingCoeff = 1): number[] {
  let coeffs: number[] = [1];
  const used = new Set<number>();

  for (let i = 0; i < roots.length; i++) {
    if (used.has(i)) continue;
    const r = roots[i];
    if (Math.abs(r.imag) <= 1e-4) {
      used.add(i);
      const val = Math.abs(r.real) < 1e-6 ? 0 : r.real;
      coeffs = mulDescPoly(coeffs, [1, -val]);
    } else {
      // Find matching conjugate
      let bestConj = -1;
      let bestErr = Infinity;
      for (let j = i + 1; j < roots.length; j++) {
        if (used.has(j)) continue;
        const err = Math.hypot(roots[j].real - r.real, roots[j].imag + r.imag);
        if (err < bestErr) {
          bestErr = err;
          bestConj = j;
        }
      }
      used.add(i);
      if (bestConj !== -1 && bestErr < 0.05) {
        used.add(bestConj);
        const re = r.real;
        const im = r.imag;
        const b1 = -2 * re;
        const b0 = re * re + im * im;
        coeffs = mulDescPoly(coeffs, [
          1,
          Math.abs(b1) < 1e-6 ? 0 : b1,
          Math.abs(b0) < 1e-6 ? 0 : b0,
        ]);
      } else {
        const val = Math.abs(r.real) < 1e-6 ? 0 : r.real;
        coeffs = mulDescPoly(coeffs, [1, -val]);
      }
    }
  }

  return coeffs.map((c) => {
    const scaled = c * leadingCoeff;
    return Math.abs(scaled) < 1e-9 ? 0 : Math.round(scaled * 1000) / 1000;
  });
}

export function subtractDescCoeffs(pDesc: number[], subDesc: number[], scaleSub = 1): number[] {
  const len = Math.max(pDesc.length, subDesc.length);
  const res = new Array<number>(len).fill(0);
  for (let i = 0; i < len; i++) {
    const pIdx = pDesc.length - 1 - i;
    const sIdx = subDesc.length - 1 - i;
    const pVal = pIdx >= 0 ? pDesc[pIdx] : 0;
    const sVal = sIdx >= 0 ? subDesc[sIdx] : 0;
    const diff = pVal - scaleSub * sVal;
    res[len - 1 - i] = Math.abs(diff) < 1e-9 ? 0 : Math.round(diff * 1000) / 1000;
  }
  let start = 0;
  while (start < res.length - 1 && Math.abs(res[start]) < 1e-9) {
    start++;
  }
  return res.slice(start);
}

export interface DragPartnerInfo {
  partnerIdx: number | null;
  startedAsRealPair: boolean;
}

export function findDragPartnerIndex(
  roots: ComplexRoot[],
  idx: number
): DragPartnerInfo {
  const target = roots[idx];
  if (!target) return { partnerIdx: null, startedAsRealPair: false };

  if (Math.abs(target.imag) > 1e-3) {
    let best = -1;
    let bestErr = Infinity;
    for (let j = 0; j < roots.length; j++) {
      if (j === idx) continue;
      const err = Math.hypot(roots[j].real - target.real, roots[j].imag + target.imag);
      if (err < bestErr) {
        bestErr = err;
        best = j;
      }
    }
    return {
      partnerIdx: best !== -1 && bestErr < 0.08 ? best : null,
      startedAsRealPair: false,
    };
  }

  // Real root: check if another real root sits right nearby (double/split pair)
  let realPartner = -1;
  let bestDist = Infinity;
  for (let j = 0; j < roots.length; j++) {
    if (j === idx || Math.abs(roots[j].imag) > 1e-3) continue;
    const dist = Math.abs(roots[j].real - target.real);
    if (dist < 0.2 && dist < bestDist) {
      bestDist = dist;
      realPartner = j;
    }
  }
  return {
    partnerIdx: realPartner !== -1 ? realPartner : null,
    startedAsRealPair: realPartner !== -1,
  };
}

export function buildUpdatedRootsForDrag(
  snapshotRoots: ComplexRoot[],
  primaryIdx: number,
  partnerInfo: DragPartnerInfo,
  rawReal: number,
  rawImag: number
): ComplexRoot[] {
  const round2 = (v: number) => Math.round(v * 100) / 100;
  const next = snapshotRoots.map((r) => ({ ...r }));
  if (primaryIdx < 0 || primaryIdx >= next.length) return next;

  const snapReal = Math.abs(rawReal) < 0.06 ? 0 : round2(rawReal);
  const { partnerIdx, startedAsRealPair } = partnerInfo;

  if (partnerIdx !== null && partnerIdx >= 0 && partnerIdx < next.length) {
    const imagThreshold = startedAsRealPair ? 0.14 : 0.08;
    if (Math.abs(rawImag) < imagThreshold) {
      next[primaryIdx] = { real: snapReal, imag: 0 };
      if (!startedAsRealPair) {
        // Conjugate pair merged onto real axis
        next[partnerIdx] = { real: snapReal, imag: 0 };
      }
    } else {
      const sign = next[primaryIdx].imag >= 0 ? 1 : -1;
      const absIm = round2(Math.abs(rawImag));
      const newIm = startedAsRealPair ? round2(rawImag) : sign * absIm;
      next[primaryIdx] = { real: snapReal, imag: newIm };
      next[partnerIdx] = { real: snapReal, imag: -newIm };
    }
  } else {
    // Isolated real root stays on the real σ axis
    next[primaryIdx] = { real: snapReal, imag: 0 };
  }

  return next;
}

export interface RouthStepResponsePoint {
  t: number;
  y: number;
  r: number;
}

export interface RouthStepSimulationData {
  points: RouthStepResponsePoint[];
  order: number;
  steadyTarget: number;
  yMin: number;
  yMax: number;
  diverged: boolean;
}

export function simulateRouthStepResponse(
  mode: 'tf' | 'poly',
  numExpr: string,
  denExpr: string,
  polyExpr: string,
  gainK: number,
  durationSec = 10
): RouthStepSimulationData {
  const fallback: RouthStepSimulationData = {
    points: [
      { t: 0, y: 0, r: 1 },
      { t: durationSec, y: 0, r: 1 },
    ],
    order: 2,
    steadyTarget: 1,
    yMin: 0,
    yMax: 1.4,
    diverged: false,
  };

  try {
    let charDesc: number[];
    let numAsc: number[];

    if (mode === 'tf') {
      const numPoly = parsePolynomialExpr(numExpr);
      const denPoly = parsePolynomialExpr(denExpr);
      const kScaledNum = numPoly.map((t) => ({ c: t.c * gainK, k: t.k * gainK }));
      charDesc = evaluatePolyK(addPolyK(denPoly, kScaledNum), gainK);
      const numDesc = evaluatePolyK(kScaledNum, gainK);
      // Ascending coefficients [b_0, b_1, ...]
      numAsc = [...numDesc].reverse();
    } else {
      const charPoly = parsePolynomialExpr(polyExpr);
      charDesc = evaluatePolyK(charPoly, gainK);
      const c0 = charDesc[charDesc.length - 1] ?? 1;
      numAsc = [Math.abs(c0) > 1e-4 ? c0 : 1];
    }

    const lead = charDesc[0];
    if (!Number.isFinite(lead) || Math.abs(lead) < 1e-12 || charDesc.length < 2) {
      return fallback;
    }

    const normDenDesc = charDesc.map((c) => c / lead);
    const n = normDenDesc.length - 1;
    // Ascending [a_0, a_1, ..., a_{n-1}] for z^{(n)} + a_{n-1}z^{(n-1)} + ... + a_0 z = u(t)
    const aAsc = normDenDesc.slice(1).reverse();
    const bAsc = numAsc.slice(0, n).map((b) => b / lead);
    while (bAsc.length < n) bAsc.push(0);

    const a0 = aAsc[0] ?? 0;
    const b0 = bAsc[0] ?? 0;
    const steadyTarget =
      Math.abs(a0) > 1e-4 ? b0 / a0 : 1;

    // RK4 numerical integration with fixed small dt = 0.01s
    const dt = 0.01;
    const totalSteps = Math.max(100, Math.round(durationSec / dt));
    const state = new Array<number>(n).fill(0);
    const points: RouthStepResponsePoint[] = [];
    let diverged = false;
    let yMin = 0;
    let yMax = Math.max(1.2, Math.abs(steadyTarget) * 1.25);

    const deriv = (x: number[]): number[] => {
      const dx = new Array<number>(n).fill(0);
      for (let i = 0; i < n - 1; i++) {
        dx[i] = x[i + 1];
      }
      let top = 1; // unit step u(t) = 1
      for (let i = 0; i < n; i++) {
        top -= aAsc[i] * x[i];
      }
      dx[n - 1] = top;
      return dx;
    };

    const sampleStride = Math.max(1, Math.floor(totalSteps / 240));
    for (let step = 0; step <= totalSteps; step++) {
      const t = step * dt;
      let y = 0;
      for (let i = 0; i < n; i++) {
        y += bAsc[i] * state[i];
      }
      if (!Number.isFinite(y) || Math.abs(y) > 25) {
        diverged = true;
        y = Math.sign(y || 1) * 25;
      }

      if (step % sampleStride === 0 || step === totalSteps) {
        points.push({ t, y, r: steadyTarget });
        if (y < yMin) yMin = y;
        if (y > yMax) yMax = y;
      }

      if (diverged) continue;

      const k1 = deriv(state);
      const s2 = state.map((v, i) => v + 0.5 * dt * k1[i]);
      const k2 = deriv(s2);
      const s3 = state.map((v, i) => v + 0.5 * dt * k2[i]);
      const k3 = deriv(s3);
      const s4 = state.map((v, i) => v + dt * k3[i]);
      const k4 = deriv(s4);

      for (let i = 0; i < n; i++) {
        state[i] += (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
      }
    }

    return {
      points,
      order: n,
      steadyTarget,
      yMin,
      yMax: Math.min(25, Math.max(1.2, yMax)),
      diverged,
    };
  } catch {
    return fallback;
  }
}

