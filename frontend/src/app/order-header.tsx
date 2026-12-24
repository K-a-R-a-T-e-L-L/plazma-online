import { ActionIcon, Button, CopyButton, Modal, UnstyledButton } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
  IconBuilding,
  IconCheck,
  IconCopy,
  IconChevronDown,
  IconLayersIntersect,
  IconLogin,
  IconLogout,
} from '@tabler/icons-react';
import type { OrderDto as Order } from '../generated';
import { ThemeToggle } from './theme-toggle';

export function CopyValue({ label, value }: { label: string; value: string }) {
  return (
    <CopyButton value={value}>
      {({ copied, copy }) => (
        <ActionIcon
          variant="subtle"
          color="teal"
          size={32}
          title={copied ? 'Скопировано' : label}
          aria-label={copied ? 'Скопировано' : label}
          onClick={copy}
        >
          {copied ? <IconCheck size={17} /> : <IconCopy size={17} />}
        </ActionIcon>
      )}
    </CopyButton>
  );
}

export function Header({ payer, onLogout }: { payer: Order['payer']; onLogout?: () => void }) {
  const [opened, { open, close }] = useDisclosure(false);
  const fields = [
    ['Организация', payer.name],
    ['ИНН', payer.inn],
    ['КПП', payer.kpp],
    ['Адрес', payer.address],
    ['Эл. почта', payer.email],
  ];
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
            <span>
              {payer.name}
              <small>Реквизиты</small>
            </span>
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
            {fields.map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>
                  {value}
                  {(name === 'ИНН' || name === 'КПП') && (
                    <CopyValue value={value} label={'Скопировать ' + name} />
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <CopyButton value={fields.map(([name, value]) => name + ' ' + value).join('\n')}>
            {({ copied, copy }) => (
              <Button fullWidth onClick={copy} variant="light" mb="md">
                {copied ? 'Скопировано' : 'Скопировать все реквизиты'}
              </Button>
            )}
          </CopyButton>
          <p className="muted">{payer.note}</p>
        </Modal>
      </div>
    </header>
  );
}
