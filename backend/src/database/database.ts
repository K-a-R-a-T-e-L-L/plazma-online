import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';

@Injectable()
export class Database extends Pool implements OnModuleDestroy {
  constructor() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL is required');
    super({ connectionString, connectionTimeoutMillis: 5000 });
  }

  async transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.connect();
    try {
      await client.query('BEGIN');
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async onModuleDestroy() {
    await this.end();
  }
}

export async function runDatabaseTask(work: (client: PoolClient) => Promise<void>) {
  const db = new Database();
  try {
    await db.transaction(async (client) => {
      await client.query("SELECT pg_advisory_xact_lock(hashtext('plazma-online:setup'))");
      await work(client);
    });
  } finally {
    await db.end();
  }
}
