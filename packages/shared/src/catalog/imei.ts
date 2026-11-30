const imeiPattern = /^\d{15}$/;

export const invalidImeiMessage =
  'O IMEI precisa ter 15 dígitos e o dígito verificador.';

export function isImei(value: string): boolean {
  return imeiPattern.test(value) && luhnValid(value);
}

function luhnValid(value: string): boolean {
  let sum = 0;

  for (
    let index = value.length - 1, doubleDigit = false;
    index >= 0;
    index -= 1
  ) {
    let digit = value.charCodeAt(index) - 48;

    if (doubleDigit) {
      digit *= 2;

      if (digit > 9) {
        digit -= 9;
      }
    }

    sum += digit;
    doubleDigit = !doubleDigit;
  }

  return sum % 10 === 0;
}

export function extractImeis(value: string): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  const runs = value.match(/\d+/g);

  if (!runs) {
    return found;
  }

  for (const run of runs) {
    if (run.length < 15) {
      continue;
    }

    for (let index = 0; index <= run.length - 15; ) {
      const candidate = run.slice(index, index + 15);

      if (!isImei(candidate)) {
        index += 1;
        continue;
      }

      if (!seen.has(candidate)) {
        seen.add(candidate);
        found.push(candidate);
      }

      index += 15;
    }
  }

  return found;
}

export interface ImeiSelection {
  imei: string;
  ignored: string[];
}

export function chooseImei1(imeis: readonly string[]): ImeiSelection | null {
  const unique: string[] = [];
  const seen = new Set<string>();

  for (const imei of imeis) {
    if (!isImei(imei) || seen.has(imei)) {
      continue;
    }

    seen.add(imei);
    unique.push(imei);
  }

  const first = unique[0];

  if (!first) {
    return null;
  }

  let selected = first;
  let selectedTail = Number(first.slice(-4));

  for (let index = 1; index < unique.length; index += 1) {
    const candidate = unique[index];

    if (!candidate) {
      continue;
    }

    const tail = Number(candidate.slice(-4));

    if (tail < selectedTail) {
      selected = candidate;
      selectedTail = tail;
    }
  }

  return {
    imei: selected,
    ignored: unique.filter((imei) => imei !== selected),
  };
}

export function selectImei1(value: string): ImeiSelection | null {
  return chooseImei1(extractImeis(value));
}
