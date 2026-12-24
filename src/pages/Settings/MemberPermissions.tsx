import { useState } from 'react';
import {
  permissionKeys,
  readPermissions,
  type Permissions,
  type Permission,
} from '../../../supabase/functions/_shared/permissions';
import type { MemberRow } from './CreateCompanyUser';

const labels: Record<Permission, string> = {
  production: 'التشغيل',
  consignments: 'أمانات للغير',
  delivery_notes: 'إشعار تسليم',
  inventory_view: 'المستودع (قراءة فقط)',
  molds: 'القوالب (قراءة فقط)',
  cnc: 'قسم CNC',
  can_view_finance: 'عرض الأسعار والبيانات المالية',
};

export function PermissionFields({
  value,
  onChange,
}: {
  value: Permissions;
  onChange: (next: Permissions) => void;
}) {
  return (
    <fieldset className="sm:col-span-2">
      <legend className="mb-2 font-bold">مهام العامل</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {permissionKeys.map((key) => (
          <label
            key={key}
            className="flex items-center gap-2 rounded-lg border p-2 text-sm"
          >
            <input
              type="checkbox"
              checked={value[key]}
              onChange={(event) =>
                onChange({ ...value, [key]: event.target.checked })
              }
            />
            {labels[key]}
          </label>
        ))}
      </div>
      <p className="mt-2 text-xs">
        تظهر الأسعار فقط عند تفعيل عرض البيانات المالية ضمن الأقسام الممنوحة.
      </p>
    </fieldset>
  );
}

export default function MemberPermissions({
  member,
  canEdit,
  save,
}: {
  member: MemberRow;
  canEdit: boolean;
  save: (value: Permissions) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState<Permissions | null>(null);
  const [busy, setBusy] = useState(false);
  const flags = readPermissions(member.permissions);
  const granted = permissionKeys
    .filter((key) => flags[key])
    .map((key) => labels[key]);
  const badges = !member.is_active
    ? ['غير نشط']
    : member.role === 'ADMIN'
      ? ['جميع الصلاحيات']
      : member.role === 'STAFF'
        ? ['صلاحيات الموظف']
        : granted.length
          ? granted
          : ['بلا صلاحيات'];
  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap gap-1">
        {badges.map((label) => (
          <span
            className="rounded-full bg-sky-100 px-2 py-1 text-xs text-sky-900"
            key={label}
          >
            {label}
          </span>
        ))}
      </div>
      {canEdit &&
        member.role === 'OPERATOR' &&
        (draft ? (
          <fieldset
            disabled={busy}
            className="space-y-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-900"
          >
            <PermissionFields value={draft} onChange={setDraft} />
            <button
              type="button"
              className="ui-button ui-button-primary"
              onClick={async () => {
                setBusy(true);
                try {
                  if (await save(draft)) setDraft(null);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? 'جارٍ الحفظ' : 'حفظ الصلاحيات'}
            </button>
            <button
              type="button"
              className="px-4"
              onClick={() => setDraft(null)}
            >
              إلغاء
            </button>
          </fieldset>
        ) : (
          <button
            type="button"
            className="text-sm font-bold text-primary-700 dark:text-primary-300"
            onClick={() => setDraft(flags)}
          >
            تعديل الصلاحيات
          </button>
        ))}
    </div>
  );
}
