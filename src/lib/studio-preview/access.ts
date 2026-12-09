// Who may open the Craft Studio live preview: the same rule Craft Studio
// uses (the owner role AND an owner email). Everyone else is sent to "/".

import { isOwnerUser } from "@/lib/permissions";

export function canOpenStudioPreview(user: { email?: string | null | undefined } | null | undefined, roles: readonly string[]): boolean {
  return roles.includes("owner") && isOwnerUser(user ? { email: user.email ?? undefined } : null);
}

export type StudioPreviewAccess = "allow" | "redirect";

/** Any failure (signed out, lookup error, missing role) means "redirect". */
export async function resolveStudioPreviewAccess(deps: {
  getUser: () => Promise<{ id: string; email?: string | null | undefined } | null>;
  getRoles: (userId: string) => Promise<string[]>;
}): Promise<StudioPreviewAccess> {
  try {
    const user = await deps.getUser();
    if (!user) return "redirect";
    const roles = await deps.getRoles(user.id);
    return canOpenStudioPreview(user, roles) ? "allow" : "redirect";
  } catch {
    return "redirect";
  }
}
