import { useState } from 'react';
import { Button } from '@mantine/core';
import { IconClock, IconPackages, IconFileSpreadsheet } from '@tabler/icons-react';
import type { OrderDto as Order } from '../generated';
import { money, positions, shippingGroups, eta } from './order-format';

function ExportButton({ order }: { order: Order }) {
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  async function download() {
    setState('busy');
    try {
      const { exportOrder } = await import('./order-excel');
      await exportOrder(order);
      setState('idle');
    } catch {
      setState('failed');
    }
  }
  return (
    <div className="export">
      <Button
        variant="default"
        leftSection={<IconFileSpreadsheet size={18} aria-hidden />}
        onClick={download}
        loading={state === 'busy'}
        title="Скачать все позиции заявки в формате XLSX"
      >
        Вся заявка в Excel
      </Button>
      {state === 'failed' && <p role="alert">Не удалось создать файл. Попробуйте ещё раз.</p>}
    </div>
  );
}

function ItemRow({ item, received }: { item: Order['items'][number]; received: boolean }) {
  if (received) {
    return (
      <tr>
        <td className="number">{item.id}</td>
        <td className="client">{item.clientName}</td>
        <td className="quantity">
          <span className="mobile-label">Количество</span>
          {item.quantity} {item.unit}
        </td>
      </tr>
    );
  }
  return (
    <tr className={item.status === 'pending' ? 'pending' : undefined}>
      <td className="number">{item.id}</td>
      <td className="client">
        <span className="mobile-label">В заявке</span>
        {item.clientName}
      </td>
      <td className="supplier">
        <span className="mobile-label">Предложение поставщика</span>
        {item.supplierName ?? (
          <span className="waiting">
            <IconClock size={16} aria-hidden />
            Ожидает подбора
          </span>
        )}
        {item.supplierSku && <small>{item.supplierSku}</small>}
      </td>
      <td className="quantity">
        <span className="mobile-label">Количество</span>
        {item.quantity} {item.unit}
      </td>
      <td className="price">
        <span className="mobile-label">Цена</span>
        {item.unitPriceKopecks == null ? 'Уточняем' : money(item.unitPriceKopecks)}
      </td>
      <td className="sum">
        <span className="mobile-label">Сумма</span>
        {item.lineTotalKopecks == null ? 'Не включена в итог' : money(item.lineTotalKopecks)}
      </td>
      <td className="shipping">
        <span className="mobile-label">Отгрузка</span>
        {item.shippingEta ? eta(item.shippingEta) : 'Уточняем'}
      </td>
    </tr>
  );
}

export function Positions({ order, received }: { order: Order; received: boolean }) {
  const [filter, setFilter] = useState('all');
  const groups = shippingGroups(order.items);
  const selected = groups.get(filter);
  const visible = selected?.items ?? order.items;
  return (
    <section className="positions panel" aria-labelledby="positions">
      <div className="table-heading">
        <h2 id="positions">
          <IconPackages size={23} aria-hidden />
          Товары в заявке
        </h2>
        {!received && <ExportButton order={order} />}
      </div>
      {!received && (
        <div className="shipping-summary">
          <div className="filter-title">
            <h3>Сроки отгрузки</h3>
            <span role="status">
              Показано {visible.length} из {order.totalCount}
            </span>
          </div>
          <div role="group" aria-label="Фильтр по сроку отгрузки" className="filters">
            <button type="button" aria-pressed={!selected} onClick={() => setFilter('all')}>
              <strong>Все товары</strong>
              <span>{positions(order.totalCount)}</span>
            </button>
            {[...groups].map(([key, group]) => (
              <button
                type="button"
                className={key === 'pending' ? 'pending-filter' : undefined}
                aria-pressed={key === filter}
                key={key}
                onClick={() => setFilter(key === filter ? 'all' : key)}
              >
                <strong>{group.label}</strong>
                <span>
                  {positions(group.items.length)} ·{' '}
                  {group.amount === null ? 'Без цены' : money(group.amount)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
      <table aria-labelledby="positions" className={received ? 'received' : undefined}>
        <thead>
          <tr>
            <th scope="col">№</th>
            <th scope="col">В заявке</th>
            {received ? (
              <th scope="col">Количество</th>
            ) : (
              <>
                <th scope="col">Предложение поставщика</th>
                <th scope="col">Кол-во</th>
                <th scope="col">Цена</th>
                <th scope="col">Сумма</th>
                <th scope="col">Отгрузка</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {visible.map((item) => (
            <ItemRow key={item.id} item={item} received={received} />
          ))}
        </tbody>
      </table>
    </section>
  );
}
