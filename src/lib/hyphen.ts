// 日本語入力で打った「ハイフンのつもりの文字」を、半角のハイフンにそろえる。見た目はほぼ同じでも、環境や変換のしかたで別の文字になる。
//   － 全角ハイフンマイナス（U+FF0D。Windows の日本語入力など）/ − マイナス記号（U+2212。macOS の日本語入力など）
//   ‐ ハイフン（U+2010）/ ‑ 改行しないハイフン（U+2011）/ – 半角幅のダッシュ（U+2013）/ ー 長音記号（U+30FC。ひらがな入力のまま打ったとき）
const HYPHEN_LIKE = /[\uFF0D\u2212\u2010\u2011\u2013\u30FC]/g;

export function normalizeHyphens(text: string): string {
    return text.replace(HYPHEN_LIKE, "-");
}
