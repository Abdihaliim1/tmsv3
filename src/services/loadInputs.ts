export function calculateFscAmount(input: { enabled: boolean; type?: string; rate: number; miles: number; linehaul: number; savedAmount?: number }): number {
  if (!input.enabled) return 0;
  const rate = Number(input.rate) || 0;
  if (!input.type || rate <= 0) return Number(input.savedAmount) || 0;
  if (input.type === 'per_mile') return Math.round(((Number(input.miles) || 0) * rate + Number.EPSILON) * 100) / 100;
  if (input.type === 'percentage') return Math.round(((Number(input.linehaul) || 0) * (rate / 100) + Number.EPSILON) * 100) / 100;
  if (input.type === 'flat') return Math.round((rate + Number.EPSILON) * 100) / 100;
  return 0;
}
export function calculateDetentionAmount(hours: number, rate: number, current: number): number {
  return hours > 0 && rate > 0 ? Math.round((hours * rate + Number.EPSILON) * 100) / 100 : current;
}
