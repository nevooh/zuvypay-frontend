// Same public KRA PAYE bands the backend calculator uses — this just breaks
// the total down per-band for display in the employee detail modal, since
// the backend only ever returns the final PAYE figure.
const BANDS = [
  { upTo: 24000, rate: 0.10, label: 'First KES 24,000' },
  { upTo: 8333, rate: 0.25, label: 'Next KES 8,333' },
  { upTo: 467667, rate: 0.30, label: 'Next KES 467,667' },
  { upTo: 300000, rate: 0.325, label: 'Next KES 300,000' },
  { upTo: Infinity, rate: 0.35, label: 'Above KES 800,000' },
];

export function breakdownPayeBands(taxableIncome) {
  let remaining = Math.max(0, Number(taxableIncome) || 0);
  const rows = [];
  for (const band of BANDS) {
    if (remaining <= 0) {
      rows.push({ ...band, amountTaxed: 0, tax: 0 });
      continue;
    }
    const amountTaxed = Math.min(remaining, band.upTo);
    const tax = Math.round(amountTaxed * band.rate * 100) / 100;
    rows.push({ ...band, amountTaxed, tax });
    remaining -= amountTaxed;
  }
  return rows;
}
