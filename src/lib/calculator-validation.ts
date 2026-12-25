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

// Decimal/scientific notation matches the medical number inputs; exclude Number()'s
// hexadecimal/binary syntax. Reuse the shared blank/nonfinite parser.
export function getMedicalInputError(raw: string, label: string, positive = true): string | null {
  const value = parseFiniteInput(raw);
  if (value === null || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw.trim())) {
    return `${label}: enter a finite number.`;
  }
  if (positive && value <= 0) return `${label} must be greater than zero.`;
  return null;
}

function medicalNumber(raw: string, label: string, positive = true): number {
  const error = getMedicalInputError(raw, label, positive);
  if (error) throw new Error(error);
  return Number(raw.trim());
}

function supportedPositiveResult(value: number, decimals: number): number {
  const rounded = Number(value.toFixed(decimals));
  if (!Number.isFinite(value) || !Number.isFinite(rounded) || rounded <= 0) {
    throw new Error('Values are outside the supported calculation or display range.');
  }
  return rounded;
}

export function calculateIolPower(axialLength: string, keratometry: string, targetRefraction: string, aConstant: string) {
  // Mathematical input constraints only, not validated clinical measurement ranges.
  const al = medicalNumber(axialLength, 'Axial length');
  const k = medicalNumber(keratometry, 'Keratometry');
  const ref = medicalNumber(targetRefraction, 'Target refraction', false);
  const a = medicalNumber(aConstant, 'A-constant');
  const power = a - 2.5 * al - 0.9 * k + 0.5 * (ref * -1);
  if (!Number.isFinite(power) || power <= 0) {
    throw new Error('Calculated IOL power must be positive and finite for this educational model.');
  }
  return {
    approximatePower: supportedPositiveResult(power, 2),
    focalLengthMm: supportedPositiveResult(1000 / power, 1),
  };
}

export function calculateIvDripRate(volume: string, timeHours: string, dropFactor: string) {
  const vol = medicalNumber(volume, 'Volume');
  const hours = medicalNumber(timeHours, 'Duration');
  const factor = medicalNumber(dropFactor, 'Drop factor');
  const minutes = hours * 60;
  const drops = vol * factor;
  if (!Number.isFinite(minutes) || !Number.isFinite(drops) || minutes <= 0 || drops <= 0) {
    throw new Error('Values are outside the supported calculation range.');
  }
  return {
    mlPerHour: supportedPositiveResult(vol / hours, 2),
    gttPerMinute: supportedPositiveResult(drops / minutes, 2),
  };
}

export function calculateBsa(heightCm: string, weightKg: string): number {
  const height = medicalNumber(heightCm, 'Height');
  const weight = medicalNumber(weightKg, 'Weight');
  const product = height * weight;
  if (!Number.isFinite(product) || product <= 0) {
    throw new Error('Values are outside the supported calculation range.');
  }
  return supportedPositiveResult(Math.sqrt(product / 3600), 2);
}
