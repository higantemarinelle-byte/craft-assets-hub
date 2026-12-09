import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { StudioPreviewFrame } from "@/components/studio-preview/StudioPreviewFrame";
import { resolveStudioPreviewAccess } from "@/lib/studio-preview/access";

// Craft Studio live preview frame. Owner-only (owner role plus owner email,
// the same rule as Craft Studio); anyone else is sent to the homepage. It
// holds no data of its own: the editor sends the unsaved draft to it.
export const Route = createFileRoute("/studio-preview")({
  ssr: false,
  head: () => ({
    meta: [{ title: "Live preview — Craft Studio" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  beforeLoad: async () => {
    const access = await resolveStudioPreviewAccess({
      getUser: async () => {
        const { data, error } = await supabase.auth.getUser();
        if (error || !data.user) return null;
        return { id: data.user.id, email: data.user.email };
      },
      getRoles: async (userId) => {
        const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", userId);
        if (error) throw error;
        return (data ?? []).map((r) => String(r.role));
      },
    });
    if (access !== "allow") throw redirect({ to: "/" });
  },
  component: StudioPreviewFrame,
});
