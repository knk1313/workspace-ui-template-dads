import { expect, test, type Locator, type Page } from "@playwright/test";
import { waitForLoaded } from "../helpers";

// 一時: PR #27 のレビュー用に新しい部品のスクリーンショットを撮り、CI のログに出す（あとで消す）。
test.skip(({ isMobile }) => isMobile, "デスクトップだけ撮る");

async function shot(target: Page | Locator, name: string, fullPage = false) {
    const buf = "goto" in target ? await target.screenshot({ fullPage }) : await target.screenshot();
    console.log(`@@SHOT ${name} ${buf.toString("base64")}`);
}

test("新しい部品", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-11-04T10:00:00+09:00"));
    await page.goto("/applications/new");
    await waitForLoaded(page);
    await page.evaluate(() => document.fonts.ready);
    await page.getByLabel(/^件名/).fill("商店街活性化事業補助金の申請");
    await page.getByRole("radio", { name: "補助金" }).check();
    await page.getByLabel(/^申請額/).fill("1200000");
    await page.getByLabel(/^氏名/).fill("山田 太郎");
    await page.getByLabel(/^メールアドレス/).fill("yamada@example.jp");
    await page.getByLabel(/^希望日/).fill("2099-12-01");
    await page.getByLabel(/^添付ファイル/).setInputFiles({ name: "申請書.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") });
    await page.getByRole("checkbox", { name: "記載内容に誤りがないことを確かめた" }).check();
    await shot(page.getByLabel(/^申請額/).locator("xpath=ancestor::div[contains(., '補助金と許認可')][1]"), "1-amount-suffix");

    await page.getByRole("button", { name: "確認へ進む" }).click();
    const disclosure = page.getByRole("button", { name: /内容を直すには/ });
    await expect(disclosure).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(page, "2-confirm-disclosure-closed");
    await disclosure.click();
    await disclosure.blur();
    await shot(disclosure.locator(".."), "3-disclosure-open");

    await page.getByRole("button", { name: "申請する" }).click();
    const steps = page.getByRole("region", { name: "このあとの流れ" });
    await expect(steps).toBeVisible();
    await shot(steps, "4-accordion-closed");
    await steps.getByRole("button", { name: "問い合わせ先" }).click();
    await steps.getByRole("button", { name: "問い合わせ先" }).hover();
    await shot(steps, "5-accordion-open-hover");
    await page.mouse.move(0, 0);
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(page, "6-complete-page", true);
});
