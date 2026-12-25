import { normalizeHyphens } from "./hyphen";

/**
 * 検索の語と、探す先の文字を同じ形にそろえる（部分一致で比べる前に、両方に使う）。
 * 全角英数字を半角に寄せ、大文字小文字を区別しない（受付番号を日本語入力のまま打っても見つかるように）。
 */
export function normalizeSearchText(text: string): string {
    return normalizeHyphens(text)
        .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
        .toLocaleLowerCase()
        .trim();
}
