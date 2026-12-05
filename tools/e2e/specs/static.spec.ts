/**
 * The static web (ADR-0030, project `static` only): no bench, saved teams live in the browser
 * across reloads, and the backup downloads them and restores them in another browser.
 */
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const TEAM = readFileSync(new URL('../../smoke/fixtures/equipo-a.txt', import.meta.url), 'utf8');

test('keeps teams in the browser and moves them with a backup', async ({ page, browser }) => {
  await page.goto('/equipos');
  await expect(page.getByRole('link', { name: 'Banco' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Importar' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nombre').fill('Del navegador');
  await dialog.getByLabel('Equipo en formato de Showdown').fill(TEAM);
  await dialog.getByRole('button', { name: 'Importar y editar' }).click();
  await expect(page).toHaveURL(/\/equipos\/[\w-]+$/);

  await page.goto('/equipos');
  await page.reload();
  await expect(page.getByRole('listitem').filter({ hasText: 'Del navegador' })).toBeVisible();

  await page.getByRole('button', { name: 'Copia de seguridad' }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Descargar' }).click(),
  ]);
  const file = await download.path();

  // Another browser (empty storage) restores it.
  const other = await browser.newPage();
  await other.goto('/equipos');
  await expect(other.getByText('Aún no tienes equipos guardados.')).toBeVisible();
  await other.getByRole('button', { name: 'Copia de seguridad' }).click();
  await other.getByLabel('Fichero de copia').setInputFiles(file);
  await expect(other.getByRole('status').filter({ hasText: 'Restaurado' })).toContainText(
    '1 equipo',
  );
  await other.getByRole('dialog').getByRole('button', { name: 'Cerrar ventana' }).first().click();
  await expect(other.getByRole('listitem').filter({ hasText: 'Del navegador' })).toBeVisible();
  await other.close();
});
