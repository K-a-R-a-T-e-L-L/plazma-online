import 'reflect-metadata';
import { Controller, Get, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ApiOkResponse, DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { JwtModule } from '@nestjs/jwt';
import { AccessGuard } from './auth/access.guard';
import { accessCookie, refreshCookie } from './auth/cookies';
import { AuthController } from './auth/auth.controller';
import { TokensService } from './auth/tokens.service';
import { Database } from './database/database';
import { OrdersController } from './orders/orders.controller';

@Controller('health')
class HealthController {
  @Get()
  @ApiOkResponse({ schema: { type: 'object', properties: { status: { type: 'string' } } } })
  check() {
    return { status: 'ok' };
  }
}

@Module({
  imports: [JwtModule.register({})],
  controllers: [HealthController, OrdersController, AuthController],
  providers: [Database, TokensService, AccessGuard],
})
class AppModule {}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  app.setGlobalPrefix('api');
  const config = new DocumentBuilder()
    .setTitle('Plazma Online')
    .setVersion('1.0')
    .addBearerAuth()
    .addCookieAuth(accessCookie, { type: 'apiKey', in: 'cookie' }, 'access')
    .addCookieAuth(refreshCookie, { type: 'apiKey', in: 'cookie' }, 'refresh')
    .build();
  SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, config));
  await app.listen(Number(process.env.PORT ?? 3001), process.env.HOST ?? '127.0.0.1');
}

void bootstrap();
