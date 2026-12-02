import { useId, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

// 進み具合を示す棒（DADS プログレスインジケーターの「確定」の形。終わりの分からない読み込みは Spinner を使う）。
// 目標に対する達成の度合い、手続きの進み具合、容量の使用量など、全体のうちどこまで進んだかを示す。
//   - role="progressbar" に aria-valuemin / max / now を付け、ラベルを aria-labelledby で結ぶ。
//     値の読み上げは valueText（例: "768件（目標1,200件）"）があればそれを、なければ割合を使う。
//   - 値は色の面だけに頼らず、ラベルの右に文字でも示す（showValue。既定 true）。
//   - 棒の外枠は border（白に対して 3:1）で示し、全体の長さが分かるようにする。中の色は tone で選ぶ。
//   - 強制カラーモードでは背景色が消えるため、塗りを data-forced-fill で CanvasText に描き直す（index.css）。

export type ProgressTone = "primary" | "success" | "warning" | "error";

export type ProgressBarProps = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
    /** 何の進み具合か（例: "今月の受付件数"）。読み上げの名前にもなる。 */
    label: ReactNode;
    value: number;
    /** 全体の量（既定 100）。 */
    max?: number;
    /** 表示と読み上げに使う値の文言（例: "768件／1,200件"）。省略すると割合（"64%"）にする。 */
    valueText?: string;
    /** ラベルの右に値を文字で出す（既定 true）。 */
    showValue?: boolean;
    /** 補足（時点、目標の決め方など）。棒の下に出し、aria-describedby で結ぶ。 */
    description?: ReactNode;
    tone?: ProgressTone;
};

const TONE: Record<ProgressTone, string> = {
    primary: "bg-primary",
    success: "bg-success",
    warning: "bg-warning",
    error: "bg-error",
};

/** 割合（0〜100、整数）。max が 0 以下のときは 0。範囲の外の値は端にそろえる。 */
export function progressPercent(value: number, max: number): number {
    if (!(max > 0) || !Number.isFinite(value)) return 0;
    return Math.round((Math.min(Math.max(value, 0), max) / max) * 100);
}

export function ProgressBar({
    label,
    value,
    max = 100,
    valueText,
    showValue = true,
    description,
    tone = "primary",
    className,
    ...props
}: ProgressBarProps) {
    const labelId = useId();
    const descriptionId = useId();
    const percent = progressPercent(value, max);
    const text = valueText ?? `${percent}%`;
    const clamped = Math.min(Math.max(Number.isFinite(value) ? value : 0, 0), max > 0 ? max : 0);

    return (
        <div className={cn("flex min-w-0 flex-col gap-2", className)} {...props}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <span id={labelId} className="min-w-0 break-words text-body-bold text-text-strong">
                    {label}
                </span>
                {showValue && (
                    // 読み上げは progressbar の aria-valuetext で行うため、ここは重ねて読ませない
                    <span aria-hidden="true" className="text-body text-text nums">
                        {text}
                    </span>
                )}
            </div>
            <div
                role="progressbar"
                aria-labelledby={labelId}
                aria-describedby={description ? descriptionId : undefined}
                aria-valuemin={0}
                aria-valuemax={max > 0 ? max : 0}
                aria-valuenow={clamped}
                aria-valuetext={text}
                className="h-3 overflow-hidden rounded-full border border-border bg-surface"
            >
                <div data-forced-fill className={cn("h-full rounded-full", TONE[tone])} style={{ width: `${percent}%` }} />
            </div>
            {description && (
                <p id={descriptionId} className="m-0 text-16 leading-body tracking-2 text-text-muted">
                    {description}
                </p>
            )}
        </div>
    );
}
