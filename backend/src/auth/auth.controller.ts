import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  Post,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { ServerResponse } from 'node:http';
import { Database } from '../database/database';
import { readCookie, refreshCookie, setSessionCookies } from './cookies';
import { authenticate, demoCredentials } from './demo-user';
import { TokensService } from './tokens.service';

class CredentialsDto {
  @ApiProperty() login!: string;
  @ApiProperty() password!: string;
}

class SessionDto {
  @ApiProperty() accessExpiresAt!: number;
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly tokens: TokensService,
    private readonly db: Database,
  ) {}

  @Get('demo')
  @ApiOperation({ operationId: 'getDemoCredentials' })
  @ApiOkResponse({ type: CredentialsDto })
  demo() {
    return demoCredentials;
  }

  @Header('Cache-Control', 'no-store')
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ operationId: 'login' })
  @ApiOkResponse({ type: SessionDto })
  @ApiUnauthorizedResponse()
  async login(@Body() body: CredentialsDto, @Res({ passthrough: true }) response: ServerResponse) {
    if (
      typeof body?.login !== 'string' ||
      typeof body.password !== 'string' ||
      body.login.length > 254 ||
      body.password.length > 128
    )
      throw new UnauthorizedException();
    const subject = await authenticate(this.db, body.login.trim(), body.password);
    if (!subject) throw new UnauthorizedException();
    const pair = await this.tokens.issue(subject);
    setSessionCookies(response, pair);
    return { accessExpiresAt: pair.accessExpiresAt };
  }

  @Header('Cache-Control', 'no-store')
  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ operationId: 'refreshSession' })
  @ApiCookieAuth('refresh')
  @ApiOkResponse({ type: SessionDto })
  @ApiUnauthorizedResponse()
  async refresh(
    @Headers('cookie') cookies: string | undefined,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    const token = readCookie(cookies, refreshCookie);
    if (!token) throw new UnauthorizedException();
    const pair = await this.tokens.refresh(token);
    setSessionCookies(response, pair);
    return { accessExpiresAt: pair.accessExpiresAt };
  }

  @Header('Cache-Control', 'no-store')
  @Post('logout')
  @HttpCode(204)
  @ApiOperation({ operationId: 'logout' })
  @ApiCookieAuth('refresh')
  async logout(
    @Headers('cookie') cookies: string | undefined,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    const token = readCookie(cookies, refreshCookie);
    if (token) await this.tokens.revoke(token);
    setSessionCookies(response);
  }
}
