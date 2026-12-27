import { act, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { setMockOptions } from "@/api/mock";
import { mockViewport } from "@/layouts/testUtils";
import { APPLICATIONS } from "@/mocks/applications";
import { expectNoA11yViolations } from "@/test/axe";
import { renderApp } from "@/test/renderApp";

// 読み込みが終わり、1 ページ目の行が出るまで待つ。
async function renderList(path = "/applications") {
    const result = renderApp(path);
    await waitForLoaded();
    return result;
}

async function waitForLoaded() {
    await screen.findAllByRole("rowheader", undefined, { timeout: 2000 });
}

// ヘッダーにも「検索」ボタンがあるので、一覧の検索フォームの中に限定する
async function search(user: ReturnType<typeof renderApp>["user"], text: string) {
    const box = screen.getByRole("searchbox", { name: "受付番号・件名・申請者で検索" });
    await user.type(box, text);
    await user.click(within(box.closest("form")!).getByRole("button", { name: "検索" }));
}

function rowHeaders(): string[] {
    // 行見出しには受付番号（リンク）と件名が入る。受付番号だけを取り出す。
    return screen.getAllByRole("rowheader").map((cell) => cell.querySelector("a")?.textContent ?? "");
}

function bodyRowCount(): number {
    // 見出し行を除く
    return screen.getAllByRole("row").length - 1;
}

describe("ApplicationListPage", () => {
    it("見出し・新規申請ボタンを表示し、読み込み中のあとに20件ずつ表示する", async () => {
        renderApp("/applications");
        expect(screen.getByRole("heading", { level: 1, name: "申請一覧" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "新規申請" })).toHaveAttribute("href", "/applications/new");
        expect(screen.getAllByText("読み込み中").length).toBeGreaterThan(0);

        await waitForLoaded();
        expect(screen.getByText(`全${APPLICATIONS.length}件中1〜20件`)).toBeInTheDocument();
        expect(bodyRowCount()).toBe(20);
        expect(screen.getByText((_, el) => el?.tagName === "P" && el.textContent === `全${APPLICATIONS.length}件`)).toBeInTheDocument();
    });

    it("キーワード検索で行が絞り込まれ、条件がチップで表示される", async () => {
        const { user } = await renderList();
        const target = APPLICATIONS[0];
        await search(user, target.number);

        expect(rowHeaders()).toEqual([target.number]);
        const chips = screen.getByRole("list", { name: "適用中の条件" });
        expect(within(chips).getByText(`キーワード：${target.number}`)).toBeInTheDocument();

        // チップを外すと全件に戻る
        await user.click(within(chips).getByRole("button", { name: `キーワード：${target.number}を削除` }));
        expect(bodyRowCount()).toBe(20);
        // 削除ボタンはチップごと消えるので、フォーカスは「絞り込み条件はありません」へ移す
        expect(screen.getByText("絞り込み条件はありません")).toHaveFocus();
    });

    it("列見出しで並べ替えると順序が変わる", async () => {
        const { user } = await renderList();
        const numbers = APPLICATIONS.map((a) => a.number).sort();

        await user.click(screen.getByRole("button", { name: /^受付番号/ }));
        expect(rowHeaders()[0]).toBe(numbers[0]);
        expect(screen.getByRole("columnheader", { name: /受付番号/ })).toHaveAttribute("aria-sort", "ascending");

        await user.click(screen.getByRole("button", { name: /^受付番号/ }));
        expect(rowHeaders()[0]).toBe(numbers[numbers.length - 1]);
    });

    it("ページ送りで次の20件を表示する", async () => {
        const { user } = await renderList();
        const firstPage = rowHeaders();
        await user.click(screen.getByRole("button", { name: "2ページ目" }));
        expect(screen.getByText(`全${APPLICATIONS.length}件中21〜40件`)).toBeInTheDocument();
        expect(rowHeaders()).not.toEqual(firstPage);
    });

    it("全選択して一括削除すると、確認なしで行が消え、トーストの「元に戻す」で取り消せる", async () => {
        const { user } = await renderList();
        await user.click(screen.getByRole("checkbox", { name: "すべての行を選択" }));
        const bulk = screen.getByRole("region", { name: "選択中の項目の操作" });
        expect(within(bulk).getByText("20件選択中")).toBeInTheDocument();

        await user.click(within(bulk).getByRole("button", { name: "削除" }));
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(await screen.findByText("20件の申請を削除しました")).toBeInTheDocument();
        expect(screen.getByText(`全${APPLICATIONS.length - 20}件中1〜20件`)).toBeInTheDocument();
        expect(screen.queryByRole("region", { name: "選択中の項目の操作" })).not.toBeInTheDocument();
        // 消えた行にあったフォーカスは「元に戻す」へ移る
        expect(screen.getByRole("button", { name: "元に戻す" })).toHaveFocus();

        await user.click(screen.getByRole("button", { name: "元に戻す" }));
        expect(await screen.findByText("20件の申請を元に戻しました")).toBeInTheDocument();
        expect(await screen.findByText(`全${APPLICATIONS.length}件中1〜20件`)).toBeInTheDocument();
    });

    it("「元に戻す」に失敗しても、案内のとおりもう一度「元に戻す」を押せる", async () => {
        const { user } = await renderList();
        const first = rowHeaders()[0];
        await user.click(screen.getByRole("button", { name: `${first}の操作` }));
        await user.click(screen.getByRole("menuitem", { name: "削除" }));
        await screen.findByText(`${first}を削除しました`);

        setMockOptions({ fail: true, slow: false });
        await user.click(screen.getByRole("button", { name: "元に戻す" }));
        expect(await screen.findByText(`${first}を元に戻せませんでした`)).toBeInTheDocument();
        const retry = screen.getByRole("button", { name: "元に戻す" });
        expect(retry).toHaveFocus();

        setMockOptions({ fail: false, slow: false });
        await user.click(retry);
        expect(await screen.findByText(`${first}を元に戻しました`)).toBeInTheDocument();
        expect(await screen.findByRole("link", { name: first })).toBeInTheDocument();
    });

    it("一括で担当者を変更できる", async () => {
        const { user } = await renderList();
        const first = rowHeaders()[0];
        await user.click(screen.getByRole("checkbox", { name: new RegExp(`^${first}「`) }));
        await user.click(screen.getByRole("button", { name: "担当者を変更" }));
        const dialog = screen.getByRole("dialog", { name: "担当者を変更" });
        await user.selectOptions(within(dialog).getByLabelText("新しい担当者"), "田中 健太");
        await user.click(within(dialog).getByRole("button", { name: "変更する" }));
        expect(screen.getByText("1件の担当者を田中 健太に変更しました")).toBeInTheDocument();
        const row = screen.getByRole("link", { name: first }).closest("tr")!;
        expect(within(row).getByText("田中 健太")).toBeInTheDocument();
    });

    it("該当がないと空状態を表示し、条件をクリアで元に戻る", async () => {
        const { user } = await renderList();
        await search(user, "該当しないキーワード");

        expect(screen.getByRole("heading", { name: "条件に合う申請はありません" })).toBeInTheDocument();
        await user.click(within(screen.getByRole("table")).getByRole("button", { name: "条件をクリア" }));
        expect(bodyRowCount()).toBe(20);
        expect(screen.getByRole("searchbox")).toHaveValue("");
    });

    it("行のメニューから詳細を開き、パンくずで絞り込み条件を保ったまま戻れる", async () => {
        const target = APPLICATIONS.find((a) => a.category === "subsidy")!;
        const { user } = await renderList(`/applications?category=subsidy&sort=number:asc`);
        expect(within(screen.getByRole("list", { name: "適用中の条件" })).getByText("種別：補助金")).toBeInTheDocument();
        expect(rowHeaders()[0]).toBe(target.number);

        await user.click(screen.getByRole("button", { name: `${target.number}の操作` }));
        await user.click(screen.getByRole("menuitem", { name: "詳細を見る" }));
        expect(screen.getByRole("heading", { level: 1, name: target.title })).toBeInTheDocument();

        await user.click(within(screen.getByRole("navigation", { name: "パンくずリスト" })).getByRole("link", { name: "申請一覧" }));
        await waitForLoaded();
        expect(within(screen.getByRole("list", { name: "適用中の条件" })).getByText("種別：補助金")).toBeInTheDocument();
        expect(rowHeaders()[0]).toBe(target.number);
    });

    it("下の方の申請を開いて「戻る」で戻ると、同じ位置から見続けられる。並べ替えでは位置を動かさない", async () => {
        let y = 0;
        const scrollY = vi.spyOn(window, "scrollY", "get").mockImplementation(() => y);
        const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(((_x: number, top: number) => {
            y = top;
        }) as typeof window.scrollTo);
        try {
            const { user, router } = await renderList();
            y = 900;
            await user.click(screen.getByRole("button", { name: /^受付番号/ }));
            await waitForLoaded();
            expect(y).toBe(900);

            await user.click(screen.getByRole("link", { name: rowHeaders()[19] }));
            await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/applications\/./));
            expect(y).toBe(0);
            await act(() => router.navigate(-1));
            expect(router.state.location.pathname).toBe("/applications");
            // 位置を戻せるのは、前に読み込んだ行をすぐに出しているため
            expect(bodyRowCount()).toBe(20);
            expect(y).toBe(900);
        } finally {
            scrollY.mockRestore();
            scrollTo.mockRestore();
        }
    });

    it("モバイルでは種別などの絞り込みをドロワーで行う", async () => {
        const { user } = await renderList();
        expect(screen.queryByLabelText("状態")).not.toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "絞り込み" }));
        const drawer = screen.getByRole("dialog", { name: "絞り込み" });
        await user.selectOptions(within(drawer).getByLabelText("状態"), "approved");
        const count = APPLICATIONS.filter((a) => a.status === "approved").length;
        await user.click(within(drawer).getByRole("button", { name: `${count}件を表示` }));

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "絞り込み（1）" })).toBeInTheDocument();
        expect(screen.getByText("状態：承認")).toBeInTheDocument();
    });

    it("アクセシビリティ違反がない（モバイル幅）", async () => {
        const { container } = await renderList();
        await expectNoA11yViolations(container);
    });

    it("アクセシビリティ違反がない（デスクトップ幅）", async () => {
        const restore = mockViewport(1280);
        try {
            const { container } = await renderList("/applications?status=reviewing");
            expect(screen.getByLabelText("状態", { selector: "select" })).toHaveValue("reviewing");
            await expectNoA11yViolations(container);
        } finally {
            restore();
        }
    });

    it("読み込めなかったときは表を出さずにエラーを表示し、「再読み込み」でやり直せる", async () => {
        setMockOptions({ fail: true, slow: false });
        const { user, container } = renderApp("/applications");
        expect(await screen.findByRole("heading", { name: "申請の一覧を読み込めませんでした" })).toBeInTheDocument();
        // 空の表（「申請はまだありません」）と誤解されないよう、表は出さない
        expect(screen.queryByRole("table")).not.toBeInTheDocument();
        await expectNoA11yViolations(container);

        setMockOptions({ fail: false, slow: false });
        await user.click(screen.getByRole("button", { name: "再読み込み" }));
        await waitForLoaded();
        expect(screen.queryByRole("heading", { name: "申請の一覧を読み込めませんでした" })).not.toBeInTheDocument();
    });

    it("削除は画面を移っても保たれる（ダミーAPIに反映される）", async () => {
        const { user, router } = await renderList();
        const first = rowHeaders()[0];
        await user.click(screen.getByRole("button", { name: `${first}の操作` }));
        await user.click(screen.getByRole("menuitem", { name: "削除" }));
        expect(await screen.findByText(`${first}を削除しました`)).toBeInTheDocument();
        await router.navigate("/");
        await router.navigate("/applications");
        await waitForLoaded();
        expect(rowHeaders()).not.toContain(first);
    });

    it("1ページ分を削除して次の行が届くまでの間、「まだ申請がありません」を出さない", async () => {
        const { user } = await renderList();
        const seen: string[] = [];
        const observer = new MutationObserver(() => {
            if (screen.queryByRole("heading", { name: "最初の申請を登録" })) seen.push("空の表示");
        });
        observer.observe(document.body, { childList: true, subtree: true });
        await user.click(screen.getByRole("checkbox", { name: "すべての行を選択" }));
        await user.click(within(screen.getByRole("region", { name: "選択中の項目の操作" })).getByRole("button", { name: "削除" }));
        await screen.findByText("20件の申請を削除しました");
        await waitForLoaded();
        observer.disconnect();
        expect(seen).toEqual([]);
        expect(bodyRowCount()).toBe(20);
    });

    it("削除にも、そのあとの読み込み直しにも失敗したら、消した行を元の位置に戻す", async () => {
        const { user } = await renderList();
        const before = rowHeaders();
        await user.click(screen.getByRole("checkbox", { name: "すべての行を選択" }));
        setMockOptions({ fail: true, slow: false });
        await user.click(within(screen.getByRole("region", { name: "選択中の項目の操作" })).getByRole("button", { name: "削除" }));
        expect(await screen.findByText("20件の申請を削除できませんでした")).toBeInTheDocument();
        expect(await screen.findByText(/前に読み込んだ内容を表示しています/)).toBeInTheDocument();
        expect(rowHeaders()).toEqual(before);
        expect(screen.getByText(`全${APPLICATIONS.length}件中1〜20件`)).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: `${before[3]}の操作` }));
        await user.click(screen.getByRole("menuitem", { name: "削除" }));
        expect(await screen.findByText(`${before[3]}を削除できませんでした`)).toBeInTheDocument();
        expect(rowHeaders()).toEqual(before);
    });

    it("条件を変えたあとの読み込みに失敗したら、前の内容を表示しているとは言わず、表を出さない", async () => {
        const { user } = await renderList();
        setMockOptions({ fail: true, slow: false });
        await search(user, "R08");
        expect(await screen.findByRole("heading", { name: "申請の一覧を読み込めませんでした" })).toBeInTheDocument();
        expect(screen.queryByText(/前に読み込んだ内容を表示しています/)).not.toBeInTheDocument();
        expect(screen.queryByRole("table")).not.toBeInTheDocument();
        setMockOptions({ fail: false, slow: false });
        await user.click(screen.getByRole("button", { name: "再読み込み" }));
        expect(await screen.findByRole("table")).toBeInTheDocument();
    });
});
