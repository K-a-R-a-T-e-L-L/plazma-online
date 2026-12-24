import { expect, test, type Page } from '@playwright/test';
import ExcelJS from 'exceljs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import order from '../../backend/data/order.json';

const rows = (page: Page) => page.locator('tbody tr');
const stages = (page: Page) => page.getByLabel('Демосценарий');
const confirmOffer = (page: Page) => page.getByRole('button', { name: 'Подтвердить 9 позиций' });
const invoice = (page: Page) => page.getByRole('link', { name: 'Скачать счёт PDF' });

async function checkPdf(page: Page) {
  const [pdf] = await Promise.all([page.waitForEvent('download'), invoice(page).click()]);
  expect(pdf.suggestedFilename()).toBe('invoice-demo.pdf');
  const reference = await readFile(resolve(__dirname, '../../backend/data/invoice-demo.pdf'));
  expect((await readFile(await pdf.path())).equals(reference)).toBe(true);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(stages(page)).toBeEnabled();
  await expect(page.getByRole('heading', { name: 'Заявка № 853933' })).toBeVisible();
});

test('Заявка доступна без входа, товары и суммы совпадают с исходными данными', async ({
  page,
}) => {
  await expect(stages(page)).toHaveValue('matching');
  await expect(rows(page)).toHaveCount(10);
  let sum = 0;
  for (const [index, item] of order.items.entries()) {
    const row = rows(page).nth(index);
    await expect(row.locator('.client')).toContainText(item.clientName);
    await expect(row.locator('.quantity')).toContainText(item.quantity + ' ' + item.unit);
    if (item.unitPriceKopecks !== null) {
      await expect(row.locator('.supplier')).toContainText(item.supplierName!);
      const amount = item.quantity * item.unitPriceKopecks;
      sum += amount;
      await expect(row.locator('.sum')).toContainText(
        (amount / 100).toLocaleString('ru-RU', { useGrouping: true }) + ' ₽',
      );
    }
  }
  expect(sum).toBe(13178600);
  await expect(page.locator('.amount')).toHaveText('131 786 ₽');
  await expect(page.getByText('Подобрали 9 из 10 позиций')).toBeVisible();
  await checkPdf(page);
});

test('Реквизиты плательщика и копирование', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Скопировать номер заявки' }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(order.number);
  await page.getByRole('button', { name: /Реквизиты/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(order.payer.address);
  await dialog.getByText('Скопировать все реквизиты').click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain('ИНН ' + order.payer.inn);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('Фильтры по сроку и позиция без цены', async ({ page }) => {
  const fast = page.getByRole('button', { name: /2–3 рабочих/ });
  await expect(fast).toContainText('7 позиций · 65 844 ₽');
  await fast.click();
  await expect(rows(page)).toHaveCount(7);
  const slow = page.getByRole('button', { name: /5–7 рабочих/ });
  await expect(slow).toContainText('2 позиции · 65 942 ₽');
  await slow.click();
  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).first()).toContainText('DEMO-008');
  await page.getByRole('button', { name: /Ожидает подбора/ }).click();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText('Тройник DN160/110 45°');
  await expect(rows(page).locator('.price')).toContainText('Уточняем');
  await expect(rows(page).locator('.sum')).toContainText('Не включена в итог');
  await expect(page.locator('.amount')).toHaveText('131 786 ₽');
  await page.getByRole('button', { name: /Все товары/ }).click();
  await expect(rows(page)).toHaveCount(10);
});

test('При получении заявки нет предложения, цен и счёта', async ({ page }) => {
  await stages(page).selectOption('received');
  await expect(page.getByText('Счёт ещё не готов')).toBeVisible();
  await expect(rows(page)).toHaveCount(10);
  await expect(page.locator('tbody .price')).toHaveCount(0);
  await expect(invoice(page)).toHaveCount(0);
  await expect(page.getByText('Вся заявка в Excel')).toHaveCount(0);
});

test('Можно отложить решение и вернуться к частичному согласованию', async ({ page }) => {
  await stages(page).selectOption('ready');
  await page.getByText('Дождаться всех товаров').click();
  await expect(stages(page)).toHaveValue('matching');
  await expect(page.getByText('Вы решили дождаться всех товаров')).toBeVisible();
  await page.getByText('Вернуться к предложению').click();
  await expect(stages(page)).toHaveValue('ready');
  await confirmOffer(page).click();
  await expect(page.getByRole('dialog')).toContainText('131 786 ₽');
  await expect(page.getByRole('dialog')).toContainText('Тройник DN160/110 45°');
  await page.getByText('Отмена').click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(stages(page)).toHaveValue('ready');
});

test('Подтверждение не меняет оплату и сбрасывается после перезагрузки', async ({ page }) => {
  await stages(page).selectOption('ready');
  await confirmOffer(page).click();
  await page.getByRole('button', { name: 'Подтвердить', exact: true }).click();
  await expect(stages(page)).toHaveValue('confirmed');
  await expect(page.getByText('Согласовано 9 из 10 позиций')).toBeVisible();
  await expect(page.getByText('Не оплачено')).toBeVisible();
  await expect(rows(page).last()).toContainText('Ожидает подбора');
  await page.reload();
  await expect(stages(page)).toHaveValue('matching');
});

test('Excel сохраняет все товары и формулы при активном фильтре', async ({ page }) => {
  await page.getByRole('button', { name: /Ожидает подбора/ }).click();
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('Вся заявка в Excel').click(),
  ]);
  expect(file.suggestedFilename()).toBe('order-853933.xlsx');
  const book = new ExcelJS.Workbook();
  await book.xlsx.readFile(await file.path());
  const sheet = book.worksheets[0];
  for (const [index, item] of order.items.entries()) {
    const row = sheet.getRow(index + 4);
    expect(row.getCell(2).value).toBe(item.clientName);
    expect(row.getCell(3).value).toBe(item.supplierName);
    expect(row.getCell(7).value).toBe(
      item.unitPriceKopecks === null ? null : item.unitPriceKopecks / 100,
    );
    if (item.lineTotalKopecks !== null) {
      expect(row.getCell(8).result).toBe(item.lineTotalKopecks / 100);
      expect(row.getCell(8).formula).toBe(`ROUND(E${index + 4}*G${index + 4},2)`);
    }
  }
  expect(sheet.getCell('H13').value).toBeNull();
  expect(sheet.getCell('H14').formula).toBe('SUM(H4:H13)');
  expect(sheet.getCell('H14').result).toBe(131786);
});

test('Вход, счёт в кабинете и выход', async ({ page }) => {
  await page.getByRole('link', { name: 'Войти' }).click();
  await page.getByText('Заполнить форму').click();
  await page.getByRole('button', { name: 'Войти' }).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.locator('.amount')).toHaveText('131 786 ₽');
  await checkPdf(page);
  await page.getByRole('button', { name: 'Выйти' }).click();
  await expect(page).toHaveURL(/\/login$/);
});

for (const width of [320, 390]) {
  test(`Телефон ${width}px — этапы и подтверждение из конца списка`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.getByRole('button', { name: /Этап 2/ }).click();
    await expect(page.locator('ol.steps')).toBeVisible();
    await page.getByRole('button', { name: /Этап 2/ }).click();
    await stages(page).selectOption('ready');
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBe(0);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(rows(page).last()).toBeInViewport();
    await expect(confirmOffer(page)).toBeInViewport();
    const last = await rows(page).last().boundingBox();
    const button = await confirmOffer(page).boundingBox();
    expect(last!.y + last!.height).toBeLessThan(button!.y);
    await confirmOffer(page).click();
    await page.getByRole('button', { name: 'Подтвердить', exact: true }).click();
    await expect(page.getByText('Согласовано 9 из 10 позиций')).toBeInViewport();
    await expect(invoice(page)).toBeInViewport();
  });
}
