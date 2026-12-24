import { connection } from 'next/server';
import { getOrder } from '../generated';
import { OrderPage } from './order-page';

export default async function Page() {
  await connection();
  const result = await getOrder('853933', {
    baseURL: process.env.API_ORIGIN ?? 'http://127.0.0.1:3001',
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);

  if (result?.status !== 200) {
    return (
      <main className="container">
        <h1>Заявка временно недоступна</h1>
        <p>Обновите страницу через несколько минут.</p>
      </main>
    );
  }
  return <OrderPage order={result.data} />;
}
