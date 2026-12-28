import { beforeEach, describe, expect, it, vi } from "vitest";

const grantLookup = vi.hoisted(() => vi.fn());

vi.mock("@/integrations/supabase/client.server", () => {
  const chain: any = { select: () => chain, eq: () => chain, maybeSingle: () => grantLookup() };
  return { supabaseAdmin: { from: () => chain } };
});

import { requireCostingAccess } from "./permissions.server";

function ctx(roles: string[], email: string) {
  const rolesQuery: any = { select: () => rolesQuery, eq: async () => ({ data: roles.map((role) => ({ role })), error: null }) };
  return { supabase: { from: () => rolesQuery }, userId: "user-1", claims: { email } };
}

describe("requireCostingAccess", () => {
  beforeEach(() => grantLookup.mockReset());

  it("lets the Craft owner in without a grant", async () => {
    await expect(requireCostingAccess(ctx(["owner"], "mhigante@gmail.com"))).resolves.toMatchObject({ viaOwner: true });
    expect(grantLookup).not.toHaveBeenCalled();
  });

  it("lets an employee in only with a view_costing grant", async () => {
    grantLookup.mockResolvedValue({ data: { id: "g1" }, error: null });
    await expect(requireCostingAccess(ctx(["employee"], "staff@example.com"))).resolves.toMatchObject({ viaOwner: false });
  });

  it("refuses an employee without the grant", async () => {
    grantLookup.mockResolvedValue({ data: null, error: null });
    await expect(requireCostingAccess(ctx(["employee"], "staff@example.com"))).rejects.toThrow("Costing access required");
  });

  it("refuses when the grant lookup fails", async () => {
    grantLookup.mockResolvedValue({ data: null, error: { message: "boom" } });
    await expect(requireCostingAccess(ctx(["employee"], "staff@example.com"))).rejects.toThrow("Costing access required");
  });

  it("treats an owner role outside the owner email list like any employee", async () => {
    grantLookup.mockResolvedValue({ data: null, error: null });
    await expect(requireCostingAccess(ctx(["owner"], "someone@example.com"))).rejects.toThrow("Costing access required");
  });

  it("refuses a customer even if a stale grant row exists", async () => {
    grantLookup.mockResolvedValue({ data: { id: "g1" }, error: null });
    await expect(requireCostingAccess(ctx(["customer"], "cust@example.com"))).rejects.toThrow("Costing access required");
    expect(grantLookup).not.toHaveBeenCalled();
  });
});
