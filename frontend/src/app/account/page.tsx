'use client';

import { useEffect, useState } from 'react';
import { getAccountOrder, logout, refreshSession, type OrderDto } from '../../generated';
import { OrderPage } from '../order-page';

const renewBefore = 30_000;

function withSessionLock<T>(task: () => Promise<T>) {
  // A refresh token is single-use, even when the cabinet is open in several tabs.
  return navigator.locks ? navigator.locks.request('plazma-session', task) : task();
}

async function loadAccount() {
  const account = await getAccountOrder({ signal: AbortSignal.timeout(10000) });
  if (account.status === 200 && account.data.accessExpiresAt > Date.now() + renewBefore) {
    return account.data;
  }
  if (account.status !== 200 && account.status !== 401) throw new Error('Account unavailable');

  const result = await refreshSession({ signal: AbortSignal.timeout(10000) });
  if (result.status === 401) return null;
  if (result.status !== 200) throw new Error('Session unavailable');
  if (account.status === 200) {
    return { order: account.data.order, accessExpiresAt: result.data.accessExpiresAt };
  }
  const restored = await getAccountOrder({ signal: AbortSignal.timeout(10000) });
  if (restored.status === 401) return null;
  if (restored.status !== 200) throw new Error('Account unavailable');
  return restored.data;
}

export default function AccountPage() {
  const [order, setOrder] = useState<OrderDto>();
  const [unavailable, setUnavailable] = useState(false);
  const [logoutFailed, setLogoutFailed] = useState(false);

  useEffect(() => {
    let disposed = false;
    let pending = false;
    let timer: number;
    let expiresAt = 0;

    async function sync() {
      if (disposed || pending) return;
      pending = true;
      window.clearTimeout(timer);
      try {
        const session = await withSessionLock(loadAccount);
        if (disposed) return;
        if (!session) {
          window.location.replace('/login');
          return;
        }
        setOrder(session.order);
        setUnavailable(false);
        expiresAt = session.accessExpiresAt;
        timer = window.setTimeout(sync, Math.max(1000, expiresAt - Date.now() - renewBefore));
      } catch {
        if (disposed) return;
        setUnavailable(true);
        timer = window.setTimeout(sync, 10000);
      } finally {
        pending = false;
      }
    }

    function resume() {
      if (!document.hidden && Date.now() >= expiresAt - renewBefore) void sync();
    }
    void sync();
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('focus', resume);
    return () => {
      disposed = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('focus', resume);
    };
  }, []);

  async function signOut() {
    const result = await withSessionLock(() => logout({ signal: AbortSignal.timeout(10000) })).catch(
      () => null,
    );
    if (result?.status === 204) window.location.replace('/login');
    else setLogoutFailed(true);
  }

  if (!order) {
    return (
      <main className="container" role="status">
        {unavailable ? 'Сервис временно недоступен. Повторяем подключение…' : 'Загружаем заявку…'}
      </main>
    );
  }
  return (
    <>
      {logoutFailed && (
        <p role="alert" className="container">
          Не удалось выйти. Попробуйте ещё раз.
        </p>
      )}
      <OrderPage order={order} onLogout={signOut} />
    </>
  );
}
