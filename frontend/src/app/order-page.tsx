'use client';

import { useState } from 'react';
import { Button, Modal, NativeSelect, SegmentedControl, UnstyledButton } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
  IconBuilding,
  IconCheck,
  IconChevronDown,
  IconClipboardCheck,
  IconClock,
  IconDownload,
  IconFileInvoice,
  IconLayersIntersect,
  IconLogin,
  IconLogout,
  IconPackages,
  IconSearch,
} from '@tabler/icons-react';
import {
  getDownloadAccountInvoiceUrl,
  getDownloadInvoiceUrl,
  type OrderDto as Order,
} from '../generated';
import { ThemeToggle } from './theme-toggle';

const currency = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  minimumFractionDigits: 0,
});
const money = (kopecks: number) => currency.format(kopecks / 100);

function Header({ payer, onLogout }: { payer: Order['payer']; onLogout?: () => void }) {
  const [opened, { open, close }] = useDisclosure(false);
  return (
    <header>
      <div className="container header-inner">
        <div className="brand">
          <IconLayersIntersect size={36} stroke={2.2} aria-hidden />
          Plazma<span>Online</span>
        </div>
        <div className="header-actions">
          <UnstyledButton className="payer" onClick={open} aria-haspopup="dialog">
            <span className="payer-icon">
              <IconBuilding size={20} aria-hidden />
            </span>
            {payer.name}
            <IconChevronDown size={16} aria-hidden />
          </UnstyledButton>
          <ThemeToggle />
          {onLogout ? (
            <Button variant="light" onClick={onLogout} aria-label="Выйти">
              <IconLogout size={18} aria-hidden />
              <span>Выйти</span>
            </Button>
          ) : (
            <Button variant="light" component="a" href="/login" aria-label="Войти">
              <IconLogin size={18} aria-hidden />
              <span>Войти</span>
            </Button>
          )}
        </div>
        <Modal
          opened={opened}
          onClose={close}
          title="Реквизиты плательщика"
          centered
          closeButtonProps={{ 'aria-label': 'Закрыть' }}
        >
          <dl className="details">
            <dt>Организация</dt>
            <dd>{payer.name}</dd>
            <dt>ИНН</dt>
            <dd>{payer.inn}</dd>
            <dt>КПП</dt>
            <dd>{payer.kpp}</dd>
            <dt>Адрес</dt>
            <dd>{payer.address}</dd>
            <dt>Эл. почта</dt>
            <dd>{payer.email}</dd>
          </dl>
          <p className="muted">{payer.note}</p>
        </Modal>
      </div>
    </header>
  );
}

const steps = [
  { id: 'received', label: 'Заявка получена', icon: IconClipboardCheck },
  { id: 'matching', label: 'Подбираем товары', icon: IconSearch },
  { id: 'ready', label: 'Предложение готово', icon: IconFileInvoice },
  { id: 'confirmed', label: 'Предложение подтверждено', icon: IconCheck },
] as const;

type Stage = Order['stage'];

function stageDetails(order: Order, stage: Stage) {
  const count = order.processedCount;
  switch (stage) {
    case 'received':
      return {
        status: 'Получена',
        title: `Получили заявку на ${order.totalCount} позиций`,
        description:
          'Дальше проверим наличие у поставщиков, подберём товары и уточним цены и сроки отгрузки.',
      };
    case 'matching':
      return {
        status: 'В обработке',
        title: `Подобрали ${count} из ${order.totalCount} позиций`,
        description:
          'Уточняем цену и срок отгрузки последней позиции. Когда предложение будет готово, вы сможете его проверить и подтвердить.',
      };
    case 'ready':
      return {
        status: 'Ждём подтверждения',
        title: `Проверьте предложение по ${count} позициям`,
        description:
          'Сверьте товары, цены и сроки отгрузки. Если всё подходит, подтвердите предложение. Последняя позиция пока в подборе.',
      };
    case 'confirmed':
      return {
        status: 'Подтверждена',
        title: `Вы подтвердили ${count} позиций`,
        description:
          'Последняя позиция остаётся в подборе. Следующий шаг — оплата по счёту за подтверждённые товары.',
      };
  }
}

function ConfirmOffer({ order, onConfirm }: { order: Order; onConfirm: () => void }) {
  const [opened, { open, close }] = useDisclosure(false);
  return (
    <>
      <Button onClick={open} color="teal.8" leftSection={<IconCheck size={18} aria-hidden />}>
        Подтвердить предложение
      </Button>
      <Modal
        opened={opened}
        onClose={close}
        title="Подтвердить предложение?"
        centered
        closeButtonProps={{ 'aria-label': 'Закрыть' }}
      >
        <p>
          Вы подтверждаете {order.processedCount} позиций на сумму{' '}
          <strong>{money(order.totalKopecks)}</strong>. Последняя позиция пока в подборе и в эту сумму не
          входит.
        </p>
        <p className="muted">Это учебный сценарий. Подтверждение действует только на этой странице.</p>
        <div className="confirm-actions">
          <Button variant="default" onClick={close}>
            Отмена
          </Button>
          <Button color="teal.8" onClick={onConfirm}>
            Подтвердить
          </Button>
        </div>
      </Modal>
    </>
  );
}

function Progress({
  order,
  stage,
  details,
  onConfirm,
}: {
  order: Order;
  stage: Stage;
  details: ReturnType<typeof stageDetails>;
  onConfirm: () => void;
}) {
  const current = steps.findIndex((step) => step.id === stage);
  return (
    <section className="progress panel" aria-label="Обработка заявки">
      <ol className="steps">
        {steps.map(({ id, label, icon: Icon }, index) => (
          <li
            key={id}
            className={index < current ? 'done' : undefined}
            aria-current={index === current ? 'step' : undefined}
          >
            <span aria-hidden>{index < current ? <IconCheck /> : <Icon />}</span>
            {label}
          </li>
        ))}
      </ol>
      <div className="progress-copy">
        <div role="status">
          <h2>{details.title}</h2>
          <p>{details.description}</p>
        </div>
        {stage === 'ready' ? (
          <ConfirmOffer order={order} onConfirm={onConfirm} />
        ) : (
          <div className="notice">
            <IconCheck size={17} aria-hidden />
            {stage === 'confirmed' ? 'В демо оплата не требуется' : 'Сейчас от вас ничего не требуется'}
          </div>
        )}
      </div>
    </section>
  );
}

function Invoice({ order, stage, invoiceUrl }: { order: Order; stage: Stage; invoiceUrl: string }) {
  if (stage === 'received') {
    return (
      <section className="invoice panel" aria-label="Счёт и оплата">
        <IconFileInvoice size={32} color="var(--accent)" aria-hidden />
        <h2>Счёт ещё не готов</h2>
        <p>Когда подберём товары и уточним цены, здесь появятся сумма и кнопка скачивания счёта.</p>
      </section>
    );
  }
  return (
    <section className="invoice panel" aria-label="Счёт и оплата">
      <div className="invoice-top">
        <span>Итого за {order.processedCount} позиций</span>
        <span className="payment">
          <IconClock size={15} aria-hidden />
          {order.paymentStatus === 'unpaid' ? 'Не оплачено' : 'Оплачено'}
        </span>
      </div>
      <strong className="amount">{money(order.totalKopecks)}</strong>
      <p>
        {stage === 'matching'
          ? 'Сумма может измениться после подбора последней позиции.'
          : 'Счёт выставлен за подобранные товары. Последняя позиция в него не входит.'}
      </p>
      <Button
        component="a"
        href={invoiceUrl}
        download={order.invoice.filename}
        color="teal.8"
        size="md"
        fullWidth
        leftSection={<IconDownload size={19} aria-hidden />}
      >
        Скачать счёт PDF
      </Button>
      <small>Учебный счёт · Не для оплаты</small>
    </section>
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
        {item.shippingEta?.replace('-', '–').replace(' после оплаты', ' после\u00a0оплаты') ??
          'Уточняем'}
      </td>
    </tr>
  );
}

function Positions({ order, received }: { order: Order; received: boolean }) {
  const [filter, setFilter] = useState('all');
  const pending = order.items.filter((item) => item.status === 'pending');
  const visible = filter === 'all' ? order.items : pending;
  return (
    <section className="positions panel" aria-labelledby="positions">
      <div className="table-heading">
        <h2 id="positions">
          <IconPackages size={23} aria-hidden />
          Товары в заявке
        </h2>
        {!received && (
          <SegmentedControl
            value={filter}
            onChange={setFilter}
            aria-label="Фильтр товаров"
            data={[
              { value: 'all', label: `Все · ${order.totalCount}` },
              { value: 'pending', label: `Ожидают подбора · ${pending.length}` },
            ]}
          />
        )}
      </div>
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

export function OrderPage({ order, onLogout }: { order: Order; onLogout?: () => void }) {
  const [stage, setStage] = useState<Stage>(order.stage);
  const details = stageDetails(order, stage);
  return (
    <>
      <Header payer={order.payer} onLogout={onLogout} />
      <main className="container">
        <div className="title">
          <h1>Заявка № {order.number}</h1>
          <span className={`status status-${stage}`}>
            <span />
            {details.status}
          </span>
          <NativeSelect
            className="scenario"
            label="Демосценарий"
            value={stage}
            data={steps.map(({ id, label }) => ({ value: id, label }))}
            onChange={(event) => {
              const next = steps.find((step) => step.id === event.currentTarget.value);
              if (next) setStage(next.id);
            }}
          />
        </div>
        <div className="overview">
          <Progress
            order={order}
            stage={stage}
            details={details}
            onConfirm={() => setStage('confirmed')}
          />
          <Invoice
            order={order}
            stage={stage}
            invoiceUrl={
              onLogout ? getDownloadAccountInvoiceUrl().url : getDownloadInvoiceUrl(order.number).url
            }
          />
        </div>
        <Positions key={stage} order={order} received={stage === 'received'} />
      </main>
    </>
  );
}
