import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { setMockOptions } from "@/api/mock";
import { getNotificationSettings, getProfile } from "@/api/settings";
import { clearQueryCache } from "@/api/query";
import { STORAGE_KEY } from "@/context/DisplaySettings";
import { LAYOUT_STORAGE_KEY } from "@/context/LayoutPreference";
import { THEME_STORAGE_KEY } from "@/context/ThemePreference";
import { mockViewport } from "@/layouts/testUtils";
import { expectNoA11yViolations } from "@/test/axe";
import { renderLoaded, signIn } from "@/test/renderApp";

let restore: (() => void) | undefined;
afterEach(() => {
    restore?.();
    restore = undefined;
});

describe("SettingsPage", () => {
    it("見出し・パンくず・タブ・画面例を表示する", async () => {
        await renderLoaded("/settings");
        expect(screen.getByRole("heading", { level: 1, name: "設定" })).toBeInTheDocument();
        expect(screen.getByRole("navigation", { name: "パンくずリスト" })).toBeInTheDocument();
        expect(screen.getByRole("tab", { name: "アカウント" })).toHaveAttribute("aria-selected", "true");
        expect(screen.getByRole("heading", { name: "プロフィール" })).toBeInTheDocument();
        const examples = screen.getByRole("region", { name: "画面例" });
        expect(within(examples).getByRole("link", { name: "ログイン画面" })).toHaveAttribute("href", "/login");
        expect(within(examples).getByRole("link", { name: /500画面/ })).toHaveAttribute("href", "/error/500");
    });

    it("表示名を空にして保存するとエラーを出し、表示名にフォーカスを移す", async () => {
        const { user } = await renderLoaded("/settings");
        const name = screen.getByRole("textbox", { name: /表示名/ });
        await user.clear(name);
        await user.click(screen.getAllByRole("button", { name: "保存する" })[0]);
        expect(screen.getByText("＊表示名を入力してください")).toBeInTheDocument();
        expect(name).toHaveAttribute("aria-invalid", "true");
        expect(name).toHaveFocus();
        expect(screen.queryByText("プロフィールを保存しました")).toBeNull();
    });

    it("自己紹介が200文字を超えていると、保存せずにエラーを出す", async () => {
        const { user } = await renderLoaded("/settings");
        const bio = screen.getByRole("textbox", { name: /自己紹介/ });
        await user.clear(bio);
        await user.click(bio);
        await user.paste("あ".repeat(212));
        await user.click(screen.getAllByRole("button", { name: "保存する" })[0]);
        expect(screen.getByText("＊自己紹介を200文字以内にしてください（12文字超過）")).toBeInTheDocument();
        expect(bio).toHaveFocus();
        expect(screen.queryByText("プロフィールを保存しました")).toBeNull();
    });

    it("選んだプロフィール画像も保存する", async () => {
        const { user } = await renderLoaded("/settings");
        await user.upload(screen.getByLabelText(/プロフィール画像/), new File(["png"], "顔写真.png", { type: "image/png" }));
        await user.click(screen.getAllByRole("button", { name: "保存する" })[0]);
        expect(await screen.findByText("プロフィールを保存しました")).toBeInTheDocument();
        expect((await getProfile()).imageUrl).toBeDefined();
    });

    it("表示名を保存すると、ヘッダーの利用者の名前も変わる", async () => {
        const { user } = await renderLoaded("/settings");
        const name = screen.getByRole("textbox", { name: /表示名/ });
        await user.clear(name);
        await user.type(name, "佐藤 はなこ");
        await user.click(screen.getAllByRole("button", { name: "保存する" })[0]);
        expect(await screen.findByRole("button", { name: "佐藤 はなこ" })).toBeInTheDocument();
    });

    it("プロフィールを保存するとトーストを出す", async () => {
        const { user } = await renderLoaded("/settings");
        await user.click(screen.getAllByRole("button", { name: "保存する" })[0]);
        expect(await screen.findByText("プロフィールを保存しました")).toBeInTheDocument();
    });

    it("アカウントの削除は確認ダイアログを出し、確定してもサンプルのため削除しない", async () => {
        const { user } = await renderLoaded("/settings");
        await user.click(screen.getByRole("button", { name: "アカウントを削除" }));
        const dialog = screen.getByRole("dialog", { name: "アカウントを削除する" });
        await user.click(within(dialog).getByRole("button", { name: "削除する" }));
        expect(await screen.findByText("見本のため、アカウントは削除しません")).toBeInTheDocument();
    });

    it("通知方法を1つも選ばずに保存するとエラーを出す", async () => {
        const { user } = await renderLoaded("/settings?tab=notifications");
        expect(screen.getByRole("switch", { name: "週次のまとめ" })).toHaveAttribute("aria-checked", "false");
        await user.click(screen.getByRole("switch", { name: "週次のまとめ" }));
        expect(screen.getByRole("switch", { name: "週次のまとめ" })).toHaveAttribute("aria-checked", "true");
        await user.click(screen.getByRole("checkbox", { name: "メール" }));
        await user.click(screen.getByRole("checkbox", { name: /システム内/ }));
        await user.click(screen.getByRole("button", { name: "保存する" }));
        expect(screen.getByText("＊通知方法を一つ以上選んでください")).toBeInTheDocument();
    });

    it("画面レイアウトを上部ナビゲーション型にして保存すると、ヘッダーに水平メニューが出る", async () => {
        restore = mockViewport(1280);
        const { user } = await renderLoaded("/settings?tab=display");
        // サイドバー型ではヘッダーの中にナビゲーションがない
        expect(within(screen.getByRole("banner")).queryByRole("navigation")).toBeNull();
        await user.click(screen.getByRole("radio", { name: /上部ナビゲーション型/ }));
        // 保存するまでは反映しない
        expect(within(screen.getByRole("banner")).queryByRole("navigation")).toBeNull();
        await user.click(screen.getByRole("button", { name: "保存する" }));
        expect(within(screen.getByRole("banner")).getByRole("navigation", { name: "メインナビゲーション" })).toBeInTheDocument();
        expect(localStorage.getItem(LAYOUT_STORAGE_KEY)).toBe("topnav");
        // シェルが入れ替わっても「表示」タブのまま
        expect(screen.getByRole("tab", { name: "表示" })).toHaveAttribute("aria-selected", "true");
        expect(await screen.findByText("表示の設定を保存しました")).toBeInTheDocument();
    });

    it("配色をダークにして保存すると、html の data-theme が変わり、localStorage に残る", async () => {
        const { user } = await renderLoaded("/settings?tab=display");
        // 既定は「OSの設定に合わせる」（テストの環境の OS はライト）
        expect(screen.getByRole("radio", { name: "OSの設定に合わせる" })).toBeChecked();
        expect(document.documentElement.dataset.theme).toBe("light");
        await user.click(screen.getByRole("radio", { name: "ダーク（暗い配色）" }));
        // 保存するまでは反映しない
        expect(document.documentElement.dataset.theme).toBe("light");
        await user.click(screen.getByRole("button", { name: "保存する" }));
        expect(document.documentElement.dataset.theme).toBe("dark");
        expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
        // 「OSの設定に合わせる」に戻すと、保存した値を消す
        await user.click(screen.getByRole("radio", { name: "OSの設定に合わせる" }));
        await user.click(screen.getByRole("button", { name: "保存する" }));
        expect(document.documentElement.dataset.theme).toBe("light");
        expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    });

    it("日付の形式とタイムゾーンを保存するとlocalStorageに残る", async () => {
        const { user } = await renderLoaded("/settings?tab=display");
        await user.click(screen.getByRole("radio", { name: /米国/ }));
        await user.selectOptions(screen.getByRole("combobox", { name: "タイムゾーン" }), "UTC");
        expect(screen.getByText(/表示の例は/)).toHaveTextContent("10/24/2026");
        await user.click(screen.getByRole("button", { name: "保存する" }));
        expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}")).toEqual({ locale: "en-US", timeZone: "UTC" });
    });

    it("アクセシビリティ違反がない", async () => {
        restore = mockViewport(1280);
        const { container } = await renderLoaded("/settings");
        await expectNoA11yViolations(container);
    });

    it("通知のスイッチはすぐ反映し、保存に失敗したら元に戻してエラーを知らせる", async () => {
        const { user } = await renderLoaded("/settings?tab=notifications");
        const weekly = screen.getByRole("switch", { name: "週次のまとめ" });
        expect(weekly).toHaveAttribute("aria-checked", "false");
        await user.click(weekly);
        expect(weekly).toHaveAttribute("aria-checked", "true");

        setMockOptions({ fail: true, slow: false });
        await user.click(weekly);
        expect(await screen.findByText("通知の設定を変更できませんでした")).toBeInTheDocument();
        expect(screen.getByRole("switch", { name: "週次のまとめ" })).toHaveAttribute("aria-checked", "true");
    });

    it("通知のスイッチを続けて切り替えると、両方を保存する。失敗したら切り替えた項目だけを元に戻す", async () => {
        const { user } = await renderLoaded("/settings?tab=notifications");
        const submitted = screen.getByRole("switch", { name: "申請が届いたとき" });
        const weekly = screen.getByRole("switch", { name: "週次のまとめ" });
        const before = { submitted: submitted.getAttribute("aria-checked"), weekly: weekly.getAttribute("aria-checked") };
        await user.click(submitted);
        await user.click(weekly);
        await waitFor(async () => {
            const saved = await getNotificationSettings();
            expect(String(saved.onSubmitted)).not.toBe(before.submitted);
            expect(String(saved.weeklyDigest)).not.toBe(before.weekly);
        });

        setMockOptions({ fail: true, slow: false });
        await user.click(submitted);
        await user.click(weekly);
        await waitFor(() => expect(screen.getAllByText("通知の設定を変更できませんでした")).toHaveLength(2));
        // 失敗した2つは、どちらも切り替える前（保存されている値）に戻る
        expect(submitted).toHaveAttribute("aria-checked", String(before.submitted !== "true"));
        expect(weekly).toHaveAttribute("aria-checked", String(before.weekly !== "true"));
    });

    it("通知方法の保存中にスイッチを切り替えても、保存した通知方法を古い値に戻さず、画面のスイッチも戻さない", async () => {
        const { user } = await renderLoaded("/settings?tab=notifications");
        const before = await getNotificationSettings();
        await user.click(screen.getByRole("checkbox", { name: "メール" }));
        const weekly = screen.getByRole("switch", { name: "週次のまとめ" });
        // 保存の通信が終わる前に、スイッチを切り替える
        fireEvent.submit(screen.getByRole("button", { name: "保存する" }).closest("form")!);
        fireEvent.click(weekly);
        expect(await screen.findByText("通知方法を保存しました")).toBeInTheDocument();
        await waitFor(async () => {
            const saved = await getNotificationSettings();
            expect(saved.channels.email).toBe(!before.channels.email);
            expect(saved.weeklyDigest).toBe(!before.weeklyDigest);
        });
        expect(screen.getByRole("checkbox", { name: "メール" })).toHaveProperty("checked", !before.channels.email);
        expect(weekly).toHaveAttribute("aria-checked", String(!before.weeklyDigest));
    });

    it("「動作の確認」で通信を失敗させると、読み込めなかった画面にエラーと「再読み込み」が出る", async () => {
        const { user, router } = await renderLoaded("/settings?tab=display");
        await user.click(screen.getByRole("switch", { name: "通信を失敗させる" }));
        // 読み込んだ結果を消してから開き直すと、読み込みが失敗する
        clearQueryCache();
        signIn();
        await act(() => router.navigate("/no-such-page"));
        await act(() => router.navigate("/settings"));
        expect(await screen.findByRole("heading", { name: "プロフィールを読み込めませんでした" })).toBeInTheDocument();
        expect(screen.getAllByRole("button", { name: "再読み込み" }).length).toBeGreaterThan(0);
    });

    it("プロフィールを変えたまま画面を離れると確認を出す（タブが複数のフォームを持っていても働く）", async () => {
        const { user } = await renderLoaded("/settings");
        await user.type(screen.getByRole("textbox", { name: /表示名/ }), "（変更）");
        await user.click(within(screen.getByRole("navigation", { name: "パンくずリスト" })).getByRole("link", { name: "ホーム" }));
        const dialog = await screen.findByRole("dialog", { name: "プロフィールの変更を破棄して移動する" });
        await user.click(within(dialog).getByRole("button", { name: "入力を続ける" }));
        expect(screen.getByRole("heading", { level: 1, name: "設定" })).toBeInTheDocument();
    });
});
