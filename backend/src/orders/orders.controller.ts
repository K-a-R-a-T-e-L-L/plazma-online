import {
  Controller,
  Get,
  NotFoundException,
  Param,
  StreamableFile,
  Req,
  UseGuards,
  Header,
} from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiCookieAuth,
  ApiProperty,
} from '@nestjs/swagger';
import { Database } from '../database/database';
import { OrderDto } from './order.dto';
import { AccessGuard } from '../auth/access.guard';

type AccountRequest = { user: { sub: string; exp: number } };

class AccountDto {
  @ApiProperty({ type: OrderDto }) order!: OrderDto;
  @ApiProperty() accessExpiresAt!: number;
}

@ApiTags('Orders')
@Controller('orders')
export class OrdersController {
  constructor(private readonly db: Database) {}

  private async accountOrderNumber(subject: string) {
    const { rows } = await this.db.query<{ order_number: string }>(
      'SELECT order_number FROM demo_user WHERE id = $1',
      [subject],
    );
    if (!rows[0]) throw new NotFoundException('Заявка не найдена');
    return rows[0].order_number;
  }

  @Get('mine')
  @UseGuards(AccessGuard)
  @Header('Cache-Control', 'private, no-store')
  @ApiCookieAuth('access')
  @ApiOperation({ operationId: 'getAccountOrder' })
  @ApiOkResponse({ type: AccountDto })
  @ApiUnauthorizedResponse()
  async getAccountOrder(@Req() request: AccountRequest): Promise<AccountDto> {
    const number = await this.accountOrderNumber(request.user.sub);
    return { order: await this.getOrder(number), accessExpiresAt: request.user.exp * 1000 };
  }

  @Get('mine/invoice')
  @UseGuards(AccessGuard)
  @Header('Cache-Control', 'private, no-store')
  @ApiCookieAuth('access')
  @ApiOperation({ operationId: 'downloadAccountInvoice' })
  @ApiProduces('application/pdf')
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  @ApiUnauthorizedResponse()
  async downloadAccountInvoice(@Req() request: AccountRequest) {
    return this.downloadInvoice(await this.accountOrderNumber(request.user.sub));
  }

  @Get(':number')
  @ApiOperation({ operationId: 'getOrder' })
  @ApiOkResponse({ type: OrderDto })
  @ApiNotFoundResponse({ description: 'Заявка не найдена' })
  async getOrder(@Param('number') number: string): Promise<OrderDto> {
    const { rows } = await this.db.query<OrderDto>(
      `SELECT o.number, o.stage, o.payment_status AS "paymentStatus", o.currency,
        json_build_object('name', p.name, 'inn', p.inn, 'kpp', p.kpp, 'address', p.address,
          'email', p.email, 'note', 'Вымышленные учебные реквизиты. Не для реальных платежей.') AS payer,
        json_build_object('number', inv.number, 'filename', inv.filename) AS invoice,
        positions.*
       FROM orders o
       JOIN payers p ON p.id = o.payer_id
       JOIN invoices inv ON inv.order_number = o.number
       CROSS JOIN LATERAL (
         SELECT count(*)::int AS "totalCount", count(unit_price_kopecks)::int AS "processedCount",
           coalesce(sum(line_total_kopecks), 0)::int AS "totalKopecks",
           json_agg(json_build_object(
             'id', id, 'clientName', client_name, 'supplierName', supplier_name,
             'supplierSku', supplier_sku, 'quantity', quantity, 'unit', unit,
             'unitPriceKopecks', unit_price_kopecks, 'lineTotalKopecks', line_total_kopecks,
             'shippingEta', shipping_eta, 'status', status
           ) ORDER BY id) AS items
         FROM order_items WHERE order_number = o.number
       ) positions
       WHERE o.number = $1 AND o.is_demo`,
      [number],
    );
    if (!rows[0]) throw new NotFoundException('Заявка не найдена');
    return rows[0];
  }

  @Get(':number/invoice')
  @ApiOperation({ operationId: 'downloadInvoice' })
  @ApiProduces('application/pdf')
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  @ApiNotFoundResponse({ description: 'Счёт не найден' })
  async downloadInvoice(@Param('number') number: string) {
    const { rows } = await this.db.query<{ filename: string; pdf: Buffer }>(
      `SELECT i.filename, i.pdf FROM invoices i JOIN orders o ON o.number = i.order_number
       WHERE o.number = $1 AND o.is_demo`,
      [number],
    );
    const invoice = rows[0];
    if (!invoice) throw new NotFoundException('Счёт не найден');
    return new StreamableFile(invoice.pdf, {
      type: 'application/pdf',
      disposition: `attachment; filename="${invoice.filename}"`,
      length: invoice.pdf.length,
    });
  }
}
