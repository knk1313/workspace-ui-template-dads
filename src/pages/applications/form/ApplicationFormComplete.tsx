import { appConfig } from "@/app.config";
import { Accordion } from "@/components/ui/Accordion";
import { ButtonLink, Button } from "@/components/ui/Button";
import { ButtonGroup } from "@/components/ui/ButtonGroup";
import { NotificationBanner } from "@/components/ui/NotificationBanner";

// 完了画面。受付番号を示し、次の行動（作成した申請を開く / 一覧へ戻る / 続けて申請する）を置く。
// その下に「このあとの流れ」を、よく聞かれる順に Accordion で置く（読まなくても次の行動に移れるため、閉じておく）。

const { support } = appConfig;

const NEXT_STEPS = [
    {
        id: "order",
        title: "審査の順番",
        content: <p className="m-0">受け付けた順に審査します。「優先対応」をオンにした申請は、審査の順番を早めます。</p>,
    },
    {
        id: "returned",
        title: "差し戻されたとき",
        content: <p className="m-0">担当者が、直してほしい箇所と理由を書いて差し戻します。理由は、申請の詳細の画面に出ます。</p>,
    },
    {
        id: "contact",
        title: "問い合わせ先",
        content: (
            <p className="m-0">
                {support.name}（電話<span className="nums">{support.phone}</span>、{support.hours}）
            </p>
        ),
    },
];

export const COMPLETE_HEADING_ID = "application-complete-heading";

export type ApplicationFormCompleteProps = {
    /** 作成した申請の id（「この申請を開く」のリンク先）。 */
    applicationId: string;
    receiptNumber: string;
    email: string;
    onRestart: () => void;
};

export function ApplicationFormComplete({ applicationId, receiptNumber, email, onRestart }: ApplicationFormCompleteProps) {
    return (
        <div className="flex flex-col gap-8">
            <NotificationBanner
                type="success"
                title={
                    // ステップが変わったらこの見出しへフォーカスを移す（NotificationBanner は見出しに id を渡せないため中身に付ける）
                    <span id={COMPLETE_HEADING_ID} tabIndex={-1} className="focus-visible:focus-ring">
                        申請の受付完了
                    </span>
                }
                description={
                    <>
                        <p className="m-0">
                            受付番号は<strong className="nums">{receiptNumber}</strong>です。問い合わせるときに伝えてください。
                        </p>
                        <p className="m-0">審査の結果は{email}にお知らせします。見本のため、実際には送りません。</p>
                    </>
                }
            />
            <ButtonGroup>
                <ButtonLink to={`/applications/${applicationId}`} variant="outline">
                    この申請を開く
                </ButtonLink>
                <ButtonLink to="/applications" variant="outline">
                    申請一覧へ
                </ButtonLink>
                <Button onClick={onRestart}>続けて申請する</Button>
            </ButtonGroup>
            <section aria-labelledby="application-complete-next" className="flex flex-col gap-4">
                <h2 id="application-complete-next" className="m-0 text-std-20B-150 text-text-strong">
                    このあとの流れ
                </h2>
                <Accordion items={NEXT_STEPS} headingLevel={3} />
            </section>
        </div>
    );
}
