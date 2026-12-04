import { expect, test } from '@playwright/test';

test.describe('Rahmet Ağacı Core Webapp Flows', () => {
  test('package selection updates WhatsApp draft and preserves selection across login and forgot-password', async ({
    page,
  }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (err) => pageErrors.push(err));

    await page.goto('/hayir/olustur?ikram=lokma');
    await expect(page.getByRole('heading', { name: 'Paket veya Özel Adet' }).or(page.getByText('Paket veya Özel Adet'))).toBeVisible();

    const pkg200Button = page.locator('button', { hasText: '200 Kişilik' }).first();
    await expect(pkg200Button).toBeVisible();
    await pkg200Button.click();
    await expect(pkg200Button).toHaveAttribute('aria-pressed', 'true');

    const whatsappLink = page.getByRole('link', { name: 'WhatsApp’ta Planla' });
    await expect(whatsappLink).toBeVisible();
    const waHref = await whatsappLink.getAttribute('href');
    expect(waHref).toBeTruthy();
    const decodedText = new URL(waHref!).searchParams.get('text') ?? '';
    expect(decodedText).toContain('Lokma');
    expect(decodedText).toContain('200 Kişilik');

    // Click "Giriş Yap" inside the sticky Hayır Özeti card so draft is saved and next= is preserved.
    const summaryLoginLink = page.locator('aside a[href^="/giris?next="]').first();
    await summaryLoginLink.click();
    await expect(page).toHaveURL(/\/giris\?next=%2Fhayir%2Folustur%3Fikram%3Dlokma/);

    // Navigate to Parolamı Unuttum and confirm next= is still preserved.
    await page.getByRole('link', { name: 'Parolamı Unuttum' }).click();
    await expect(page).toHaveURL(/\/parola-sifirlama\?next=%2Fhayir%2Folustur%3Fikram%3Dlokma/);

    // Return to Giriş sayfası and confirm next= is intact.
    await page.getByRole('link', { name: 'Giriş sayfasına dön' }).click();
    await expect(page).toHaveURL(/\/giris\?next=%2Fhayir%2Folustur%3Fikram%3Dlokma/);

    // Navigating back to the next URL restores the 200 Kişilik draft selection.
    await page.goto('/hayir/olustur?ikram=lokma');
    const restoredPkg200 = page.locator('button', { hasText: '200 Kişilik' }).first();
    await expect(restoredPkg200).toBeVisible();
    await expect(restoredPkg200).toHaveAttribute('aria-pressed', 'true');

    expect(pageErrors).toEqual([]);
  });

  test('mobile drawer opens, returns focus on Escape, and bottom nav opens QR scanner', async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (err) => pageErrors.push(err));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const menuButton = page.getByRole('button', { name: 'Menüyü aç' });
    await expect(menuButton).toBeVisible();
    await menuButton.click();

    const drawer = page.locator('#mobile-menu');
    await expect(drawer).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(menuButton).toBeFocused();

    const bottomNav = page.getByRole('navigation', { name: 'Mobil alt menü' });
    await expect(bottomNav).toBeVisible();

    const homeLink = bottomNav.getByRole('link', { name: 'Ana Sayfa' });
    const qrLink = bottomNav.getByRole('link', { name: 'QR Okut' });

    await expect(homeLink).toHaveAttribute('aria-current', 'page');
    await expect(homeLink).toHaveClass(/bg-pine/);
    await expect(qrLink).not.toHaveAttribute('aria-current', 'page');
    await expect(qrLink).not.toHaveClass(/bg-pine/);

    await qrLink.click();
    await expect(page).toHaveURL(/\/qr$/);
    await expect(page.getByRole('heading', { name: 'QR Kod Okut' })).toBeVisible();
    await expect(qrLink).toHaveAttribute('aria-current', 'page');
    await expect(qrLink).toHaveClass(/bg-pine/);
    await expect(homeLink).not.toHaveAttribute('aria-current', 'page');

    expect(pageErrors).toEqual([]);
  });

  test('invalid route renders 404 recovery screen with navigation options', async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (err) => pageErrors.push(err));

    await page.goto('/olmayan-sayfa-denemesi');
    await expect(page.getByRole('heading', { name: 'Aradığınız sayfa bulunamadı' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ana Sayfaya Dön' })).toHaveAttribute('href', '/');

    expect(pageErrors).toEqual([]);
  });

  test('occasions page (/vesileler) renders all occasions and filters', async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (err) => pageErrors.push(err));

    await page.goto('/vesileler');
    await expect(page.getByRole('heading', { name: 'Özel Günler ve Vesileler' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Tümü \(\d+\)$/ })).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('queued flash success toast renders visibly on page load', async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (err) => pageErrors.push(err));

    await page.addInitScript(() => {
      window.sessionStorage.setItem(
        'rahmet_flash_toast_v1',
        JSON.stringify({
          message: 'Anı sayfanız oluşturuldu',
          description: 'Paylaşım bağlantısını yakınlarınızla paylaşabilirsiniz.',
          savedAt: Date.now(),
        }),
      );
    });

    await page.goto('/');
    await expect(page.getByText('Anı sayfanız oluşturuldu')).toBeVisible();
    await expect(page.getByText('Paylaşım bağlantısını yakınlarınızla paylaşabilirsiniz.')).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('navbar navigation uses SPA transitions and preserves signed-in Hesabım state without flashing Giriş Yap', async ({
    page,
  }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (err) => pageErrors.push(err));

    await page.setViewportSize({ width: 1280, height: 800 });

    await page.route('**/api/accounts/me/', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 150));
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 42,
          email: 'test@rahmetagaci.example',
          first_name: 'Ayşe',
          last_name: 'Yılmaz',
          is_superuser: false,
          avatar_url: null,
        }),
      });
    });

    await page.route('**/api/notifications/unread-count/', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ unread_count: 0 }),
      });
    });

    await page.goto('/');

    const mainNav = page.getByRole('navigation', { name: 'Ana gezinme' });
    const hesabimLink = mainNav.getByRole('link', { name: 'Hesabım' });
    const girisLink = mainNav.getByRole('link', { name: 'Giriş Yap' });

    await expect(hesabimLink).toBeVisible();
    await expect(girisLink).toHaveCount(0);

    await page.evaluate(() => {
      (window as unknown as { __spaNavSentinel?: string }).__spaNavSentinel = 'kept';
    });

    await mainNav.getByRole('link', { name: 'Yakındaki Hayırlar' }).click();
    await expect(page).toHaveURL(/\/hayir$/);
    await expect(hesabimLink).toBeVisible();
    await expect(girisLink).toHaveCount(0);

    await mainNav.getByRole('link', { name: 'Anı Sayfaları' }).click();
    await expect(page).toHaveURL(/\/anilar$/);
    await expect(hesabimLink).toBeVisible();
    await expect(girisLink).toHaveCount(0);

    await mainNav.getByRole('link', { name: 'Ortak Hatim' }).click();
    await expect(page).toHaveURL(/\/hatim$/);
    await expect(hesabimLink).toBeVisible();
    await expect(girisLink).toHaveCount(0);

    const sentinel = await page.evaluate(
      () => (window as unknown as { __spaNavSentinel?: string }).__spaNavSentinel,
    );
    expect(sentinel).toBe('kept');

    // Hard reload in the same session should hydrate Hesabım immediately from sessionStorage without flashing Giriş Yap.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(hesabimLink).toBeVisible();
    await expect(girisLink).toHaveCount(0);

    expect(pageErrors).toEqual([]);
  });
});
