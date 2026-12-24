import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { PoolClient } from 'pg';
import { Database } from '../database/database';

// These credentials are published on the login page for the single training account.
export const demoCredentials = { login: 'buyer@example.com', password: 'PlazmaDemo!24' };
const deriveKey = promisify(scrypt);

export async function seedDemoUser(client: PoolClient, orderNumber: string) {
  const salt = randomBytes(16);
  const hash = await deriveKey(demoCredentials.password, salt, 64);
  await client.query(
    `INSERT INTO demo_user (id, login, password_hash, salt, order_number)
     VALUES ('demo', $1, $2, $3, $4)
     ON CONFLICT (id) DO UPDATE SET login = EXCLUDED.login, password_hash = EXCLUDED.password_hash,
       salt = EXCLUDED.salt, order_number = EXCLUDED.order_number`,
    [demoCredentials.login, hash, salt, orderNumber],
  );
}

export async function authenticate(db: Database, login: string, password: string) {
  const { rows } = await db.query<{ id: string; password_hash: Buffer; salt: Buffer }>(
    'SELECT id, password_hash, salt FROM demo_user WHERE login = $1',
    [login],
  );
  const user = rows[0];
  if (!user) return null;
  const hash = (await deriveKey(password, user.salt, user.password_hash.length)) as Buffer;
  return timingSafeEqual(hash, user.password_hash) ? user.id : null;
}
