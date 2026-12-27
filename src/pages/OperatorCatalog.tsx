import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTenant } from '../shared/contexts/tenantState';
import { useLang } from '../shared/hooks/useLang';
import { supabase } from '../utils/supabaseClient';

export default function OperatorCatalog({ molds }: { molds: boolean }) {
  const { companyId, membership } = useTenant();
  const { tr } = useLang();
  const statuses: Record<string, string> = {
    ready: tr('جاهز', 'Ready'),
    maintenance: tr('صيانة', 'Maintenance'),
    waiting: tr('انتظار', 'Waiting'),
    active: tr('نشط', 'Active'),
    review: tr('مراجعة', 'Review'),
  };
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
                row.status,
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
    ? [tr('القالب', 'Mold'), tr('الرمز', 'Code'), tr('القسم', 'Department'), tr('الحالة', 'Status')]
    : [
        tr('الصنف', 'Item'),
        tr('النوع', 'Type'),
        tr('الرصيد', 'Stock'),
        tr('الوحدة', 'Unit'),
        ...(finance ? [tr('آخر سعر شراء للوحدة ($)', 'Last unit purchase price ($)')] : []),
      ];
  const rows = data.filter((row) =>
    row.cells.join(' ').toLowerCase().includes(search.trim().toLowerCase())
  );
  return (
    <main className="mx-auto max-w-6xl space-y-4 p-4">
      <h1 className="text-xl font-bold">{molds ? tr('القوالب', 'Molds') : tr('المستودع', 'Warehouse')}</h1>
      <input
        type="search"
        aria-label={tr('بحث', 'Search')}
        placeholder={tr('بحث…', 'Search…')}
        className="w-full rounded-xl border bg-transparent p-3"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {isPending ? (
        <p>{tr('جارٍ التحميل…', 'Loading…')}</p>
      ) : isError ? (
        <p role="alert">{tr('تعذر تحميل البيانات.', 'Unable to load data.')}</p>
      ) : !rows.length ? (
        <p>{tr('لا توجد نتائج.', 'No results.')}</p>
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
                      {molds && i === 3
                        ? (statuses[String(cell)] ?? cell ?? '—')
                        : (cell ?? '—')}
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
