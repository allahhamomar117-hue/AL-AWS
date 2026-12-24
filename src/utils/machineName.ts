import { normalizeEnglishNumerals } from './format';

// Older runs, trials and quotes stored the generated tonnage suffix in the name.
export const machineDisplayName = (name: string | null | undefined) =>
  normalizeEnglishNumerals(name ?? '').replace(
    /\s+(?:[-·]\s*)?\d+(?:[.,٬٫]\d+)*\s+طن\s*$/u,
    ''
  );
