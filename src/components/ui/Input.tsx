import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from "react";
import { cn } from "@/lib/cn";
import { useFormField, type FieldSize } from "./FormField";

// DADS インプットテキスト（HTML 版 input-text.css）。
// 高さ sm 40 / md 48 / lg 56、枠線 1px gray-600（hover で黒、エラーで error）、角丸 8px、パディング 12px 16px。
// 項目ラベル・サポートテキスト・エラーテキストは FormField が担当し、id / aria-describedby / aria-invalid を受け取る。
// プレースホルダー・disabled・readonly・maxlength は原則使わない（DADS の規定）。
// 単位や決まった前置き（「円」「件」「https://」など）は prefix / suffix で入力欄の枠の外に文字で置く。
//   - 枠の中に置くと入力した文字と見分けにくく、プレースホルダーと取り違えやすいため、枠の外に本文の色で置く。
//   - 読み上げでは、項目のラベルのすぐあとに、説明（aria-describedby）の先頭として前置き・単位を読む。

export const INPUT_CLASS =
    "box-border max-w-full rounded-input border border-border-strong bg-surface px-4 py-3 text-16 leading-none tracking-2 text-text-strong hover:border-border-emphasis focus-visible:focus-ring aria-invalid:border-error aria-invalid:hover:border-error-hover disabled:border-border-disabled disabled:bg-disabled-surface disabled:text-text-disabled disabled:hover:border-border-disabled read-only:border-dashed";

export const CONTROL_HEIGHT: Record<FieldSize, string> = {
    sm: "h-control-sm",
    md: "h-control-md",
    lg: "h-control-lg",
};

export type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "prefix"> & {
    size?: FieldSize;
    /** 入力欄の前に置く文字（例: "https://"）。 */
    prefix?: ReactNode;
    /** 入力欄のあとに置く単位などの文字（例: "円"）。 */
    suffix?: ReactNode;
    /** 入力内容に相応しい幅にするときは false にして className で幅を指定する。既定は親の幅いっぱい。 */
    block?: boolean;
    invalid?: boolean;
    ref?: Ref<HTMLInputElement>;
};

export function Input({ size, block = true, invalid, prefix, suffix, className, id, required, ...props }: InputProps) {
    const field = useFormField();
    const affixId = useId();
    const resolvedSize = size ?? field?.size ?? "md";
    const isInvalid = invalid ?? field?.invalid ?? false;
    const hasAffix = prefix != null || suffix != null;
    const prefixId = prefix != null ? `${affixId}-prefix` : null;
    const suffixId = suffix != null ? `${affixId}-suffix` : null;
    const describedBy = [prefixId, suffixId, props["aria-describedby"] ?? field?.describedBy].filter(Boolean).join(" ") || undefined;
    const input = (
        <input
            id={id ?? (field && !field.group ? field.id : undefined)}
            aria-invalid={isInvalid || undefined}
            aria-required={required ?? field?.required ? true : undefined}
            className={cn(INPUT_CLASS, CONTROL_HEIGHT[resolvedSize], block ? "w-full" : "", hasAffix && "min-w-0", className)}
            {...props}
            aria-describedby={describedBy}
        />
    );
    if (!hasAffix) return input;
    return (
        // 並びは行いっぱいに取り、入力欄の幅は block / className で決める（単位は入力欄のすぐ右に付く）
        <div className="flex w-full max-w-full items-center gap-2">
            {prefix != null && (
                <span id={prefixId ?? undefined} className="shrink-0 text-body text-text">
                    {prefix}
                </span>
            )}
            {input}
            {suffix != null && (
                <span id={suffixId ?? undefined} className="shrink-0 text-body text-text">
                    {suffix}
                </span>
            )}
        </div>
    );
}
