import { useId, useState, type HTMLAttributes, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { Icon } from "./Icon";

// DADS アコーディオン（https://design.digital.go.jp/dads/components/accordion/）。
// 見出しの付いたひとまとまりの内容を縦に並べ、見出しを押して開閉する（よくある質問、設定の説明、手続きの条件など）。
// 本文の途中の短い補足には Disclosure を使う。
//   - APG「Accordion」に従い、見出し要素（h2〜h6）の中に button を置き、aria-expanded と aria-controls で開閉する。
//     見出しの構造が残るので、スクリーンリーダーの見出しジャンプで項目を拾える。
//   - 項目は互いに独立して開閉する（既定）。同時に 1 つだけ開くときは multiple={false} にする。
//     DADS は利用者が複数を見比べられるよう独立した開閉を推奨しているため、1 つだけにするのは項目が長いときに限る。
//   - 開閉の印は見出しの左の円の中の矢印（下向き → 開くと上向き）。印は装飾なので読み上げない。
//   - 円（32px）は、見出しが折り返しても 1 行目の中央にそろえる（docs/decisions.md D-21。見出しの文字を 4px 下げる）。
//   - 項目の区切りは上下の線（border: 白に対して 3:1）。中身は見出しの文字の位置にそろえる。
//   - 閉じた中身は hidden にする（Tab で止まらず、読み上げもしない）。

export type AccordionItem = {
    /** 項目を識別する値（defaultOpen と onOpenChange で使う）。 */
    id: string;
    title: ReactNode;
    content: ReactNode;
};

export type AccordionProps = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
    items: AccordionItem[];
    /** 見出しのレベル（ページの見出しの構造に合わせる。既定 h3）。 */
    headingLevel?: 2 | 3 | 4 | 5 | 6;
    /** 複数の項目を同時に開けるか（既定 true）。 */
    multiple?: boolean;
    /** 最初に開いておく項目の id。 */
    defaultOpen?: string[];
    /** 開いている項目の id が変わったときに呼ばれる。 */
    onOpenChange?: (openIds: string[]) => void;
};

export function Accordion({ items, headingLevel = 3, multiple = true, defaultOpen = [], onOpenChange, className, ...props }: AccordionProps) {
    const [openIds, setOpenIds] = useState<string[]>(() => (multiple ? defaultOpen : defaultOpen.slice(0, 1)));
    const baseId = useId();
    const Heading = `h${headingLevel}` as const;

    const toggle = (id: string) => {
        const isOpen = openIds.includes(id);
        const next = isOpen ? openIds.filter((v) => v !== id) : multiple ? [...openIds, id] : [id];
        setOpenIds(next);
        onOpenChange?.(next);
    };

    return (
        <div className={cn("flex min-w-0 flex-col border-t border-border", className)} {...props}>
            {items.map((item, index) => {
                const open = openIds.includes(item.id);
                const buttonId = `${baseId}-button-${index}`;
                const panelId = `${baseId}-panel-${index}`;
                return (
                    <div key={item.id} className="border-b border-border">
                        <Heading className="m-0">
                            <button
                                type="button"
                                id={buttonId}
                                aria-expanded={open}
                                aria-controls={panelId}
                                onClick={() => toggle(item.id)}
                                className="group flex min-h-target w-full items-start gap-3 py-4 pr-2 text-left text-body-bold text-text-strong hover:bg-surface-hover focus-visible:focus-ring"
                            >
                                <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-current text-primary">
                                    <Icon icon={ChevronDown} size="sm" className={cn("transition-transform", open && "rotate-180")} />
                                </span>
                                <span className="min-w-0 flex-1 break-words pt-1 group-hover:underline group-hover:underline-offset-3">{item.title}</span>
                            </button>
                        </Heading>
                        <div id={panelId} hidden={!open} className="min-w-0 pr-2 pb-4 pl-11 text-body text-text">
                            {item.content}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
