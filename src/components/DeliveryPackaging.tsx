import { group, newItem, totals, type Item, type Packaging } from './packagingTotals';
import { useLang } from '../shared/hooks/useLang';

const field = 'mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-sm font-normal';
const action = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-primary-700';

function summary(items: Item[], tr: (arabic: string, english: string) => string) {
  const { kg, pieces } = totals(items);
  return (
    kg +
    ` ${tr('كغ', 'kg')}` +
    (pieces ? ` · ${pieces} ${tr('قطعة', 'pieces')}` : '')
  );
}

export function PackagingEditor({ value, change, linked }: {
  value: Packaging;
  change: (next: Packaging) => void;
  linked: boolean;
}) {
  const { tr } = useLang();
  const { items } = value;
  const replace = (next: Item[]) => change({ ...value, items: next });
  return (
    <div className="col-span-full space-y-3 text-xs font-bold text-slate-700">
      {items.map((item, index) => {
        const update = (patch: Partial<Item>) =>
          replace(items.map((entry, i) => i === index ? { ...entry, ...patch } : entry));
        return (
          <fieldset key={index} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <legend>{tr('البند', 'Item')} {index + 1}</legend>
            <div className="flex flex-wrap items-end gap-3">
              <label className="grow">{tr('اسم الصنف', 'Item name')}
                <input required pattern=".*\S.*" className={field} value={item.name}
                  onChange={e => update({ name: e.target.value })} />
              </label>
              <label>{tr('طريقة الإدخال', 'Entry method')}
                <select className={field} value={item.bags ? 'bags' : 'total'}
                  onChange={e => update({ bags: e.target.value === 'bags', groups: [group(e.target.value === 'bags' ? '1' : '')] })}>
                  <option value="total">{tr('إجمالي مباشر', 'Enter totals')}</option>
                  <option value="bags">{tr('بالأكياس', 'By bags')}</option>
                </select>
              </label>
              {index > 0 && <button type="button" className="p-2 text-red-700"
                onClick={() => replace(items.filter((_, i) => i !== index))}>
                {tr('حذف البند', 'Remove item')}
              </button>}
            </div>
            {item.groups.map((row, j) => {
              const edit = (patch: Partial<typeof row>) => update({
                groups: item.groups.map((g, i) => i === j ? { ...g, ...patch } : g),
              });
              return (
                <div key={j} className="grid items-end gap-2 border-t border-slate-200 pt-3 sm:grid-cols-3">
                  <label>{item.bags
                    ? (j ? tr('عدد الأكياس', 'Number of bags') : tr('عدد الأكياس القياسية', 'Standard bag count'))
                    : tr('عدد الأكياس (اختياري)', 'Number of bags (optional)')}
                    <input className={field} type="number" min="1" required={item.bags}
                      value={row.count} onChange={e => edit({ count: e.target.value })} />
                  </label>
                  <label>{item.bags
                    ? tr('وزن الكيس (كغ)', 'Bag weight (kg)')
                    : tr('إجمالي الوزن (كغ)', 'Total weight (kg)')}
                    <input className={field} type="number" required min="0.001" step="0.001"
                      value={row.kg} onChange={e => edit({ kg: e.target.value })} />
                  </label>
                  <label>{item.bags
                    ? tr('القطع لكل كيس', 'Pieces per bag')
                    : tr('إجمالي القطع', 'Total pieces')} ({tr('اختياري', 'optional')})
                    <input className={field} type="number" min="1"
                      value={row.pieces} onChange={e => edit({ pieces: e.target.value })} />
                  </label>
                  {j > 0 && <>
                    <label className="sm:col-span-2">
                      {tr('وصف (اختياري)', 'Description (optional)')}
                      <input className={field} maxLength={120} value={row.description}
                        onChange={e => edit({ description: e.target.value })} />
                    </label>
                    <button className="p-2 text-red-700" type="button"
                      onClick={() => update({ groups: item.groups.filter((_, i) => i !== j) })}>
                      {tr('حذف السطر', 'Remove row')}
                    </button>
                  </>}
                </div>
              );
            })}
            {item.bags && <button className={action} type="button"
              onClick={() => update({ groups: [...item.groups, group()] })}>
              + {tr('إضافة كيس بوزن مختلف', 'Add bag with different weight')}
            </button>}
            <p>{tr('إجمالي البند', 'Item total')} · {summary([item], tr)}</p>
          </fieldset>
        );
      })}
      {!linked && <button type="button" className={action}
        onClick={() => replace([...items, newItem()])}>
        + {tr('إضافة صنف', 'Add item')}
      </button>}
      <label className="block">
        {tr('ملاحظة الإشعار (لا تؤثر في الإجمالي)', 'Delivery note (not included in totals)')}
        <input className={field} value={value.note} maxLength={300}
          onChange={e => change({ ...value, note: e.target.value })} />
      </label>
      <output className="block rounded-lg bg-blue-50 p-3 text-sm text-blue-900">
        {tr('إجمالي الإشعار', 'Delivery note total')} · {summary(items, tr)} — {tr('تُجمع القطع المدخلة فقط', 'Only entered pieces are counted')}
      </output>
    </div>
  );
}

export function PackagingRows({
  details,
  start,
  end,
}: {
  details: Packaging;
  start: number;
  end?: number;
}) {
  const { tr } = useLang();
  return (
    <>
      {details.items.slice(start, end).map((item, i) => {
        const total = totals([item]);
        return (
          <tr key={start + i} data-print-row>
            <td className="p-2">{start + i + 1}</td>
            <td className="p-2 text-right">
              <strong>{item.name}</strong>
            </td>
            <td className="p-2 text-right">
              {item.groups.map((g, j) => (
                <div key={j} className="text-xs">
                  {j > 0 &&
                    `${g.description || tr('كيس إضافي', 'Additional bag')} · `}
                  {item.bags ? (
                    <>
                      {g.count} {tr('كيس', 'bags')} × {g.kg} {tr('كغ', 'kg')} ={' '}
                      {totals([{ ...item, groups: [g] }]).kg} {tr('كغ', 'kg')}
                      {g.pieces && (
                        <>
                          {' '}
                          ({g.pieces}{' '}
                          {tr('قطعة/كيس، المجموع', 'pieces/bag, total')}{' '}
                          {Number(g.count) * Number(g.pieces)}{' '}
                          {tr('قطعة', 'pieces')})
                        </>
                      )}
                    </>
                  ) : (
                    g.count && `${g.count} ${tr('كيس', 'bags')}`
                  )}
                </div>
              ))}
            </td>
            <td className="p-2">{total.pieces || '—'}</td>
            <td className="p-2">{total.kg}</td>
          </tr>
        );
      })}
    </>
  );
}
