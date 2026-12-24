import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { runDatabaseTask } from './database';
import { seedDemoUser } from '../auth/demo-user';

const directory = join(__dirname, '../../data');

void runDatabaseTask(async (client) => {
  const order = JSON.parse(await readFile(join(directory, 'order.json'), 'utf8'));
  const { payer, invoice, number } = order;
  const pdf = await readFile(join(directory, invoice.filename));
  if (!payer.isFictional || !invoice.isTraining || !pdf.subarray(0, 5).equals(Buffer.from('%PDF-'))) {
    throw new Error('Expected demo data and a PDF invoice');
  }

  const payerResult = await client.query<{ id: number }>(
    `INSERT INTO payers (name, inn, kpp, address, email)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (inn, kpp) DO UPDATE SET name = EXCLUDED.name, address = EXCLUDED.address,
       email = EXCLUDED.email RETURNING id`,
    [payer.name, payer.inn, payer.kpp, payer.address, payer.email],
  );
  const saved = await client.query(
    `INSERT INTO orders (number, payer_id, stage, payment_status, currency, is_demo)
     VALUES ($1, $2, 'matching', $3, $4, true)
     ON CONFLICT (number) DO UPDATE SET payer_id = EXCLUDED.payer_id, stage = EXCLUDED.stage,
       payment_status = EXCLUDED.payment_status, currency = EXCLUDED.currency
     WHERE orders.is_demo`,
    [number, payerResult.rows[0].id, order.paymentStatus, order.currency],
  );
  if (!saved.rowCount) throw new Error('Refusing to overwrite a non-demo order');
  await client.query('DELETE FROM order_items WHERE order_number = $1', [number]);
  for (const item of order.items) {
    const result = await client.query<{ total: number | null }>(
      `INSERT INTO order_items (order_number, id, client_name, supplier_name, supplier_sku,
          quantity, unit, unit_price_kopecks, shipping_eta, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING line_total_kopecks AS total`,
      [
        number,
        item.id,
        item.clientName,
        item.supplierName,
        item.supplierSku,
        item.quantity,
        item.unit,
        item.unitPriceKopecks,
        item.shippingEta,
        item.status,
      ],
    );
    if (result.rows[0].total !== item.lineTotalKopecks) throw new Error('Incorrect line total');
  }
  const {
    rows: [totals],
  } = await client.query(
    `SELECT count(*)::int AS count, count(unit_price_kopecks)::int AS processed,
       sum(line_total_kopecks)::int AS total FROM order_items WHERE order_number = $1`,
    [number],
  );
  if (
    totals.count !== order.totalCount ||
    totals.processed !== order.processedCount ||
    totals.total !== order.totalKopecks
  )
    throw new Error('Incorrect order totals');

  await client.query(
    `INSERT INTO invoices (order_number, number, filename, pdf) VALUES ($1, $2, $3, $4)
     ON CONFLICT (order_number) DO UPDATE SET number = EXCLUDED.number,
       filename = EXCLUDED.filename, pdf = EXCLUDED.pdf`,
    [number, invoice.number, invoice.filename, pdf],
  );
  await seedDemoUser(client, number);
  console.log('Loaded order and demo user', number, totals);
}).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
