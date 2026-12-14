import { act, screen, waitFor, within } from "@testing-library/react";
import { approveApplication, createApplication } from "@/api/applications";
import { describe, expect, it, vi } from "vitest";
import { APPLICATIONS } from "@/mocks/applications";
import { expectNoA11yViolations } from "@/test/axe";
import { renderApp } from "@/test/renderApp";

const reviewing = APPLICATIONS.find((a) => a.status === "reviewing" && a.attachments.length > 1)!;
const returned = APPLICATIONS.find((a) => a.status === "returned")!;

/** 詳細画面を開き、読み込みが終わる（ページ見出しが出る）まで待つ。 */
async function renderDetail(path: string) {
    const result = renderApp(path);
    await screen.findByRole("heading", { level: 1 });
    return result;
}

describe("ApplicationDetailPage", () => {
    it("件名・パンくず・状態・申請内容を表示する", async () => {
        await renderDetail(`/applications/${reviewing.id}`);
        expect(screen.getByRole("heading", { level: 1, name: reviewing.title })).toBeInTheDocument();
        const breadcrumb = screen.getByRole("navigation", { name: "パンくずリスト" });
        expect(within(breadcrumb).getByRole("link", { name: "申請一覧" })).toHaveAttribute("href", "/applications");
        expect(within(breadcrumb).getByText(reviewing.number)).toHaveAttribute("aria-current", "page");
        expect(screen.getAllByText("審査中").length).toBeGreaterThan(0);
        expect(screen.getByRole("link", { name: "編集" })).toHaveAttribute("href", `/applications/${reviewing.id}/edit`);

        const panel = screen.getByRole("tabpanel", { name: "概要" });
        expect(within(panel).getByText("申請者")).toBeInTheDocument();
        expect(within(panel).getByRole("heading", { name: "担当者" })).toBeInTheDocument();
        expect(within(panel).getByRole("heading", { name: "関連する申請" })).toBeInTheDocument();
    });

    it("矢印キーでタブを切り替えられる", async () => {
        const { user } = await renderDetail(`/applications/${reviewing.id}`);
        await user.click(screen.getByRole("tab", { name: "概要" }));
        await user.keyboard("{ArrowRight}");
        const attachmentsTab = screen.getByRole("tab", { name: /^添付ファイル/ });
        expect(attachmentsTab).toHaveAttribute("aria-selected", "true");
        expect(attachmentsTab).toHaveFocus();
        const panel = screen.getByRole("tabpanel", { name: /^添付ファイル/ });
        expect(within(panel).getByRole("button", { name: `${reviewing.attachments[0].name}をダウンロード` })).toBeInTheDocument();

        await user.keyboard("{ArrowRight}");
        expect(screen.getByRole("tab", { name: "履歴" })).toHaveAttribute("aria-selected", "true");
        expect(within(screen.getByRole("tabpanel", { name: "履歴" })).getByRole("heading", { name: "処理の経過" })).toBeInTheDocument();
    });

    it("承認すると確認のあとに状態が変わり、成功のバナーを表示する", async () => {
        const { user } = await renderDetail(`/applications/${reviewing.id}`);
        await user.click(screen.getByRole("button", { name: "承認する" }));
        const dialog = screen.getByRole("dialog", { name: "この申請を承認する" });
        await user.click(within(dialog).getByRole("button", { name: "承認する" }));

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(screen.getByRole("heading", { name: "申請を承認しました" })).toBeInTheDocument();
        expect(screen.getByText(`${reviewing.number}を承認しました`)).toBeInTheDocument();
        // 決定済みになったので承認ボタンは出さない
        expect(screen.queryByRole("button", { name: "承認する" })).not.toBeInTheDocument();
        // ボタンが消えたので、フォーカスは結果のバナーの見出しへ移す
        await waitFor(() => expect(screen.getByRole("heading", { name: "申請を承認しました" })).toHaveFocus());
    });

    it("ブラウザーのタブの名前を、申請の件名にする。画面を移ると変わる", async () => {
        const { router } = await renderDetail(`/applications/${reviewing.id}`);
        await waitFor(() => expect(document.title).toBe(`${reviewing.title} | 申請管理システム`));
        await act(() => router.navigate("/applications"));
        await waitFor(() => expect(document.title).toBe("申請一覧 | 申請管理システム"));
    });

    it("同じ名前の添付ファイルが2つあっても、両方を表示する", async () => {
        const created = await createApplication({
            title: "同じ名前の添付",
            category: "other",
            amount: 0,
            applicant: "山田 太郎",
            organization: "個人",
            email: "yamada@example.jp",
            phone: "",
            desiredDate: "2099-12-01",
            assignee: "",
            priority: false,
            attachments: [
                { name: "scan.pdf", size: 1024 },
                { name: "scan.pdf", size: 2048 },
            ],
        });
        const spy = vi.spyOn(console, "error").mockImplementation(() => {});
        const { user } = await renderDetail(`/applications/${created.id}`);
        await user.click(screen.getByRole("tab", { name: /^添付ファイル/ }));
        expect(screen.getAllByRole("button", { name: "scan.pdfをダウンロード" })).toHaveLength(2);
        // key が重なると React が警告を出す
        expect(spy.mock.calls.some((args) => String(args[0]).includes("same key"))).toBe(false);
        spy.mockRestore();
    });

    it("承認済みの申請をもう一度承認しようとすると、APIが断る", async () => {
        await approveApplication(reviewing.id);
        await expect(approveApplication(reviewing.id)).rejects.toThrow(/すでに承認された/);
    });

    it("差戻しダイアログ：開くと見出しにフォーカスし、未入力で送るとエラー、Escで閉じてトリガーへ戻る", async () => {
        const { user } = await renderDetail(`/applications/${reviewing.id}`);
        const trigger = screen.getByRole("button", { name: "その他の操作" });
        await user.click(trigger);
        await user.click(screen.getByRole("menuitem", { name: "差し戻す" }));

        const dialog = screen.getByRole("dialog", { name: "申請を差し戻す" });
        expect(within(dialog).getByRole("heading", { name: "申請を差し戻す" })).toHaveFocus();

        await user.click(within(dialog).getByRole("button", { name: "差し戻す" }));
        expect(within(dialog).getByText("＊差戻しの理由を入力してください")).toBeInTheDocument();
        const textarea = within(dialog).getByRole("textbox", { name: /差戻しの理由/ });
        expect(textarea).toHaveAttribute("aria-invalid", "true");
        expect(textarea).toHaveFocus();

        await user.keyboard("{Escape}");
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(trigger).toHaveFocus();
    });

    it("理由を入力して差し戻すと、差戻しのバナーに理由を表示する", async () => {
        const { user } = await renderDetail(`/applications/${reviewing.id}`);
        await user.click(screen.getByRole("button", { name: "その他の操作" }));
        await user.click(screen.getByRole("menuitem", { name: "差し戻す" }));
        const dialog = screen.getByRole("dialog", { name: "申請を差し戻す" });
        await user.type(within(dialog).getByRole("textbox", { name: /差戻しの理由/ }), "添付書類の押印が不足しています。");
        await user.click(within(dialog).getByRole("button", { name: "差し戻す" }));

        expect(screen.getByRole("heading", { name: "この申請は差し戻されています" })).toBeInTheDocument();
        expect(screen.getByText("添付書類の押印が不足しています。")).toBeInTheDocument();
    });

    it("差戻し中の申請は警告のバナーを表示する", async () => {
        await renderDetail(`/applications/${returned.id}`);
        expect(screen.getByRole("heading", { name: "この申請は差し戻されています" })).toBeInTheDocument();
    });

    it("存在しないidでは404を表示する", async () => {
        const { user } = await renderDetail("/applications/app-999");
        expect(screen.getByText("404")).toBeInTheDocument();
        expect(screen.getByRole("heading", { level: 1, name: "申請が見つかりません" })).toBeInTheDocument();
        await user.click(screen.getByRole("link", { name: "申請一覧へ戻る" }));
        expect(screen.getByRole("heading", { level: 1, name: "申請一覧" })).toBeInTheDocument();
    });

    it("アクセシビリティ違反がない", async () => {
        const { container, user } = await renderDetail(`/applications/${returned.id}`);
        await expectNoA11yViolations(container);
        await user.click(screen.getByRole("tab", { name: "履歴" }));
        await expectNoA11yViolations(container);
        await user.click(screen.getByRole("tab", { name: /^添付ファイル/ }));
        await expectNoA11yViolations(container);
    });
});
