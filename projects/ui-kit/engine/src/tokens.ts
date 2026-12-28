import {
  compareSpecificity,
  matchCompound,
  mediaHolds,
  parseRules,
  splitTop,
  type NasCssElement,
  type NasCssRule,
  type NasSpecificity,
} from './css';
import type { NasOklch, NasScheme } from './schemes';
import type { NasEngineThemeId } from './theme';

/** The theme, mode and system setting to read a stylesheet with. */
export interface NasTokenContext {
  readonly theme: NasEngineThemeId;
  /** The mode set on the page, or null to follow the system. */
  readonly scheme: NasScheme | null;
  /** The system setting. */
  readonly os?: 'light' | 'dark';
}

/** The CSS variables of the colors the theme engine creates. */
export const NAS_COMPOSED_TOKENS: readonly string[] = [
  ...['base-100', 'base-200', 'base-300', 'base-content'].map((n) => `--color-${n}`),
  ...['primary', 'secondary', 'accent', 'neutral', 'info', 'success', 'warning', 'error'].flatMap((n) => [
    `--color-${n}`,
    `--color-${n}-content`,
  ]),
  ...['primary', 'secondary', 'accent', 'info', 'success', 'warning', 'error'].map((role) => `--ink-${role}`),
  ...Array.from({ length: 8 }, (_, i) => `--color-dv-${i + 1}`),
];

/** The CSS variables of a soft theme. */
export const NAS_SOFT_TOKENS: readonly string[] = ['--nas-soft-hi', '--nas-soft-lo', '--nas-soft-edge'];

/** The declarations that win on one element, by custom property: the cascade by specificity, then by order. */
function winners(rules: readonly NasCssRule[], element: NasCssElement, os: 'light' | 'dark'): Map<string, string> {
  const won = new Map<string, { value: string; spec: NasSpecificity; order: number }>();
  for (const rule of rules) {
    if (!mediaHolds(rule.media, os)) continue;
    const spec = rule.selectors
      .map((s) => matchCompound(s, element))
      .filter((m): m is NasSpecificity => m !== null)
      .sort((a, b) => compareSpecificity(b, a))[0];
    if (!spec) continue;
    for (const [name, value] of rule.decls) {
      if (!name.startsWith('--') && name !== 'color-scheme') continue;
      const was = won.get(name);
      if (!was || compareSpecificity(spec, was.spec) > 0 || (compareSpecificity(spec, was.spec) === 0 && rule.order >= was.order)) {
        won.set(name, { value, spec, order: rule.order });
      }
    }
  }
  return new Map([...won].map(([name, { value }]) => [name, value]));
}

/** The index of the parenthesis that closes the one opening at `open`. */
function closeParen(text: string, open: number): number {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')' && --depth === 0) return i;
  }
  throw new Error(`unbalanced parentheses in ${text}`);
}

/** A value with every `var()` replaced by what it resolves to, a fallback where the variable is unset. Null when it cannot resolve. */
function substitute(value: string, declared: ReadonlyMap<string, string>, seen: ReadonlySet<string>): string | null {
  let out = '';
  let i = 0;
  while (i < value.length) {
    const at = value.indexOf('var(', i);
    if (at < 0) {
      out += value.slice(i);
      break;
    }
    out += value.slice(i, at);
    const end = closeParen(value, at + 3);
    const [name, ...fallback] = splitTop(value.slice(at + 4, end), ',');
    const own = name && declared.has(name) && !seen.has(name) ? substitute(declared.get(name)!, declared, new Set([...seen, name])) : null;
    const resolved = own ?? (fallback.length ? substitute(fallback.join(','), declared, seen) : null);
    if (resolved === null) return null;
    out += resolved;
    i = end + 1;
  }
  return out;
}

type Token = { kind: 'num'; value: number } | { kind: 'fn'; name: string } | { kind: 'op'; value: string } | { kind: 'ws' };

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const numberAt = (j: number) => /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(text.slice(j));
  while (i < text.length) {
    const ch = text[i]!;
    if (/\s/.test(ch)) {
      while (i < text.length && /\s/.test(text[i]!)) i++;
      tokens.push({ kind: 'ws' });
      continue;
    }
    // A sign belongs to its number where no operand comes before it (`calc(-0.06 * 1)`, `0.5 + -0.08`); after a number or a
    // closing parenthesis it is an operator.
    const prev = [...tokens].reverse().find((t) => t.kind !== 'ws');
    const operandBefore = !!prev && (prev.kind === 'num' || (prev.kind === 'op' && prev.value === ')'));
    const signed = (ch === '-' || ch === '+') && /[\d.]/.test(text[i + 1] ?? '') && !operandBefore;
    if (/[\d.]/.test(ch) || signed) {
      const m = numberAt(i);
      if (!m) throw new Error(`a number that does not parse in ${text}`);
      tokens.push({ kind: 'num', value: Number(m[0]) });
      i += m[0].length;
      continue;
    }
    const fn = /^([a-z-]+)\(/i.exec(text.slice(i));
    if (fn) {
      tokens.push({ kind: 'fn', name: fn[1]!.toLowerCase() });
      i += fn[0].length;
      continue;
    }
    if ('+-*/(),'.includes(ch)) {
      tokens.push({ kind: 'op', value: ch });
      i++;
      continue;
    }
    throw new Error(`a value the engine's arithmetic does not read: ${text}`);
  }
  return tokens;
}

/** Arithmetic over the tokens of `calc()`, `min()`, `max()` and plain numbers, white space ignored. */
class Arithmetic {
  private at = 0;
  constructor(private readonly tokens: readonly Token[]) {}

  private peek(): Token | undefined {
    while (this.tokens[this.at]?.kind === 'ws') this.at++;
    return this.tokens[this.at];
  }

  private take(): Token {
    const t = this.peek();
    if (!t) throw new Error('the value ends too soon');
    this.at++;
    return t;
  }

  private expect(op: string): void {
    const t = this.take();
    if (t.kind !== 'op' || t.value !== op) throw new Error(`expected ${op}`);
  }

  sum(): number {
    let value = this.product();
    for (let t = this.peek(); t?.kind === 'op' && (t.value === '+' || t.value === '-'); t = this.peek()) {
      this.at++;
      value = t.value === '+' ? value + this.product() : value - this.product();
    }
    return value;
  }

  private product(): number {
    let value = this.unary();
    for (let t = this.peek(); t?.kind === 'op' && (t.value === '*' || t.value === '/'); t = this.peek()) {
      this.at++;
      value = t.value === '*' ? value * this.unary() : value / this.unary();
    }
    return value;
  }

  private unary(): number {
    const t = this.take();
    if (t.kind === 'num') return t.value;
    if (t.kind === 'op' && t.value === '(') {
      const v = this.sum();
      this.expect(')');
      return v;
    }
    if (t.kind === 'op' && t.value === '-') return -this.unary();
    if (t.kind === 'fn' && t.name === 'calc') {
      const v = this.sum();
      this.expect(')');
      return v;
    }
    if (t.kind === 'fn' && (t.name === 'min' || t.name === 'max')) {
      const args = [this.sum()];
      while (this.peek()?.kind === 'op' && (this.peek() as { value: string }).value === ',') {
        this.at++;
        args.push(this.sum());
      }
      this.expect(')');
      return t.name === 'min' ? Math.min(...args) : Math.max(...args);
    }
    throw new Error(`a function or symbol the engine's arithmetic does not read`);
  }

  done(): boolean {
    return this.peek() === undefined;
  }
}

/** One computed value: a number, or an `oklch()` color's three components. */
function evaluateValue(text: string): number | NasOklch {
  const trimmed = text.trim();
  if (/^oklch\(/i.test(trimmed)) {
    const inner = trimmed.slice(trimmed.indexOf('(') + 1, closeParen(trimmed, trimmed.indexOf('(')));
    const parts = splitTop(inner.replace(/\s+/g, ' '), ' ');
    if (parts.length !== 3) throw new Error(`oklch() takes three components: ${trimmed}`);
    return parts.map((p) => evaluateValue(p) as number) as unknown as NasOklch;
  }
  const arithmetic = new Arithmetic(tokenize(trimmed));
  const value = arithmetic.sum();
  if (!arithmetic.done()) throw new Error(`a value with more than one term: ${trimmed}`);
  return value;
}

// The color tokens a stylesheet computes for a theme on the page's root: daisyUI's twenty, the seven inks, the eight data-viz
// colors and a soft theme's three, each an OKLCH triple, by custom property. It reads the sheet as the browser does: the rules
// that match, by specificity and then order, `var()` with its fallback, and the arithmetic `calc()`, `min()`, `max()` and
// `oklch()` perform. A token the sheet leaves unset, or cannot compute, is absent.
/** Returns the theme colors a stylesheet sets on the page, by CSS variable. */
export function engineTokens(css: string, context: NasTokenContext): Readonly<Record<string, NasOklch>> {
  const rules = parseRules(css);
  const attributes: Record<string, string> = { 'data-theme': context.theme };
  if (context.scheme) attributes['data-scheme'] = context.scheme;
  const declared = winners(rules, { root: true, attributes }, context.os ?? 'light');
  const out: Record<string, NasOklch> = {};
  for (const name of [...NAS_COMPOSED_TOKENS, ...NAS_SOFT_TOKENS]) {
    const raw = declared.get(name);
    if (raw === undefined) continue;
    const text = substitute(raw, declared, new Set([name]));
    if (text === null) continue;
    const value = evaluateValue(text);
    if (Array.isArray(value)) out[name] = value as NasOklch;
  }
  return out;
}

/** Returns the `color-scheme` a stylesheet sets on the page, or null. */
export function engineColorScheme(css: string, context: NasTokenContext): string | null {
  const attributes: Record<string, string> = { 'data-theme': context.theme };
  if (context.scheme) attributes['data-scheme'] = context.scheme;
  const declared = winners(parseRules(css), { root: true, attributes }, context.os ?? 'light');
  const raw = declared.get('color-scheme');
  return raw === undefined ? null : substitute(raw, declared, new Set());
}
