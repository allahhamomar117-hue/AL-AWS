// Older runs, trials and quotes stored the generated tonnage suffix in the name.
export const machineDisplayName = (name: string | null | undefined) =>
  (name ?? '').replace(
    /\s+(?:[-·]\s*)?[0-9٠-٩۰-۹]+(?:[.,٬٫][0-9٠-٩۰-۹]+)*\s+طن\s*$/u,
    ''
  );
