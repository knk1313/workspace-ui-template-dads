import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/test/axe";
import { Accordion, type AccordionItem } from "./Accordion";

const items: AccordionItem[] = [
    { id: "deadline", title: "申請の締め切りはいつですか", content: <p>毎月末日です。</p> },
    { id: "fee", title: "手数料はかかりますか", content: <p>かかりません。</p> },
    { id: "edit", title: "出したあとで直せますか", content: <p>受け付ける前なら直せます。</p> },
];

function panelOf(button: HTMLElement) {
    const panel = document.getElementById(button.getAttribute("aria-controls") ?? "");
    if (!panel) throw new Error("panel not found");
    return panel;
}

describe("Accordion", () => {
    it("見出しの中に開閉のボタンを置き、最初はすべて閉じている", () => {
        render(<Accordion items={items} />);
        const headings = screen.getAllByRole("heading", { level: 3 });
        expect(headings).toHaveLength(3);
        const button = screen.getByRole("button", { name: "申請の締め切りはいつですか" });
        expect(headings[0]).toContainElement(button);
        expect(button).toHaveAttribute("aria-expanded", "false");
        expect(panelOf(button)).not.toBeVisible();
    });

    it("headingLevelで見出しのレベルを変えられる", () => {
        render(<Accordion items={items} headingLevel={2} />);
        expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(3);
    });

    it("既定では項目ごとに独立して開閉する", async () => {
        const user = userEvent.setup();
        const onOpenChange = vi.fn();
        render(<Accordion items={items} onOpenChange={onOpenChange} />);
        const first = screen.getByRole("button", { name: "申請の締め切りはいつですか" });
        const second = screen.getByRole("button", { name: "手数料はかかりますか" });
        await user.click(first);
        await user.click(second);
        expect(first).toHaveAttribute("aria-expanded", "true");
        expect(second).toHaveAttribute("aria-expanded", "true");
        expect(panelOf(first)).toHaveTextContent("毎月末日です。");
        expect(onOpenChange).toHaveBeenLastCalledWith(["deadline", "fee"]);

        await user.click(first);
        expect(first).toHaveAttribute("aria-expanded", "false");
        expect(panelOf(first)).not.toBeVisible();
        expect(onOpenChange).toHaveBeenLastCalledWith(["fee"]);
    });

    it("multiple={false}では、開くとほかの項目を閉じる", async () => {
        const user = userEvent.setup();
        render(<Accordion items={items} multiple={false} defaultOpen={["deadline", "fee"]} />);
        const first = screen.getByRole("button", { name: "申請の締め切りはいつですか" });
        const third = screen.getByRole("button", { name: "出したあとで直せますか" });
        // 1つだけのときは、defaultOpenの先頭だけを開く
        expect(first).toHaveAttribute("aria-expanded", "true");
        expect(screen.getByRole("button", { name: "手数料はかかりますか" })).toHaveAttribute("aria-expanded", "false");
        await user.click(third);
        expect(third).toHaveAttribute("aria-expanded", "true");
        expect(first).toHaveAttribute("aria-expanded", "false");
    });

    it("Tabで見出しのボタンを順に移り、閉じた中身には止まらない", async () => {
        const user = userEvent.setup();
        render(
            <Accordion
                items={[
                    { id: "a", title: "項目A", content: <a href="/a">Aのリンク</a> },
                    { id: "b", title: "項目B", content: <p>B</p> },
                ]}
            />,
        );
        await user.tab();
        expect(screen.getByRole("button", { name: "項目A" })).toHaveFocus();
        await user.tab();
        expect(screen.getByRole("button", { name: "項目B" })).toHaveFocus();
        await user.keyboard("{Shift>}{Tab}{/Shift}");
        await user.keyboard("{Enter}");
        await user.tab();
        expect(screen.getByRole("link", { name: "Aのリンク" })).toHaveFocus();
    });

    it("アクセシビリティ違反がない（閉じた状態、開いた状態）", async () => {
        const user = userEvent.setup();
        const { container } = render(<Accordion items={items} />);
        await expectNoA11yViolations(container);
        await user.click(screen.getByRole("button", { name: "手数料はかかりますか" }));
        await expectNoA11yViolations(container);
    });
});
