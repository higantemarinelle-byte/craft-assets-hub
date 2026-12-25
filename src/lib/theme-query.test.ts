import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getPublishedTheme = vi.hoisted(() => vi.fn());
vi.mock("./theme.functions", () => ({ getPublishedTheme }));

import { preloadPublishedTheme, publishedThemeQuery } from "./theme-query";

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const answer = { status: "ok", theme: { brand: { name: "TEST" } }, published_at: null };

describe("loading the published theme before the first draw", () => {
  beforeEach(() => {
    getPublishedTheme.mockReset();
  });

  it("puts the answer where the page reads it, and asks once", async () => {
    getPublishedTheme.mockResolvedValue(answer);
    const qc = client();
    await preloadPublishedTheme(qc);
    await preloadPublishedTheme(qc);
    expect(qc.getQueryData(publishedThemeQuery.queryKey)).toEqual(answer);
    expect(getPublishedTheme).toHaveBeenCalledTimes(1);
  });
  it("lets the page through when the answer fails", async () => {
    getPublishedTheme.mockRejectedValue(new Error("down"));
    await expect(preloadPublishedTheme(client())).resolves.toBeUndefined();
  });
  it("keeps the last good theme when a refresh fails", async () => {
    const qc = client();
    getPublishedTheme
      .mockResolvedValueOnce(answer)
      .mockResolvedValue({ status: "error", theme: {}, published_at: null });
    await preloadPublishedTheme(qc);
    await qc.refetchQueries({ queryKey: publishedThemeQuery.queryKey });
    await expect(qc.fetchQuery({ ...publishedThemeQuery, staleTime: 0 })).rejects.toThrow();
    expect(qc.getQueryData(publishedThemeQuery.queryKey)).toEqual(answer);
  });
  it("lets the page through when the answer never comes", async () => {
    getPublishedTheme.mockReturnValue(new Promise(() => {}));
    const started = Date.now();
    await preloadPublishedTheme(client(), 30);
    expect(Date.now() - started).toBeLessThan(1000);
  });
});
