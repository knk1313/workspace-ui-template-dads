import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/test/axe";
import { FormField } from "./FormField";
import { Input } from "./Input";

describe("Input + FormField", () => {
    it("ラベルとfor/idで関連付き、入力できる", async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(
            <FormField label="氏名">
                <Input onChange={onChange} />
            </FormField>,
        );
        const input = screen.getByRole("textbox", { name: "氏名" });
        await user.type(input, "山田");
        expect(onChange).toHaveBeenCalled();
        expect(input).toHaveValue("山田");
    });

    it("要否ラベル・サポートテキスト・エラーテキストを表示し、aria-describedbyとaria-invalidを付ける", () => {
        render(
            <FormField label="メールアドレス" requirement="required" supportText="半角で入力してください" errorText="メールアドレスを入力してください">
                <Input type="email" />
            </FormField>,
        );
        const input = screen.getByRole("textbox", { name: /メールアドレス/ });
        expect(screen.getByText("※必須")).toBeInTheDocument();
        expect(input).toHaveAccessibleDescription("半角で入力してください ＊メールアドレスを入力してください");
        expect(input).toHaveAttribute("aria-invalid", "true");
        expect(input).toHaveAttribute("aria-required", "true");
        expect(input).toHaveClass("aria-invalid:border-error");
    });

    it("エラーテキストにaria-liveやrole=alertを付けない", () => {
        render(
            <FormField label="氏名" errorText="＊氏名を入力してください">
                <Input />
            </FormField>,
        );
        const error = screen.getByText("＊氏名を入力してください");
        expect(error).not.toHaveAttribute("aria-live");
        expect(error).not.toHaveAttribute("role");
    });

    it("sizeに応じた高さクラスになる", () => {
        const { rerender } = render(
            <FormField label="A" size="sm">
                <Input />
            </FormField>,
        );
        expect(screen.getByRole("textbox")).toHaveClass("h-control-sm");
        rerender(
            <FormField label="A" size="lg">
                <Input />
            </FormField>,
        );
        expect(screen.getByRole("textbox")).toHaveClass("h-control-lg");
        rerender(<Input size="md" aria-label="単体" />);
        expect(screen.getByRole("textbox")).toHaveClass("h-control-md", "w-full");
    });

    it("fieldsetとして描画するとlegendがグループ名になる", () => {
        render(
            <FormField label="連絡方法" as="fieldset" supportText="いずれかを選んでください">
                <label>
                    <input type="checkbox" />メール
                </label>
            </FormField>,
        );
        expect(screen.getByRole("group", { name: /連絡方法/ })).toHaveAccessibleDescription("いずれかを選んでください");
    });

    it("prefixとsuffixを入力欄の外に置き、説明の先頭として読ませる", () => {
        render(
            <>
                <FormField label="申請額" supportText="円単位の数字で入力してください" errorText="＊申請額を入力してください">
                    <Input suffix="円" block={false} className="w-80" />
                </FormField>
                <FormField label="ウェブサイト">
                    <Input prefix="https://" />
                </FormField>
            </>,
        );
        const amount = screen.getByRole("textbox", { name: "申請額" });
        expect(amount).toHaveAccessibleDescription("円 円単位の数字で入力してください ＊申請額を入力してください");
        expect(amount).toHaveClass("w-80", "min-w-0");
        expect(amount).not.toHaveClass("w-full");
        // 単位は入力欄の外（兄弟要素）で、入力欄のあとに並ぶ
        const unit = screen.getByText("円");
        expect(amount.parentElement).toContainElement(unit);
        expect(amount.compareDocumentPosition(unit) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

        const site = screen.getByRole("textbox", { name: "ウェブサイト" });
        expect(site).toHaveAccessibleDescription("https://");
        expect(site).toHaveClass("w-full");
        expect(site.compareDocumentPosition(screen.getByText("https://")) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    });

    it("prefixもsuffixもなければ、入力欄を包む要素を作らない", () => {
        const { container } = render(<Input aria-label="単体" />);
        expect(container.firstElementChild?.tagName).toBe("INPUT");
    });

    it("アクセシビリティ違反がない", async () => {
        const { container } = render(
            <div>
                <FormField label="氏名" requirement="required" supportText="全角で入力" errorText="氏名を入力してください">
                    <Input />
                </FormField>
                <FormField label="任意項目" requirement="optional" direction="horizontal">
                    <Input />
                </FormField>
                <FormField label="申請額" supportText="円単位の数字で入力してください">
                    <Input suffix="円" inputMode="numeric" />
                </FormField>
            </div>,
        );
        await expectNoA11yViolations(container);
    });
});
