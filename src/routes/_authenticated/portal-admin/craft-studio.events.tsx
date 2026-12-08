import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { isOwnerUser } from "@/lib/permissions";
import { EventsBuilder } from "@/components/admin/craft-studio/events/EventsBuilder";

export const Route = createFileRoute("/_authenticated/portal-admin/craft-studio/events")({
  ssr: false,
  head: () => ({
    meta: [{ title: "Events site — Craft Studio" }, { name: "robots", content: "noindex" }],
  }),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!isOwnerUser(data.user)) throw redirect({ to: "/portal-admin" });
  },
  component: EventsBuilder,
});
