import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/test/axe";
import { Disclosure } from "./Disclosure";

describe("Disclosure", () => {
    it("閉じた状態で始まり、押すと開いて中身を見せる", async () => {
        const user = userEvent.setup();
        render(
            <Disclosure summary="入力の例を見る">
                <p>例: 2026-04-01</p>
            </Disclosure>,
        );
        const button = screen.getByRole("button", { name: "入力の例を見る" });
        expect(button).toHaveAttribute("aria-expanded", "false");
        const panel = document.getElementById(button.getAttribute("aria-controls") ?? "");
        expect(panel).not.toBeNull();
        expect(panel).not.toBeVisible();

        await user.click(button);
        expect(button).toHaveAttribute("aria-expanded", "true");
        expect(panel).toBeVisible();
        expect(panel).toHaveTextContent("例: 2026-04-01");

        await user.click(button);
        expect(button).toHaveAttribute("aria-expanded", "false");
        expect(panel).not.toBeVisible();
    });

    it("EnterとSpaceで開閉できる", async () => {
        const user = userEvent.setup();
        render(<Disclosure summary="詳しい条件">条件の説明</Disclosure>);
        await user.tab();
        const button = screen.getByRole("button", { name: "詳しい条件" });
        expect(button).toHaveFocus();
        await user.keyboard("{Enter}");
        expect(button).toHaveAttribute("aria-expanded", "true");
        await user.keyboard(" ");
        expect(button).toHaveAttribute("aria-expanded", "false");
    });

    it("閉じた中身のリンクにはTabで止まらない", async () => {
        const user = userEvent.setup();
        render(
            <>
                <Disclosure summary="参考">
                    <a href="/help">ヘルプ</a>
                </Disclosure>
                <button type="button">次</button>
            </>,
        );
        await user.tab();
        await user.tab();
        expect(screen.getByRole("button", { name: "次" })).toHaveFocus();
    });

    it("defaultOpenで開いた状態から始められる", () => {
        render(
            <Disclosure summary="補足" defaultOpen>
                補足の内容
            </Disclosure>,
        );
        expect(screen.getByRole("button", { name: "補足" })).toHaveAttribute("aria-expanded", "true");
        expect(screen.getByText("補足の内容")).toBeVisible();
    });

    it("openとonOpenChangeで親から制御できる", async () => {
        const user = userEvent.setup();
        const onOpenChange = vi.fn();
        function Controlled() {
            const [open, setOpen] = useState(false);
            return (
                <Disclosure
                    summary="制御"
                    open={open}
                    onOpenChange={(v) => {
                        onOpenChange(v);
                        setOpen(v);
                    }}
                >
                    中身
                </Disclosure>
            );
        }
        render(<Controlled />);
        await user.click(screen.getByRole("button", { name: "制御" }));
        expect(onOpenChange).toHaveBeenCalledWith(true);
        expect(screen.getByText("中身")).toBeVisible();
    });

    it("アクセシビリティ違反がない（閉じた状態、開いた状態）", async () => {
        const user = userEvent.setup();
        const { container } = render(
            <Disclosure summary="入力の例を見る">
                <p>例</p>
            </Disclosure>,
        );
        await expectNoA11yViolations(container);
        await user.click(screen.getByRole("button", { name: "入力の例を見る" }));
        await expectNoA11yViolations(container);
    });
});
