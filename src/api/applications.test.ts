import { describe, expect, it } from "vitest";
import { createApplication, deleteApplications, listApplications, restoreApplications } from "./applications";
import type { ApplicationInput } from "./applicationTypes";

const input: ApplicationInput = {
    title: "受付番号の確認",
    category: "other",
    amount: 0,
    applicant: "山田 太郎",
    organization: "個人",
    email: "yamada@example.jp",
    phone: "",
    desiredDate: "2099-12-01",
    assignee: "",
    priority: false,
    attachments: [],
};

describe("createApplication", () => {
    it("削除したあとに作成しても、受付番号が重複しない", async () => {
        const first = await createApplication(input);
        const { items } = await listApplications({ page: 1, pageSize: 10 });
        await deleteApplications([items[1].id, items[2].id]);
        const second = await createApplication(input);
        expect(second.number).not.toBe(first.number);
        const numbers = (await listApplications({ page: 1, pageSize: 1000 })).items.map((a) => a.number);
        expect(new Set(numbers).size).toBe(numbers.length);
    });
});

describe("listApplications", () => {
    it("絞り込み・並べ替え・ページ送りをして、1ページ分と総数を返す", async () => {
        const all = await listApplications({ page: 1, pageSize: 1000 });
        const subsidies = all.items.filter((a) => a.category === "subsidy");
        const page2 = await listApplications({ category: "subsidy", sort: { key: "number", direction: "asc" }, page: 2, pageSize: 5 });
        expect(page2.total).toBe(subsidies.length);
        expect(page2.items).toHaveLength(Math.min(5, subsidies.length - 5));
        const sortedNumbers = subsidies.map((a) => a.number).sort();
        expect(page2.items.map((a) => a.number)).toEqual(sortedNumbers.slice(5, 10));
    });

    it("キーワードは全角でも、受付番号・件名・申請者に部分一致する", async () => {
        const { items } = await listApplications({ page: 1, pageSize: 1 });
        const target = items[0];
        // ハイフンは、日本語入力の環境によって全角ハイフン（Windows）、マイナス記号（macOS）、長音記号になる
        for (const hyphen of ["－", "\u2212", "ー"]) {
            const fullWidth = target.number.replace(/[0-9A-Z-]/g, (c) => (c === "-" ? hyphen : String.fromCharCode(c.charCodeAt(0) + 0xfee0)));
            const found = await listApplications({ q: fullWidth, page: 1, pageSize: 20 });
            expect(found.items.map((a) => a.id)).toEqual([target.id]);
        }
    });

    it("長音記号を含む語でも検索できる", async () => {
        const { items } = await listApplications({ page: 1, pageSize: 1000 });
        const expected = items.filter((a) => a.title.includes("エネルギー")).map((a) => a.id);
        expect(expected.length).toBeGreaterThan(0);
        const found = await listApplications({ q: "エネルギー", page: 1, pageSize: 1000 });
        expect(found.items.map((a) => a.id)).toEqual(expected);
    });
});

describe("restoreApplications", () => {
    it("削除して元に戻すと、並べ替えなしの一覧が削除する前と同じ順に戻る", async () => {
        const before = (await listApplications({ page: 1, pageSize: 1000 })).items.map((a) => a.id);
        // 先頭・途中・末尾をまとめて消して戻す
        const deleted = await deleteApplications([before[0], before[5], before[6], before[before.length - 1]]);
        await restoreApplications(deleted);
        const after = (await listApplications({ page: 1, pageSize: 1000 })).items.map((a) => a.id);
        expect(after).toEqual(before);
    });

    it("二度戻しても重複しない", async () => {
        const before = (await listApplications({ page: 1, pageSize: 1000 })).items.map((a) => a.id);
        const deleted = await deleteApplications([before[3]]);
        await restoreApplications(deleted);
        await restoreApplications(deleted);
        expect((await listApplications({ page: 1, pageSize: 1000 })).items.map((a) => a.id)).toEqual(before);
    });
});
