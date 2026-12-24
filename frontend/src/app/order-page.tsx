'use client';
import { useState } from 'react';
import { Button, Modal, NativeSelect, UnstyledButton } from '@mantine/core';
import { useDisclosure, useMounted } from '@mantine/hooks';
import {
  IconCheck,
  IconChevronDown,
  IconClipboardCheck,
  IconClock,
  IconDownload,
  IconFileInvoice,
  IconSearch,
} from '@tabler/icons-react';
import {
  getDownloadAccountInvoiceUrl,
  getDownloadInvoiceUrl,
  type OrderDto as Order,
} from '../generated';
import { Header, CopyValue } from './order-header';
import { money, positions } from './order-format';
import { Positions } from './positions';

const steps = [
  { id: 'received', label: 'Заявка получена', icon: IconClipboardCheck },
  { id: 'matching', label: 'Подбираем товары', icon: IconSearch },
  { id: 'ready', label: 'Согласование', icon: IconFileInvoice },
  { id: 'confirmed', label: 'Согласовано', icon: IconCheck },
] as const;

type Stage = Order['stage'];

type Decision = 'deferred' | 'confirmed';
function stageDetails(order: Order, stage: Stage, deferred: boolean) {
  const { totalCount, processedCount } = order;
  const pending = order.items.filter((item) => item.status === 'pending');
  const missing = pending.length === 1 ? pending[0].clientName : positions(pending.length);
  const pendingInfo =
    pending.length === 1
      ? `Ещё подбираем товар «${missing}».`
      : pending.length
        ? `В подборе ещё ${missing}.`
        : '';
  switch (stage) {
    case 'received':
      return {
        status: 'Получена',
        title: 'Получили заявку на ' + positions(totalCount),
        description: 'Проверим наличие товаров у поставщиков, уточним цены и сроки отгрузки.',
      };
    case 'matching':
      return {
        status: deferred ? 'Ждём все товары' : 'В обработке',
        title: deferred
          ? 'Вы решили дождаться всех товаров'
          : `Подобрали ${processedCount} из ${totalCount} позиций`,
        description: deferred
          ? `${pendingInfo} Вы пока ничего не подтвердили. Можно вернуться к частичному предложению.`
          : pending.length
            ? `${pendingInfo} Уточняем цену и срок отгрузки. Затем предложим согласовать товары.`
            : 'Проверяем цены и сроки перед согласованием.',
      };
    case 'ready':
      return {
        status: 'На согласовании',
        title: pending.length
          ? `Можно согласовать ${processedCount} из ${totalCount} позиций`
          : 'Проверьте предложение',
        description: `Сверьте товары, цены и сроки отгрузки. ${pendingInfo}`,
      };
    case 'confirmed':
      return {
        status: pending.length ? 'Частично согласована' : 'Согласована',
        title: `Согласовано ${processedCount} из ${totalCount} позиций`,
        description: `${pendingInfo} Следующий шаг — оплата по счёту за согласованные товары.`,
      };
  }
}

function ActionSlot({ order, children }: { order: Order; children: React.ReactNode }) {
  return (
    <div className="action-slot">
      <div className="action-total">
        {positions(order.processedCount)}
        <strong>{money(order.totalKopecks)}</strong>
      </div>
      {children}
    </div>
  );
}

function ConfirmOffer({
  order,
  onDecision,
}: {
  order: Order;
  onDecision: (decision: Decision) => void;
}) {
  const [opened, { open, close }] = useDisclosure(false);
  const pending = order.items.filter((item) => item.status === 'pending');
  return (
    <>
      <div className="offer-actions">
        <ActionSlot order={order}>
          <Button onClick={open} color="teal.8" leftSection={<IconCheck size={18} aria-hidden />}>
            Подтвердить {positions(order.processedCount)}
          </Button>
        </ActionSlot>
        {pending.length > 0 && (
          <Button variant="default" onClick={() => onDecision('deferred')}>
            Дождаться всех товаров
          </Button>
        )}
      </div>
      <Modal
        opened={opened}
        onClose={close}
        title="Подтвердить предложение?"
        centered
        closeButtonProps={{ 'aria-label': 'Закрыть' }}
      >
        <p>
          Вы подтверждаете {positions(order.processedCount)} на сумму{' '}
          <strong>{money(order.totalKopecks)}</strong>.
        </p>
        {pending.length > 0 && (
          <p>
            В счёт не включены следующие товары —{' '}
            {pending.map((item) => item.clientName).join(', ')}.
          </p>
        )}
        <p className="muted">Это учебный сценарий. Выбор действует до обновления страницы.</p>
        <div className="confirm-actions">
          <Button variant="default" onClick={close}>
            Отмена
          </Button>
          <Button color="teal.8" onClick={() => onDecision('confirmed')}>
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
  deferred,
  onDecision,
  onResume,
}: {
  order: Order;
  stage: Stage;
  details: ReturnType<typeof stageDetails>;
  deferred: boolean;
  onDecision: (decision: Decision) => void;
  onResume: () => void;
}) {
  const [expanded, { toggle }] = useDisclosure(false);
  const current = steps.findIndex((step) => step.id === stage);
  return (
    <section className="progress panel" aria-label="Обработка заявки">
      <UnstyledButton
        className="toggle-steps"
        aria-controls="steps"
        aria-expanded={expanded}
        onClick={toggle}
      >
        Этап {current + 1} из {steps.length} · {steps[current].label}
        <IconChevronDown size={18} aria-hidden />
      </UnstyledButton>
      <ol id="steps" className="steps" data-expanded={expanded}>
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

        {deferred ? (
          <Button variant="default" onClick={onResume}>
            Вернуться к предложению
          </Button>
        ) : stage === 'ready' ? (
          <ConfirmOffer order={order} onDecision={onDecision} />
        ) : (
          <div className="notice">
            <IconCheck size={17} aria-hidden />
            {stage === 'confirmed'
              ? 'В демо оплата не требуется'
              : 'Сейчас от вас ничего не требуется'}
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

  const download = (
    <Button
      component="a"
      href={invoiceUrl}
      download={order.invoice.filename}
      color="teal.8"
      size="md"
      fullWidth
      leftSection={<IconDownload size={18} aria-hidden />}
    >
      Скачать счёт PDF
    </Button>
  );
  const partial = order.processedCount < order.totalCount;
  return (
    <section className="invoice panel" aria-label="Счёт и оплата">
      <div className="invoice-top">
        <span>Счёт № {order.invoice.number}</span>
        <span className="payment">
          <IconClock size={15} aria-hidden />
          {order.paymentStatus === 'unpaid' ? 'Не оплачено' : 'Оплачено'}
        </span>
      </div>
      <div className="invoice-total">
        <strong className="amount">{money(order.totalKopecks)}</strong>за{' '}
        {positions(order.processedCount)}
      </div>
      <p>
        {!partial
          ? 'Все товары включены в счёт.'
          : stage === 'matching'
            ? 'В счёте только подобранные товары. Итог заявки может измениться.'
            : 'Товары в подборе в этот счёт не входят.'}
      </p>
      {stage === 'ready' ? download : <ActionSlot order={order}>{download}</ActionSlot>}
      <small>Учебный счёт · Не для оплаты</small>
    </section>
  );
}

export function OrderPage({ order, onLogout }: { order: Order; onLogout?: () => void }) {
  const mounted = useMounted();
  const [stage, setStage] = useState<Stage>(order.stage);
  const [deferred, setDeferred] = useState(false);
  const details = stageDetails(order, stage, deferred);
  function changeStage(next: Stage, wait = false) {
    setDeferred(wait);
    setStage(next);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  return (
    <>
      <Header payer={order.payer} onLogout={onLogout} />
      <main className={stage === 'received' ? 'container' : 'container has-actions'}>
        <div className="title">
          <div className="order-number">
            <h1>Заявка № {order.number}</h1>
            <CopyValue value={order.number} label="Скопировать номер заявки" />
          </div>
          <span className={`status status-${stage}`}>
            <span />
            {details.status}
          </span>
          <NativeSelect
            className="scenario"
            disabled={!mounted}
            label="Демосценарий"
            value={stage}
            data={steps.map(({ id, label }) => ({ value: id, label }))}
            onChange={(event) => {
              const next = steps.find((step) => step.id === event.currentTarget.value);
              if (next) changeStage(next.id);
            }}
          />
        </div>
        <div className="overview">
          <Progress
            order={order}
            stage={stage}
            details={details}
            deferred={deferred}
            onResume={() => changeStage('ready')}
            onDecision={(decision) =>
              decision === 'confirmed' ? changeStage('confirmed') : changeStage('matching', true)
            }
          />
          <Invoice
            order={order}
            stage={stage}
            invoiceUrl={
              onLogout
                ? getDownloadAccountInvoiceUrl().url
                : getDownloadInvoiceUrl(order.number).url
            }
          />
        </div>
        <Positions key={stage} order={order} received={stage === 'received'} />
      </main>
    </>
  );
}
