// 日本語入力（IME）の変換中のキー操作を見分ける。
// 変換を確定する Enter や、変換をやめる Esc は、IME への操作なので、部品の操作（候補の決定やダイアログを閉じる）に使わない。
// Safari は、変換を確定する Enter の keydown を変換が終わったあとに送り、isComposing が false になる。
// その keydown も keyCode は 229（IME が処理したキー）なので、両方を見る。
export function isImeKeyEvent(e: { isComposing: boolean; keyCode: number }): boolean {
    return e.isComposing || e.keyCode === 229;
}
