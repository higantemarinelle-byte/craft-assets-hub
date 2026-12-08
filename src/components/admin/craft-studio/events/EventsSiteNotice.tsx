import { Link } from "@tanstack/react-router";
import { Info } from "lucide-react";

/** Shown in the older editors so the owner knows where events content lives. */
export function EventsSiteNotice({ about }: { about: "navigation" | "homepage" | "events" }) {
  return (
    <div className="mb-4 flex gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
      <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div>
        {about === "navigation" && (
          <p>
            The events site&apos;s header links and its &quot;Request a quote&quot; button are set in code for now, so
            changes to the link list here don&apos;t show in the header. The sticky header and account icon settings
            still apply.
          </p>
        )}
        {about === "homepage" && (
          <p>
            The events site&apos;s homepage is now edited under{" "}
            <Link to="/portal-admin/craft-studio/events" className="font-semibold underline">
              Events site
            </Link>
            . The hero and sections here no longer show on the homepage. Colours, fonts, logo, announcement bar and
            footer still apply.
          </p>
        )}
        {about === "events" && (
          <p>
            Edit this content only after the events site has gone live. Until then the live Craft Studio does not know
            about it, and a save made there would drop your edits here (the site would simply show its built-in
            wording again). Header navigation is set in code for now.
          </p>
        )}
      </div>
    </div>
  );
}
