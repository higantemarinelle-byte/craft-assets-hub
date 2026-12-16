// Page body for /p/$code: a guest saves their photo booth photo or boomerang.

import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getBoothShare } from "@/lib/booth/booth-shares.functions";
import { formatBoothExpiry, isBoothVideo } from "@/lib/booth/booth-shares";
import { useTheme } from "@/lib/theme-context";
import { Band, Wrap, btnGhost, btnPrimary, h1Class, h2Class, leadClass } from "@/components/site/events/ui";

const POLL_EVERY_MS = 10_000;
const POLL_FOR_MS = 10 * 60 * 1000;

export function boothShareQuery(code: string) {
  return queryOptions({
    queryKey: ["booth-share", code],
    queryFn: () => getBoothShare({ data: { code } }),
    // The signed links last an hour; refresh them when a guest comes back late.
    staleTime: 45 * 60 * 1000,
  });
}

/** The Facebook page the footer links to, when the owner has set one. */
function useFacebookUrl(): string | null {
  const { theme } = useTheme();
  const link = (theme.footerV2?.socialLinks ?? []).find((s) => s.enabled && s.platform === "facebook" && s.url);
  return link?.url ?? null;
}

function BoothPromoCard() {
  const facebookUrl = useFacebookUrl();
  const linkClass = "font-black text-magenta hover:underline";
  return (
    <aside className="mt-10 w-full rounded-[20px] border border-ink/10 bg-card p-6 text-left">
      <p className="text-ink/80">
        Liked the booth? We bring Pick &amp; Press souvenirs and our photo booth to events.
      </p>
      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
        <Link to="/packages" className={linkClass}>
          See packages
        </Link>
        {facebookUrl && (
          <a href={facebookUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>
            Our Facebook page
          </a>
        )}
      </div>
    </aside>
  );
}

export function BoothSharePage({ code }: { code: string }) {
  const [timedOut, setTimedOut] = useState(false);
  const { data, refetch, isFetching } = useSuspenseQuery({
    ...boothShareQuery(code),
    refetchInterval: (query) => (query.state.data?.status === "waiting" && !timedOut ? POLL_EVERY_MS : false),
  });

  const waiting = data.status === "waiting";
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setTimeout(() => setTimedOut(true), POLL_FOR_MS);
    return () => window.clearTimeout(timer);
  }, [waiting]);

  return (
    <Band tone="paper">
      <Wrap>
        <div className="mx-auto flex max-w-[560px] flex-col items-center text-center">
          {data.status === "ready" && <ReadyShare share={data} />}

          {data.status === "waiting" && !timedOut && (
            <div role="status">
              <h1 className={h2Class}>Your photo is on its way.</h1>
              <p className={`${leadClass} mt-4`}>It usually arrives within a minute.</p>
            </div>
          )}

          {data.status === "waiting" && timedOut && (
            <div role="status" className="flex flex-col items-center">
              <h1 className={h2Class}>Still on its way.</h1>
              <p className={`${leadClass} mt-4`}>Please open this link again a little later.</p>
              <button type="button" className={`${btnGhost} mt-6`} disabled={isFetching} onClick={() => void refetch()}>
                {isFetching ? "Checking…" : "Check again"}
              </button>
            </div>
          )}

          {data.status === "expired" && (
            <>
              <h1 className={h2Class}>This photo was removed after 30 days, as we promised guests.</h1>
              <BoothPromoCard />
            </>
          )}
        </div>
      </Wrap>
    </Band>
  );
}

function ReadyShare({ share }: { share: Extract<Awaited<ReturnType<typeof getBoothShare>>, { status: "ready" }> }) {
  const video = isBoothVideo(share.kind);
  const expiry = formatBoothExpiry(share.expiresAt);
  const mediaClass = "mt-6 w-full rounded-[20px] bg-ink/5 shadow-[0_18px_40px_-18px_rgba(28,36,44,0.45)]";
  return (
    <>
      {share.eventName && (
        <p className="mb-2 text-sm font-black uppercase tracking-[0.12em] text-ink/60">{share.eventName}</p>
      )}
      <h1 className={h1Class}>{video ? "Your boomerang" : "Your photo"}</h1>

      {video ? (
        <video src={share.viewUrl} autoPlay loop muted playsInline className={mediaClass} aria-label="Your boomerang" />
      ) : (
        <img src={share.viewUrl} alt="Your photo from the booth" fetchPriority="high" className={mediaClass} />
      )}

      <a href={share.downloadUrl} className={`${btnPrimary} mt-6 w-full`}>
        Save to your phone
      </a>
      <p className="mt-3 text-sm text-ink/60">
        {video
          ? "On iPhone: tap Save, then Share, then Save Video."
          : "On iPhone you can also press and hold the photo, then tap Save to Photos."}
      </p>
      {expiry && <p className="mt-2 text-sm text-ink/60">This link works until {expiry}.</p>}

      <BoothPromoCard />
    </>
  );
}
