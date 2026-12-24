import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { accessCookie, readCookie } from './cookies';
import { TokensService } from './tokens.service';

@Injectable()
export class AccessGuard implements CanActivate {
  constructor(private readonly tokens: TokensService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<{
      headers: { authorization?: string; cookie?: string };
      user?: { sub: string; exp: number };
    }>();
    const token =
      request.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1] ??
      readCookie(request.headers.cookie, accessCookie);
    if (!token) throw new UnauthorizedException();
    request.user = await this.tokens.verifyAccess(token);
    return true;
  }
}
