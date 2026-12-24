import { ApiProperty } from '@nestjs/swagger';

class PayerDto {
  @ApiProperty() name!: string;
  @ApiProperty() inn!: string;
  @ApiProperty() kpp!: string;
  @ApiProperty() address!: string;
  @ApiProperty() email!: string;
  @ApiProperty() note!: string;
}

class ItemDto {
  @ApiProperty() id!: number;
  @ApiProperty() clientName!: string;
  @ApiProperty({ type: String, nullable: true }) supplierName!: string | null;
  @ApiProperty({ type: String, nullable: true }) supplierSku!: string | null;
  @ApiProperty() quantity!: number;
  @ApiProperty() unit!: string;
  @ApiProperty({ type: Number, nullable: true }) unitPriceKopecks!: number | null;
  @ApiProperty({ type: Number, nullable: true }) lineTotalKopecks!: number | null;
  @ApiProperty({ type: String, nullable: true }) shippingEta!: string | null;
  @ApiProperty({ enum: ['pending', 'matched'] }) status!: 'pending' | 'matched';
}

class InvoiceDto {
  @ApiProperty() number!: string;
  @ApiProperty() filename!: string;
}

export class OrderDto {
  @ApiProperty() number!: string;
  @ApiProperty({ enum: ['received', 'matching', 'ready', 'confirmed'] })
  stage!: 'received' | 'matching' | 'ready' | 'confirmed';
  @ApiProperty({ enum: ['paid', 'unpaid'] }) paymentStatus!: 'paid' | 'unpaid';
  @ApiProperty() currency!: string;
  @ApiProperty() processedCount!: number;
  @ApiProperty() totalCount!: number;
  @ApiProperty() totalKopecks!: number;
  @ApiProperty({ type: PayerDto }) payer!: PayerDto;
  @ApiProperty({ type: InvoiceDto }) invoice!: InvoiceDto;
  @ApiProperty({ type: [ItemDto] }) items!: ItemDto[];
}
