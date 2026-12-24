export const defaultPermissions = {
  production: true,
  consignments: true,
  delivery_notes: true,
  inventory_view: false,
  molds: false,
  cnc: false,
  can_view_finance: false,
};

export type Permissions = typeof defaultPermissions;
export type Permission = keyof Permissions;
export const permissionKeys = Object.keys(defaultPermissions) as Permission[];

export function validPermissions(
  value: unknown
): value is Partial<Permissions> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.entries(value).every(
      ([key, enabled]) =>
        Object.hasOwn(defaultPermissions, key) && typeof enabled === 'boolean'
    )
  );
}

// Only legacy memberships get defaults. Omitted flags in a custom set are denied.
export function readPermissions(value: unknown): Permissions {
  if (value === undefined) return defaultPermissions;
  const flags = validPermissions(value) ? value : {};
  return Object.fromEntries(
    permissionKeys.map((key) => [key, flags[key] === true])
  ) as Permissions;
}
