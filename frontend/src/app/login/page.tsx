import { connection } from 'next/server';
import { getDemoCredentials } from '../../generated';
import { LoginForm } from './login-form';

export const metadata = { title: 'Вход в кабинет | Plazma Online' };

export default async function LoginPage() {
  await connection();
  const result = await getDemoCredentials({
    baseURL: process.env.API_ORIGIN ?? 'http://127.0.0.1:3001',
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  return <LoginForm demo={result?.status === 200 ? result.data : null} />;
}
