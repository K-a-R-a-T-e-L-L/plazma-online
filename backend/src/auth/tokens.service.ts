import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { Database } from '../database/database';

type TokenKind = 'access' | 'refresh';
type Claims = { sub: string; jti: string; exp: number };
const issuer = 'plazma-online';
const lifetime = { access: 4 * 60, refresh: 7 * 24 * 60 * 60 };
export type TokenPair = {
  accessToken: string;
  refreshToken: string;
  accessSeconds: number;
  refreshSeconds: number;
  accessExpiresAt: number;
};

@Injectable()
export class TokensService {
  private readonly secrets = {
    access: process.env.JWT_ACCESS_SECRET ?? '',
    refresh: process.env.JWT_REFRESH_SECRET ?? '',
  };

  constructor(
    private readonly jwt: JwtService,
    private readonly db: Database,
  ) {
    if (
      this.secrets.access.length < 32 ||
      this.secrets.refresh.length < 32 ||
      this.secrets.access === this.secrets.refresh
    ) {
      throw new Error('Set distinct JWT_ACCESS_SECRET and JWT_REFRESH_SECRET of at least 32 characters');
    }
  }

  private sign(kind: TokenKind, subject: string, id: string, exp: number) {
    return this.jwt.signAsync(
      { exp },
      {
        secret: this.secrets[kind],
        algorithm: 'HS256',
        issuer,
        audience: kind,
        subject,
        jwtid: id,
      },
    );
  }

  private async verify(kind: TokenKind, token: string): Promise<Claims> {
    try {
      const claims = await this.jwt.verifyAsync<Claims>(token, {
        secret: this.secrets[kind],
        algorithms: ['HS256'],
        issuer,
        audience: kind,
      });
      if (
        typeof claims.sub === 'string' &&
        claims.sub &&
        typeof claims.jti === 'string' &&
        Number.isInteger(claims.exp)
      )
        return claims;
    } catch {
      throw new UnauthorizedException();
    }
    throw new UnauthorizedException();
  }

  async verifyAccess(token: string) {
    const claims = await this.verify('access', token);
    const session = await this.db.query(
      'SELECT 1 FROM refresh_sessions WHERE id = $1 AND subject = $2 AND expires_at > now()',
      [claims.jti, claims.sub],
    );
    if (!session.rowCount) throw new UnauthorizedException();
    return claims;
  }

  private async createPair(
    client: PoolClient,
    subject: string,
    sessionExpiry: number,
  ): Promise<TokenPair> {
    const now = Math.floor(Date.now() / 1000);
    if (sessionExpiry <= now) throw new UnauthorizedException();
    const id = randomUUID();
    const accessExpiry = Math.min(now + lifetime.access, sessionExpiry);
    const accessToken = await this.sign('access', subject, id, accessExpiry);
    const refreshToken = await this.sign('refresh', subject, id, sessionExpiry);
    await client.query(
      'INSERT INTO refresh_sessions (id, subject, expires_at) VALUES ($1, $2, to_timestamp($3))',
      [id, subject, sessionExpiry],
    );
    return {
      accessToken,
      refreshToken,
      accessExpiresAt: accessExpiry * 1000,
      accessSeconds: accessExpiry - now,
      refreshSeconds: sessionExpiry - now,
    };
  }

  async issue(subject: string) {
    const expires = Math.floor(Date.now() / 1000) + lifetime.refresh;
    return this.db.transaction(async (client) => {
      await client.query('DELETE FROM refresh_sessions WHERE expires_at <= now()');
      return this.createPair(client, subject, expires);
    });
  }

  async refresh(token: string) {
    const { sub, jti, exp } = await this.verify('refresh', token);
    return this.db.transaction(async (client) => {
      const result = await client.query(
        'DELETE FROM refresh_sessions WHERE id = $1 AND subject = $2 AND expires_at > now()',
        [jti, sub],
      );
      if (!result.rowCount) throw new UnauthorizedException();
      return this.createPair(client, sub, exp);
    });
  }

  async revoke(token: string) {
    const claims = await this.verify('refresh', token).catch(() => null);
    if (claims) {
      await this.db.query('DELETE FROM refresh_sessions WHERE id = $1 AND subject = $2', [
        claims.jti,
        claims.sub,
      ]);
    }
  }
}
