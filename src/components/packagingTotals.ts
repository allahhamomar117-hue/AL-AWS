export const group = (count = '1') => ({ count, kg: '', pieces: '', description: '' });
export const newItem = () => ({ name: '', bags: false, groups: [group('')] });
export type Item = ReturnType<typeof newItem>;
export type Packaging = { items: Item[]; note: string };

export function totals(items: Item[]) {
  let grams = 0;
  let pieces = 0;
  for (const item of items) {
    for (const row of item.groups) {
      const multiplier = item.bags ? Number(row.count) : 1;
      grams += multiplier * Math.round(Number(row.kg) * 1000);
      pieces += multiplier * Number(row.pieces);
    }
  }
  return { kg: grams / 1000, pieces };
}
