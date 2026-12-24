'use client';

import { useMounted } from '@mantine/hooks';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { ActionIcon, Button, CopyButton, PasswordInput, TextInput } from '@mantine/core';
import { IconCheck, IconCopy, IconLayersIntersect, IconLogin } from '@tabler/icons-react';
import { login, type CredentialsDto } from '../../generated';
import { ThemeToggle } from '../theme-toggle';
import styles from './login.module.css';

function Credential({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.credential}>
      <span>{label}</span>
      <strong>{value}</strong>
      <CopyButton value={value} timeout={1800}>
        {({ copied, copy }) => (
          <ActionIcon
            variant="subtle"
            onClick={copy}
            type="button"
            aria-label={`Скопировать ${label.toLowerCase()}`}
            title={copied ? 'Скопировано' : `Скопировать ${label.toLowerCase()}`}
          >
            {copied ? <IconCheck size={18} /> : <IconCopy size={18} />}
          </ActionIcon>
        )}
      </CopyButton>
    </div>
  );
}

export function LoginForm({ demo }: { demo: CredentialsDto | null }) {
  const mounted = useMounted();
  const [values, setValues] = useState({ login: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    const result = await login(values, {
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(10000),
    }).catch(() => null);
    if (result?.status === 200) {
      window.location.replace('/account');
      return;
    }
    setError(
      result?.status === 401
        ? 'Проверьте логин и пароль.'
        : 'Сервис временно недоступен. Попробуйте ещё раз.',
    );
    setSubmitting(false);
  }

  return (
    <main className={styles.page}>
      <div className={styles.body}>
        <div className={styles.top}>
          <Link className="brand" href="/">
            <IconLayersIntersect size={36} stroke={2.2} aria-hidden />
            Plazma<span>Online</span>
          </Link>
          <ThemeToggle />
        </div>
        <section className={`panel ${styles.card}`}>
          <h1>Вход в кабинет</h1>
          <form onSubmit={submit}>
            <TextInput
              label="Логин"
              name="login"
              autoComplete="username"
              required
              size="md"
              maxLength={254}
              value={values.login}
              onChange={(event) => setValues({ ...values, login: event.currentTarget.value })}
            />
            <PasswordInput
              label="Пароль"
              name="password"
              autoComplete="current-password"
              required
              size="md"
              maxLength={128}
              visibilityToggleButtonProps={{ 'aria-label': 'Показать или скрыть пароль' }}
              value={values.password}
              onChange={(event) => setValues({ ...values, password: event.currentTarget.value })}
            />
            {error && (
              <p role="alert" className={styles.error}>
                {error}
              </p>
            )}
            <Button
              type="submit"
              size="md"
              color="teal.8"
              loading={submitting}
              disabled={!mounted}
              leftSection={<IconLogin size={19} aria-hidden />}
            >
              Войти
            </Button>
          </form>
          {demo && (
            <section className={styles.demo} aria-label="Учебные данные для входа">
              <h2>Учебная учётная запись</h2>
              <Credential label="Логин" value={demo.login} />
              <Credential label="Пароль" value={demo.password} />
              <Button
                variant="light"
                fullWidth
                disabled={!mounted || submitting}
                onClick={() => {
                  setValues(demo);
                  setError('');
                }}
              >
                Заполнить форму
              </Button>
            </section>
          )}
        </section>
        <Link className={styles.back} href="/">
          Посмотреть заявку без входа
        </Link>
      </div>
    </main>
  );
}
