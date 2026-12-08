export function parseFiniteInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

export function calculateThermalHeatFlow(
  tempAStr: string,
  tempBStr: string,
  resistanceStr: string,
): { t1: number; t2: number; r: number; deltaT: number; heatFlow: number } {
  const t1 = parseFiniteInput(tempAStr);
  const t2 = parseFiniteInput(tempBStr);
  const r = parseFiniteInput(resistanceStr);

  if (t1 === null || t2 === null || r === null) {
    throw new Error('Please enter valid finite numbers for all fields.');
  }
  if (r <= 0) {
    throw new Error('Thermal resistance must be greater than 0.');
  }

  const deltaT = Math.abs(t1 - t2);
  const heatFlow = deltaT / r;
  if (!Number.isFinite(deltaT) || !Number.isFinite(heatFlow)) {
    throw new Error('Values are too large to calculate heat flow.');
  }

  return { t1, t2, r, deltaT, heatFlow };
}

export function calculateRoi(
  initialStr: string,
  finalStr: string,
): { initial: number; final: number; profit: number; roi: number } {
  const initial = parseFiniteInput(initialStr);
  const final = parseFiniteInput(finalStr);

  if (initial === null || initial <= 0 || final === null) {
    throw new Error('Please enter a positive initial investment and a valid final value.');
  }

  const profit = final - initial;
  const roi = (profit / initial) * 100;
  if (!Number.isFinite(profit) || !Number.isFinite(roi)) {
    throw new Error('Values are too large to calculate ROI.');
  }

  return { initial, final, profit, roi };
}

export function convertSnellenToLogMAR(snellen: string): number | null {
  const parts = snellen.split('/');
  if (parts.length !== 2) return null;

  const numerator = parseFiniteInput(parts[0]);
  const denominator = parseFiniteInput(parts[1]);
  if (numerator === null || denominator === null || numerator <= 0 || denominator <= 0) {
    return null;
  }

  const logmar = Math.log10(denominator / numerator);
  if (!Number.isFinite(logmar)) return null;

  const rounded = parseFloat(logmar.toFixed(2));
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function convertLogMARToSnellen(logmar: string): string | null {
  const logmarNum = parseFiniteInput(logmar);
  if (logmarNum === null) return null;

  const denominator = 20 * Math.pow(10, logmarNum);
  const roundedDenominator = Math.round(denominator);
  if (!Number.isFinite(denominator) || roundedDenominator < 1 || roundedDenominator > 1_000_000) {
    return null;
  }

  return `20/${roundedDenominator}`;
}
