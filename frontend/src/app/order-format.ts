import type { OrderDto } from '../generated';

const currency = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  minimumFractionDigits: 0,
});
const plural = new Intl.PluralRules('ru');
export function positions(count: number) {
  const form = plural.select(count);
  return count + ' ' + (form === 'one' ? 'позиция' : form === 'few' ? 'позиции' : 'позиций');
}
export function money(kopecks: number) {
  return currency.format(kopecks / 100);
}
export function eta(value: string) {
  return value.replace(/(\d)-(\d)/g, '$1–$2').replace(' после оплаты', ' после\u00a0оплаты');
}

export function shippingGroups(items: OrderDto['items']) {
  const groups = new Map<
    string,
    { label: string; items: OrderDto['items']; amount: number | null }
  >();
  for (const item of items) {
    const key = item.status === 'pending' ? 'pending' : (item.shippingEta ?? 'unknown');
    const label =
      item.status === 'pending'
        ? 'Ожидает подбора'
        : item.shippingEta
          ? eta(item.shippingEta)
          : 'Срок уточняется';
    const group = groups.get(key) ?? { label, items: [], amount: null };
    group.items.push(item);
    if (item.lineTotalKopecks !== null) group.amount = (group.amount ?? 0) + item.lineTotalKopecks;
    groups.set(key, group);
  }
  return groups;
}
