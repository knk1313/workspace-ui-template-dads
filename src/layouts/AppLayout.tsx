import { Suspense, type ReactNode } from "react";
import { Navigate, Outlet, ScrollRestoration, useLocation, useMatches, type ScrollRestorationProps } from "react-router";
import { authQueries } from "@/api/auth";
import { useQuery } from "@/api/query";
import { appConfig } from "@/app.config";
import { LoadError } from "@/components/ui/LoadError";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/Spinner";
import { useLayoutPreference } from "@/context/LayoutPreference";
import { useFocusOnNavigate } from "@/hooks/useFocusOnNavigate";
import { AppShell } from "./AppShell";
import { HeaderActions } from "./HeaderActions";
import { TopNavLayout } from "./TopNavLayout";

// ログイン後の画面の共通レイアウト。設定画面で選んだ型（サイドバー型 / 上部ナビ型）で描き分ける。
// 画面を移ったら先頭から表示し、ブラウザーの「戻る」「進む」では離れたときの位置に戻す（ScrollRestoration）。本文へフォーカスも移す（useFocusOnNavigate）。
// 同じ画面の中の移動（?tab= や絞り込みなど）で先頭に戻さないよう、setSearchParams には preventScrollReset: true を渡す。
// ログインしているかを確かめてから描く。していなければログイン画面へ移し、ログインしたあとに元の画面へ戻す（docs/decisions.md D-32）。
// ルートの handle に { public: true } を付けた画面（404 と 500）は、ログインしていなくても、シェルなしで出す。

export type RouteHandle = { public?: boolean };
/** ログイン画面に渡す、ログインしたあとに戻る先。 */
export type LoginState = { from?: string } | null;

/**
 * スクロールの位置を覚えるときの名前。直接開いた画面（URL を打つ、再読み込み）と、URL の # だけの移動（「本文へスキップ」）の key は、
 * どれも同じ "default" になる。画面と # で分けておかないと、前に見た別の画面の位置へ動いてしまう。
 */
const scrollKey: ScrollRestorationProps["getKey"] = ({ key, pathname, hash }) => key + pathname + hash;

export function AppLayout() {
    const { layout } = useLayoutPreference();
    const { pathname, search, hash } = useLocation();
    const me = useQuery(authQueries.me);
    const isPublic = useMatches().some((match) => (match.handle as RouteHandle | undefined)?.public);

    useFocusOnNavigate(!!me.data || (me.data === null && isPublic));

    if (me.data === undefined) {
        return (
            <PlainPage>
                {me.error ? (
                    <>
                        <h1 className="sr-only">{appConfig.name}</h1>
                        <LoadError subject="ログインの状態" error={me.error} onRetry={me.reload} />
                    </>
                ) : (
                    <Spinner size="xl" label="ログインの状態を読み込んでいます" />
                )}
            </PlainPage>
        );
    }
    if (me.data === null) {
        if (!isPublic) return <Navigate to="/login" replace state={{ from: `${pathname}${search}${hash}` } satisfies LoginState} />;
        return (
            <PlainPage>
                <Outlet />
            </PlainPage>
        );
    }

    const Shell = layout === "topnav" ? TopNavLayout : AppShell;
    return (
        <>
            <Shell navigation={appConfig.navigation} headerActions={<HeaderActions userName={me.data.name} />}>
                {/* 開いたときに読み込む画面（src/routes.tsx の lazy）の読み込み中の表示 */}
                <Suspense fallback={<PageLoading />}>
                    <Outlet />
                </Suspense>
            </Shell>
            {/* 設定で画面レイアウトを変えると Shell が作り直されるので、外に置く（中に置くと、変えたときに先頭へ戻る） */}
            <ScrollRestoration getKey={scrollKey} />
        </>
    );
}

/** シェルのない画面。 */
function PlainPage({ children }: { children: ReactNode }) {
    return (
        <div className="flex min-h-dvh flex-col bg-canvas text-text">
            <main id="main" tabIndex={-1} className="flex flex-1 items-center justify-center px-4 py-12">
                {children}
            </main>
        </div>
    );
}

function PageLoading() {
    return (
        <div className="flex flex-col gap-6" aria-busy="true">
            <p role="status" className="sr-only">
                画面を読み込んでいます
            </p>
            <Skeleton className="w-64" />
            <Skeleton lines={6} />
        </div>
    );
}
