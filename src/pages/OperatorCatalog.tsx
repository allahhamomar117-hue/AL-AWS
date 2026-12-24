import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTenant } from '../shared/contexts/tenantState';
import { supabase } from '../utils/supabaseClient';

const statuses: Record<string, string> = {
  ready: 'جاهز',
  maintenance: 'صيانة',
  waiting: 'انتظار',
  active: 'نشط',
  review: 'مراجعة',
};

export default function OperatorCatalog({ molds }: { molds: boolean }) {
  const { companyId, membership } = useTenant();
  const finance = !molds && membership.permissions?.can_view_finance === true;
  const [search, setSearch] = useState('');
  const {
    data = [],
    isPending,
    isError,
  } = useQuery({
    queryKey: [
      'operator-catalog',
      companyId,
      membership.user_id,
      molds,
      finance,
    ],
    queryFn: async () => {
      const { data, error } = await supabase
        .from(molds ? 'operator_molds' : 'operator_inventory')
        .select(
          molds
            ? 'id,title,code,department,status'
            : finance
              ? 'id,name,kind,amount,unit,purchase_price'
              : 'id,name,kind,amount,unit'
        )
        .eq('company_id', companyId)
        .order(molds ? 'title' : 'name');
      if (error) throw error;
      return (data as unknown as Record<string, string | number | null>[]).map(
        (row) => ({
          key: String(row.kind ?? '') + '-' + row.id,
          cells: molds
            ? [
                row.title,
                row.code,
                row.department,
                statuses[String(row.status)] ?? row.status,
              ]
            : [
                row.name,
                row.kind,
                row.amount,
                row.unit,
                ...(finance ? [row.purchase_price] : []),
              ],
        })
      );
    },
  });
  const headers = molds
    ? ['القالب', 'الرمز', 'القسم', 'الحالة']
    : [
        'الصنف',
        'النوع',
        'الرصيد',
        'الوحدة',
        ...(finance ? ['آخر سعر شراء للوحدة ($)'] : []),
      ];
  const rows = data.filter((row) =>
    row.cells.join(' ').toLowerCase().includes(search.trim().toLowerCase())
  );
  return (
    <main className="mx-auto max-w-6xl space-y-4 p-4">
      <h1 className="text-xl font-bold">{molds ? 'القوالب' : 'المستودع'}</h1>
      <input
        type="search"
        aria-label="بحث"
        placeholder="بحث…"
        className="w-full rounded-xl border bg-transparent p-3"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {isPending ? (
        <p>جارٍ التحميل…</p>
      ) : isError ? (
        <p role="alert">تعذر تحميل البيانات.</p>
      ) : !rows.length ? (
        <p>لا توجد نتائج.</p>
      ) : (
        <div className="overflow-auto rounded-xl border">
          <table className="w-full whitespace-nowrap text-start">
            <thead className="bg-primary-900 text-white">
              <tr>
                {headers.map((label) => (
                  <th className="p-3 text-start" key={label}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr className="border-t" key={row.key}>
                  {row.cells.map((cell, i) => (
                    <td key={headers[i]} className="p-3">
                      {cell ?? '—'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
