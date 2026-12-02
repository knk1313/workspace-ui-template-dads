import { useId, useState, type HTMLAttributes, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { Icon } from "./Icon";

// DADS ディスクロージャー（https://design.digital.go.jp/dads/components/disclosure/）。
// 補足の説明や詳しい条件など、読まなくても操作を進められる情報を、押すと開く形で隠しておく。
// 見出しの構造を持つ「ひとまとまりの内容」を並べて開閉するときは Accordion を使う。
//   - APG「Disclosure (Show/Hide)」に従い、button + aria-expanded + aria-controls で開閉する。
//   - ボタンはリンクテキストと同じ色と下線にする（ページを移らない操作だが、本文の中に置く控えめな操作のため）。
//   - 開閉の印は文字の左の矢印（右向き → 開くと下向き）。印は装飾なので読み上げない（状態は aria-expanded で伝わる）。
//   - 印は折り返しても文字の 1 行目の中央にそろえる（docs/decisions.md D-21。行の高さ 24px、印 20px）。
//   - 開いた中身は印の幅だけ字下げし、見出しの文字とそろえる。
//   - 閉じた中身は hidden にする（Tab で止まらず、読み上げもしない）。

export type DisclosureProps = Omit<HTMLAttributes<HTMLDivElement>, "title" | "onToggle"> & {
    /** 開閉のボタンの文言（例: "入力の例を見る"）。 */
    summary: ReactNode;
    children: ReactNode;
    /** 最初から開いておく（制御しない場合）。 */
    defaultOpen?: boolean;
    /** 開閉を親で制御するときの状態。onOpenChange と組で渡す。 */
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
};

export function Disclosure({ summary, children, defaultOpen = false, open: openProp, onOpenChange, className, ...props }: DisclosureProps) {
    const [openState, setOpenState] = useState(defaultOpen);
    const open = openProp ?? openState;
    const panelId = useId();

    const toggle = () => {
        const next = !open;
        if (openProp === undefined) setOpenState(next);
        onOpenChange?.(next);
    };

    return (
        <div className={cn("flex min-w-0 flex-col items-start", className)} {...props}>
            <button
                type="button"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={toggle}
                className="group inline-flex min-h-target max-w-full items-start gap-1 rounded-inline py-2 pr-1 text-left text-body text-link hover:text-link-hover active:text-link-active focus-visible:focus-ring-fill"
            >
                <Icon icon={ChevronRight} size="md" className={cn("mt-0.5 transition-transform", open && "rotate-90")} />
                <span className="min-w-0 break-words underline decoration-1 underline-offset-3 group-hover:underline-thick">{summary}</span>
            </button>
            <div id={panelId} hidden={!open} className="min-w-0 self-stretch pt-1 pb-2 pl-6 text-body text-text">
                {children}
            </div>
        </div>
    );
}
