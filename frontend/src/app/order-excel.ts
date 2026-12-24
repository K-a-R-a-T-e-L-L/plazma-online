import ExcelJS from 'exceljs';
import type { OrderDto } from '../generated';
import { eta } from './order-format';

const moneyFormat = '#,##0.00" ₽"';
function band(row: ExcelJS.Row, background: string, foreground: string, bold = false) {
  row.eachCell({ includeEmpty: true }, (cell, col) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + background } };
    cell.font = { name: 'Calibri', size: 11, bold, color: { argb: 'FF' + foreground } };
    cell.alignment = {
      vertical: 'middle',
      wrapText: true,
      indent: 1,
      horizontal: [1, 5, 7, 8].includes(col) ? 'right' : 'left',
    };
  });
}

export async function exportOrder(order: OrderDto) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Предложение', {
    views: [{ state: 'frozen', ySplit: 3, showGridLines: false }],
    pageSetup: {
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      printTitlesRow: '1:3',
    },
  });
  sheet.columns = [8, 37, 44, 18, 12, 10, 17, 19, 32, 25].map((width) => ({ width }));
  function caption(text: string, background: string, foreground: string) {
    const row = sheet.addRow([text]);
    sheet.mergeCells(row.number, 1, row.number, 10);
    row.height = 26;
    band(row, background, foreground, true);
    row.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
  }
  caption(
    'Заявка № ' +
      order.number +
      '    /    ' +
      order.payer.name +
      '    /    Счёт № ' +
      order.invoice.number,
    '173942',
    'FFFFFF',
  );
  caption(
    'Учебные данные. В итог входят только позиции с ценой. Сроки отгрузки указаны с момента оплаты.',
    'E1F4F0',
    '135E59',
  );
  const header = sheet.addRow([
    '№',
    'В заявке',
    'Предложение поставщика',
    'Артикул',
    'Кол-во',
    'Ед.',
    'Цена',
    'Сумма',
    'Отгрузка',
    'Подбор',
  ]);
  header.height = 30;
  band(header, '087C71', 'FFFFFF', true);
  for (const item of order.items) {
    const pending = item.status === 'pending';
    const row = sheet.addRow([
      item.id,
      item.clientName,
      item.supplierName,
      item.supplierSku,
      item.quantity,
      item.unit,
      item.unitPriceKopecks === null ? null : item.unitPriceKopecks / 100,
      null,
      item.shippingEta ? eta(item.shippingEta) : 'Уточняется',
      pending ? 'Ожидает подбора' : 'Подобрано',
    ]);
    row.height = 56;
    if (item.lineTotalKopecks !== null) {
      row.getCell(8).value = {
        formula: `ROUND(E${row.number}*G${row.number},2)`,
        result: item.lineTotalKopecks / 100,
      };
    }
    row.getCell(7).numFmt = moneyFormat;
    row.getCell(8).numFmt = moneyFormat;
    band(
      row,
      pending ? 'FFF3D9' : row.number % 2 ? 'F1F6F7' : 'FFFFFF',
      pending ? '815000' : '172F39',
    );
  }
  const last = sheet.rowCount;
  sheet.autoFilter = 'A3:J' + last;
  const total = sheet.addRow([
    null,
    'Итого по всей заявке',
    null,
    null,
    null,
    null,
    null,
    { formula: 'SUM(H4:H' + last + ')', result: order.totalKopecks / 100 },
    null,
    '',
  ]);
  total.height = 30;
  total.getCell(8).numFmt = moneyFormat;
  band(total, 'D6F1EA', '084E48', true);
  const data = await workbook.xlsx.writeBuffer();
  const blob = new Blob([data], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'order-' + order.number + '.xlsx';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
