import type { ServerResponse } from 'node:http';
import type { TokenPair } from './tokens.service';

export const accessCookie = 'plazma_access';
export const refreshCookie = 'plazma_refresh';

export function readCookie(header: string | undefined, name: string) {
  const prefix = name + '=';
  return header
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix))
    ?.slice(prefix.length);
}

export function setSessionCookies(response: ServerResponse, pair?: TokenPair) {
  const secure = process.env.COOKIE_SECURE === 'true' ? '; Secure' : '';
  const options = `HttpOnly; SameSite=Lax${secure}`;
  response.setHeader('Set-Cookie', [
    `${accessCookie}=${pair?.accessToken ?? ''}; Path=/api; Max-Age=${pair?.accessSeconds ?? 0}; ${options}`,
    `${refreshCookie}=${pair?.refreshToken ?? ''}; Path=/api/auth; Max-Age=${pair?.refreshSeconds ?? 0}; ${options}`,
  ]);
}
