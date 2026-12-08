import { createFileRoute } from "@tanstack/react-router";
import { CONTACT } from "@/content/site";
import { pageHead } from "@/lib/seo";
import { Band, Wrap, h1Class, h2Class } from "@/components/site/events/ui";

export const Route = createFileRoute("/privacy")({
  head: () =>
    pageHead({
      title: "Privacy notice | Craft & Cling",
      description: "What Craft & Cling collects when you request a quote, how we use it, and how to see, correct or delete your details.",
      path: "/privacy",
    }),
  component: Privacy,
});

const linkClass = "font-bold text-magenta underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cyan";

function Privacy() {
  return (
    <Band>
      <Wrap>
        <div className="max-w-[70ch] space-y-4 text-ink">
          <h1 className={h1Class}>Privacy notice</h1>

          <h2 className={`${h2Class} pt-4`}>When you request a quote</h2>
          <p>
            When you request a quote we collect your name, email, contact number and event details. We use them only to
            reply to your request and, if you book, to plan your event.
          </p>
          <p>
            To see, correct or delete your details, email{" "}
            <a href={`mailto:${CONTACT.email}`} className={linkClass}>
              {CONTACT.email}
            </a>
            .
          </p>

          <h2 className={`${h2Class} pt-4`}>Visit statistics</h2>
          <p>
            This site is built and hosted with Lovable, which provides our visit statistics. They use no cookies, store
            nothing on your device, don&apos;t keep IP addresses and don&apos;t identify you. Lovable collects this data
            for us.{" "}
            <a href="https://lovable.dev/privacy" className={linkClass} rel="noopener noreferrer" target="_blank">
              Lovable&apos;s privacy policy
            </a>{" "}
            explains how it handles it.
          </p>
          <p>
            They record the pages visited, where visitors came from, their country, browser, operating system and device
            type, how long they stay, how fast pages load, errors, and which buttons and links are clicked. Detailed data
            is kept for 90 days and daily summaries for a year.
          </p>
          <p>
            We record clicks and other actions for every visitor, unless your browser sends a Global Privacy Control
            signal. We count basic visit statistics for every visitor: pages visited, time on page, page speed and
            errors. This uses no cookies and doesn&apos;t identify you.
          </p>

          <h2 className={`${h2Class} pt-4`}>Cookies and browser storage</h2>
          <p>
            Our hosting provider sets one strictly necessary cookie. It makes sure every page you load comes from the
            same version of the site. It holds no information about you and expires within 7 days.
          </p>
          <p>
            If you sign in to an account, your browser stores what is needed to keep you signed in; our sign-in provider,
            Supabase, processes your email address for this. If you add items to a Project Cart, they are kept in your
            browser until you submit or remove them.
          </p>
          <p>
            The Messenger links on this site open Messenger, which is run by Meta under its own privacy policy. Nothing
            is sent to Meta unless you follow one of those links.
          </p>
        </div>
      </Wrap>
    </Band>
  );
}
