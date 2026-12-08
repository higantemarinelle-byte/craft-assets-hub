import { describe, it, expect } from "vitest";
import {
  attachmentUploadState,
  cartUploadSummary,
  checkProjectUpload,
  isPendingProjectPath,
  uploadRequestSchema,
} from "./project-uploads";
import { placeOrderSchema } from "./orders.schemas";

const MB = 1024 * 1024;
const uuid = "3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b";
const goodPath = `projects/pending/${uuid}/team-logo.png`;

describe("project file rules", () => {
  it("accepts a file of exactly 25 MB and rejects a larger one", () => {
    expect(checkProjectUpload({ name: "a.png", size: 25 * MB, type: "image/png" }).ok).toBe(true);
    expect(checkProjectUpload({ name: "a.png", size: 25 * MB + 1, type: "image/png" }).ok).toBe(false);
    expect(uploadRequestSchema.safeParse({ name: "a.png", size: 25 * MB + 1, type: "image/png" }).success).toBe(false);
  });
  it("accepts every allowed extension", () => {
    const ok: Array<[string, string]> = [
      ["a.png", "image/png"], ["a.jpg", "image/jpeg"], ["a.JPEG", "image/jpeg"], ["a.webp", "image/webp"],
      ["a.svg", "image/svg+xml"], ["a.pdf", "application/pdf"], ["a.ai", "application/postscript"], ["a.psd", ""],
    ];
    for (const [name, type] of ok) expect(checkProjectUpload({ name, size: 10, type }).ok, name).toBe(true);
  });
  it("rejects other extensions and mismatched types", () => {
    expect(checkProjectUpload({ name: "a.exe", size: 10, type: "application/octet-stream" }).ok).toBe(false);
    expect(checkProjectUpload({ name: "a.gif", size: 10, type: "image/gif" }).ok).toBe(false);
    expect(checkProjectUpload({ name: "a.png", size: 10, type: "text/html" }).ok).toBe(false);
    expect(checkProjectUpload({ name: "noextension", size: 10, type: "image/png" }).ok).toBe(false);
  });
  it("only accepts paths under projects/pending/ in the shape the server generates", () => {
    expect(isPendingProjectPath(goodPath)).toBe(true);
    expect(isPendingProjectPath(`CC-Q000001/01-logo.png`)).toBe(false);
    expect(isPendingProjectPath(`projects/pending/../../CC-Q000001/01-logo.png`)).toBe(false);
    expect(isPendingProjectPath(`projects/pending/${uuid}/../x.png`)).toBe(false);
    expect(isPendingProjectPath(`/projects/pending/${uuid}/a.png`)).toBe(false);
  });
});

describe("cart upload state", () => {
  it("blocks while a file is uploading and flags files that never arrived", () => {
    expect(attachmentUploadState({ storage_path: goodPath })).toBe("done");
    expect(attachmentUploadState({ uploadStatus: "uploading" })).toBe("uploading");
    expect(attachmentUploadState({})).toBe("failed");
    expect(
      cartUploadSummary([
        { artwork: { uploadStatus: "uploading" }, reference: { storage_path: goodPath } },
        { artwork: { uploadStatus: "failed" } },
        {},
      ]),
    ).toEqual({ uploading: 1, failed: 1 });
  });
});

describe("project submission rules", () => {
  const item = { productId: uuid, variantId: uuid, quantity: 1 };
  const base = {
    email: "guest@example.com",
    fullName: "Guest Customer",
    project: { phone: "0400000000", contactMethod: "Email", delivery: "Pickup" },
    items: [item],
  };
  it("accepts a guest submission with uploaded files", () => {
    const r = placeOrderSchema.safeParse({
      ...base,
      project: {
        ...base.project,
        itemDetails: [{ variantId: uuid, artwork: { name: "Team Logo.png", size: 10, type: "image/png", storage_path: goodPath } }],
      },
    });
    expect(r.success).toBe(true);
  });
  it("still accepts files without a stored path (older carts)", () => {
    const r = placeOrderSchema.safeParse({
      ...base,
      project: { ...base.project, itemDetails: [{ variantId: uuid, artwork: { name: "a.png", size: 10, type: "image/png" } }] },
    });
    expect(r.success).toBe(true);
  });
  it("rejects a file path outside projects/pending/", () => {
    const r = placeOrderSchema.safeParse({
      ...base,
      project: {
        ...base.project,
        itemDetails: [{ variantId: uuid, artwork: { name: "a.png", size: 10, type: "image/png", storage_path: "CC-Q000001/01-a.png" } }],
      },
    });
    expect(r.success).toBe(false);
  });
  it("allows 50 items and rejects 51", () => {
    expect(placeOrderSchema.safeParse({ ...base, items: Array(50).fill(item) }).success).toBe(true);
    expect(placeOrderSchema.safeParse({ ...base, items: Array(51).fill(item) }).success).toBe(false);
  });
  it("allows 2000-character notes and rejects 2001", () => {
    const withNotes = (n: number) => ({
      ...base,
      project: { ...base.project, generalNotes: "x".repeat(n), itemDetails: [{ variantId: uuid, notes: "x".repeat(n) }] },
    });
    expect(placeOrderSchema.safeParse(withNotes(2000)).success).toBe(true);
    expect(placeOrderSchema.safeParse(withNotes(2001)).success).toBe(false);
    expect(
      placeOrderSchema.safeParse({ ...base, project: { ...base.project, itemDetails: [{ variantId: uuid, notes: "x".repeat(2001) }] } }).success,
    ).toBe(false);
  });
});
