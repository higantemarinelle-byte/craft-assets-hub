// Query keys and shared hooks for the costing screens. Everything costing
// sits under the ["costing"] key so one invalidate refreshes it all.
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getCostingAccess, getCostingCatalog } from "@/lib/costing/costing.functions";

export const costingKeys = {
  all: ["costing"] as const,
  access: ["costing-access"] as const,
  catalog: ["costing", "catalog"] as const,
  report: ["costing", "report"] as const,
  product: (id: string) => ["costing", "product", id] as const,
};

/** Whether this signed-in person may see costing. Screens fetch nothing else until it says yes. */
export function useCostingAccess() {
  const fn = useServerFn(getCostingAccess);
  return useQuery({ queryKey: costingKeys.access, queryFn: () => fn(), staleTime: 60_000, retry: false });
}

export function useCostingCatalog(enabled = true) {
  const fn = useServerFn(getCostingCatalog);
  return useQuery({ queryKey: costingKeys.catalog, queryFn: () => fn(), enabled, retry: false });
}

/** A costing write: toast, then refresh every costing list. */
export function useCostingWrite<T>(run: (data: T) => Promise<unknown>, doneMessage: string, after?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => {
      toast.success(doneMessage);
      void qc.invalidateQueries({ queryKey: costingKeys.all });
      after?.();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Something went wrong."),
  });
}

export const toNumber = (s: string) => (s.trim() === "" ? NaN : Number(s));
