import { createFileRoute, notFound, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { isBoothCode } from "@/lib/booth/booth-shares";
import { BoothSharePage, boothShareQuery } from "@/components/site/pages/BoothShare";
import { Band, Wrap, btnGhost, h2Class, leadClass } from "@/components/site/events/ui";

export const Route = createFileRoute("/p/$code")({
  loader: ({ context, params }) => {
    if (!isBoothCode(params.code)) throw notFound();
    return context.queryClient.ensureQueryData(boothShareQuery(params.code));
  },
  head: ({ loaderData }) => {
    const title =
      loaderData?.status === "ready" && loaderData.kind === "boomerang"
        ? "Your boomerang | Craft & Cling"
        : "Your photo | Craft & Cling";
    const description = "Save your photo from the Craft & Cling photo booth.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { name: "robots", content: "noindex,nofollow" },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: BoothShareRoute,
  errorComponent: BoothShareError,
  notFoundComponent: BoothShareNotFound,
});

function BoothShareRoute() {
  const { code } = Route.useParams();
  return <BoothSharePage code={code} />;
}

function Message({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <Band tone="paper">
      <Wrap>
        <div className="mx-auto flex max-w-[560px] flex-col items-center text-center">
          <h1 className={h2Class}>{title}</h1>
          <p className={`${leadClass} mt-4`}>{text}</p>
          {children}
        </div>
      </Wrap>
    </Band>
  );
}

function BoothShareError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <Message title="We couldn't load your photo just now." text="Please try again in a moment.">
      <button
        type="button"
        className={`${btnGhost} mt-6`}
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Try again
      </button>
    </Message>
  );
}

function BoothShareNotFound() {
  return (
    <Message
      title="We couldn't find that link."
      text="Please scan the QR code at the booth again, or check the link you were given."
    />
  );
}
