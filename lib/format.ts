export const pct = (x: number, digits = 0) => `${(x * 100).toFixed(digits)}%`;
export const num = (x: number, digits = 2) => x.toFixed(digits);
export const ms = (x: number) => `${Math.round(x)}ms`;
export const signed = (x: number, digits = 2) => `${x >= 0 ? "+" : ""}${x.toFixed(digits)}`;
export const signedPct = (x: number, digits = 1) => `${x >= 0 ? "+" : ""}${(x * 100).toFixed(digits)}pp`;
export const signedMs = (x: number) => `${x >= 0 ? "+" : ""}${Math.round(x)}ms`;
