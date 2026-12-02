import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoA11yViolations } from "@/test/axe";
import { ProgressBar, progressPercent } from "./ProgressBar";

describe("progressPercent", () => {
    it("割合を整数で返し、範囲の外は端にそろえる", () => {
        expect(progressPercent(768, 1200)).toBe(64);
        expect(progressPercent(1, 3)).toBe(33);
        expect(progressPercent(-5, 100)).toBe(0);
        expect(progressPercent(150, 100)).toBe(100);
        expect(progressPercent(10, 0)).toBe(0);
        expect(progressPercent(Number.NaN, 100)).toBe(0);
    });
});

describe("ProgressBar", () => {
    it("progressbarのロールに名前と値を付ける", () => {
        render(<ProgressBar label="今月の受付件数" value={768} max={1200} valueText="768件／1,200件" />);
        const bar = screen.getByRole("progressbar", { name: "今月の受付件数" });
        expect(bar).toHaveAttribute("aria-valuemin", "0");
        expect(bar).toHaveAttribute("aria-valuemax", "1200");
        expect(bar).toHaveAttribute("aria-valuenow", "768");
        expect(bar).toHaveAttribute("aria-valuetext", "768件／1,200件");
        expect(screen.getByText("768件／1,200件")).toHaveAttribute("aria-hidden", "true");
    });

    it("valueTextがなければ割合を表示と読み上げに使い、塗りの幅を割合にする", () => {
        render(<ProgressBar label="入力の進み具合" value={3} max={4} />);
        const bar = screen.getByRole("progressbar", { name: "入力の進み具合" });
        expect(bar).toHaveAttribute("aria-valuetext", "75%");
        expect(screen.getByText("75%")).toBeInTheDocument();
        const fill = bar.firstElementChild as HTMLElement;
        expect(fill.style.width).toBe("75%");
        expect(fill).toHaveClass("bg-primary");
        expect(fill).toHaveAttribute("data-forced-fill");
    });

    it("範囲の外の値は端にそろえる", () => {
        render(<ProgressBar label="容量" value={130} />);
        const bar = screen.getByRole("progressbar", { name: "容量" });
        expect(bar).toHaveAttribute("aria-valuenow", "100");
        expect((bar.firstElementChild as HTMLElement).style.width).toBe("100%");
    });

    it("showValue={false}で値の文字を出さず、toneで塗りの色を変える", () => {
        render(<ProgressBar label="容量" value={95} showValue={false} tone="error" />);
        expect(screen.queryByText("95%")).not.toBeInTheDocument();
        expect(screen.getByRole("progressbar").firstElementChild).toHaveClass("bg-error");
    });

    it("descriptionを補足として結び付ける", () => {
        render(<ProgressBar label="今月の受付件数" value={50} description="目標は前年同月の実績から決めています" />);
        expect(screen.getByRole("progressbar", { name: "今月の受付件数" })).toHaveAccessibleDescription("目標は前年同月の実績から決めています");
    });

    it("アクセシビリティ違反がない", async () => {
        const { container } = render(<ProgressBar label="今月の受付件数" value={768} max={1200} valueText="768件／1,200件" description="2026年10月31日時点" />);
        await expectNoA11yViolations(container);
    });
});
