/** Word-level LCS diff (pure, testable). */
export type DiffPart = { type: 'same' | 'add' | 'del'; text: string };
export function diffWords(a: string, b: string): DiffPart[] {
  const A = a.split(/(\s+)/).filter(Boolean), B = b.split(/(\s+)/).filter(Boolean);
  if (A.length * B.length > 25_000_000) return [{ type: 'del', text: a }, { type: 'add', text: b }];
  const n = A.length, m = B.length; const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out: DiffPart[] = []; const push = (type: DiffPart['type'], text: string) => { const l = out[out.length - 1]; l && l.type === type ? (l.text += text) : out.push({ type, text }); };
  let i = 0, j = 0;
  while (i < n && j < m) { if (A[i] === B[j]) { push('same', A[i]); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) push('del', A[i++]); else push('add', B[j++]); }
  while (i < n) push('del', A[i++]); while (j < m) push('add', B[j++]);
  return out;
}
