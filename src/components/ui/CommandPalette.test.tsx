import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FileText, Settings } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/test/axe";
import { ModalDialog } from "./ModalDialog";
import { CommandPalette, useCommandPaletteShortcut, type CommandItem } from "./CommandPalette";

function makeItems(onSelect = vi.fn()): CommandItem[] {
    return [
        { id: "docs", label: "ドキュメント", group: "ページ", icon: FileText, onSelect: () => onSelect("docs") },
        { id: "settings", label: "設定", group: "ページ", icon: Settings, keywords: ["settings"], onSelect: () => onSelect("settings") },
        { id: "new", label: "申請を新規作成", group: "操作", onSelect: () => onSelect("new") },
    ];
}

function Harness({ items }: { items: CommandItem[] }) {
    const [open, setOpen] = useState(false);
    useCommandPaletteShortcut(() => setOpen(true));
    return (
        <>
            <button type="button" onClick={() => setOpen(true)}>
                検索
            </button>
            <CommandPalette open={open} onClose={() => setOpen(false)} items={items} />
        </>
    );
}

describe("CommandPalette", () => {
    it("閉じているときは描画しない", () => {
        render(<CommandPalette open={false} onClose={() => {}} items={makeItems()} />);
        expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("dialog + combobox + listbox / group / optionの構造を持つ", () => {
        render(<CommandPalette open onClose={() => {}} items={makeItems()} />);
        expect(screen.getByRole("dialog", { name: "コマンドパレット" })).toHaveAttribute("aria-modal", "true");
        const input = screen.getByRole("combobox", { name: "ページやコマンドを検索" });
        expect(input).toHaveFocus();
        expect(input).not.toHaveAttribute("placeholder");
        const listbox = screen.getByRole("listbox");
        expect(input).toHaveAttribute("aria-controls", listbox.id);
        expect(screen.getByRole("group", { name: "ページ" })).toBeInTheDocument();
        expect(screen.getByRole("group", { name: "操作" })).toBeInTheDocument();
        expect(screen.getAllByRole("option")).toHaveLength(3);
        expect(input).toHaveAttribute("aria-activedescendant", screen.getAllByRole("option")[0].id);
    });

    it("入力で絞り込み（keywordsも対象）、該当なしのメッセージを出す", async () => {
        const user = userEvent.setup();
        render(<CommandPalette open onClose={() => {}} items={makeItems()} />);
        const input = screen.getByRole("combobox");
        await user.type(input, "settings");
        expect(screen.getAllByRole("option")).toHaveLength(1);
        expect(screen.getByRole("option")).toHaveTextContent("設定");
        await user.clear(input);
        await user.type(input, "存在しない");
        expect(screen.queryByRole("option")).toBeNull();
        expect(screen.getByRole("status")).toHaveTextContent("一致する画面と申請はありません。別の言葉で検索してください。");
        // 0 件でも listbox は残し、入力欄の aria-controls の参照先を保つ
        expect(document.getElementById(input.getAttribute("aria-controls")!)).toHaveAttribute("role", "listbox");
    });

    it("全角の英数字と、日本語入力のまま打ったハイフンでも、申請一覧の検索と同じように見つかる", async () => {
        const user = userEvent.setup();
        const items = [...makeItems(), { id: "app", label: "R08-001060「公園の使用許可」", group: "申請", onSelect: () => {} }];
        render(<CommandPalette open onClose={() => {}} items={items} />);
        const input = screen.getByRole("combobox");
        for (const query of ["Ｒ０８－００１０６０", "Ｒ０８\u2212００１０６０", "ｒ０８ー００１０６０"]) {
            await user.clear(input);
            await user.type(input, query);
            expect(screen.getByRole("option")).toHaveTextContent("R08-001060");
        }
        // 長音記号を含む言葉も、これまでどおり見つかる
        await user.clear(input);
        await user.type(input, "ドキュメント");
        expect(screen.getByRole("option")).toHaveTextContent("ドキュメント");
    });

    it("↓ ↑ で候補を移動し、Enterで実行して閉じる", async () => {
        const user = userEvent.setup();
        const onSelect = vi.fn();
        const onClose = vi.fn();
        render(<CommandPalette open onClose={onClose} items={makeItems(onSelect)} />);
        const input = screen.getByRole("combobox");
        const options = screen.getAllByRole("option");
        await user.keyboard("{ArrowDown}");
        expect(input).toHaveAttribute("aria-activedescendant", options[1].id);
        expect(options[1]).toHaveAttribute("aria-selected", "true");
        await user.keyboard("{ArrowUp}{ArrowUp}");
        expect(input).toHaveAttribute("aria-activedescendant", options[2].id);
        await user.keyboard("{Enter}");
        expect(onSelect).toHaveBeenCalledWith("new");
        expect(onClose).toHaveBeenCalled();
    });

    it("日本語入力の変換を確定するEnterでは実行せず、変換をやめるEscでは閉じない", async () => {
        const user = userEvent.setup();
        const onSelect = vi.fn();
        const onClose = vi.fn();
        render(<CommandPalette open onClose={onClose} items={makeItems(onSelect)} />);
        const input = screen.getByRole("combobox");
        await user.type(input, "申請");
        fireEvent.keyDown(input, { key: "Enter", isComposing: true, keyCode: 229 });
        fireEvent.keyDown(input, { key: "Escape", isComposing: true, keyCode: 229 });
        expect(onSelect).not.toHaveBeenCalled();
        expect(onClose).not.toHaveBeenCalled();
        await user.keyboard("{Enter}");
        expect(onSelect).toHaveBeenCalledWith("new");
    });

    it("クリックで実行できる", async () => {
        const user = userEvent.setup();
        const onSelect = vi.fn();
        render(<CommandPalette open onClose={() => {}} items={makeItems(onSelect)} />);
        await user.click(screen.getByRole("option", { name: "設定" }));
        expect(onSelect).toHaveBeenCalledWith("settings");
    });

    it("Ctrl+Kで開き、Escで閉じてフォーカスを戻す", async () => {
        const user = userEvent.setup();
        render(<Harness items={makeItems()} />);
        const trigger = screen.getByRole("button", { name: "検索" });
        trigger.focus();
        await user.keyboard("{Control>}k{/Control}");
        expect(screen.getByRole("dialog")).toBeInTheDocument();
        expect(screen.getByRole("combobox")).toHaveFocus();
        await user.keyboard("{Escape}");
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(trigger).toHaveFocus();
    });

    it("Meta+Kでも開き、Tabはダイアログ内に閉じ込める", async () => {
        const user = userEvent.setup();
        render(<Harness items={makeItems()} />);
        await user.keyboard("{Meta>}k{/Meta}");
        const input = screen.getByRole("combobox");
        expect(input).toHaveFocus();
        // 閉じるボタンと入力欄の間を巡回し、ダイアログの外へは出ない
        await user.tab({ shift: true });
        expect(screen.getByRole("button", { name: "閉じる" })).toHaveFocus();
        await user.tab({ shift: true });
        expect(input).toHaveFocus();
        await user.tab();
        expect(screen.getByRole("button", { name: "閉じる" })).toHaveFocus();
    });

    it("閉じるボタンで閉じる（Escを押せないタッチ操作のスクリーンリーダーのため）", async () => {
        const user = userEvent.setup();
        render(<Harness items={makeItems()} />);
        await user.keyboard("{Control>}k{/Control}");
        await user.click(screen.getByRole("button", { name: "閉じる" }));
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("ほかのモーダルが開いている間は、ショートカットで開かない", async () => {
        const user = userEvent.setup();
        render(
            <>
                <ModalDialog open onClose={() => {}} title="確認">
                    本文
                </ModalDialog>
                <Harness items={makeItems()} />
            </>,
        );
        await user.keyboard("{Control>}k{/Control}");
        expect(screen.queryByRole("dialog", { name: "コマンドパレット" })).not.toBeInTheDocument();
    });

    it("アクセシビリティ違反がない", async () => {
        const { baseElement } = render(<CommandPalette open onClose={() => {}} items={makeItems()} />);
        await expectNoA11yViolations(baseElement);
    });
});
