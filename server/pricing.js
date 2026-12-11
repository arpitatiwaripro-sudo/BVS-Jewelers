const r2 = (n) => Math.round(n * 100) / 100;
export function ratesReady(s) { return !!(s && s.gold22 > 0 && s.silver925 > 0); }
// Final = metal value + making + GST. Rate is base market rate + local (Dholpur) adjustment.
export function price(p, s) {
  if (!ratesReady(s)) return null;
  const rate = p.metal === 'gold' ? s.gold22 + (s.goldAdj || 0) : s.silver925 + (s.silverAdj || 0);
  const metalValue = p.weight * rate;
  const making = s.makingType === 'percent' ? metalValue * s.makingValue / 100 : p.weight * s.makingValue;
  const gst = (metalValue + making) * s.gstPercent / 100;
  return { rate: r2(rate), metalValue: r2(metalValue), making: r2(making), gst: r2(gst), gstPercent: s.gstPercent, total: Math.round(metalValue + making + gst) };
}
