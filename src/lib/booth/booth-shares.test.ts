import { describe, expect, it } from "vitest";
import {
  BOOTH_MAX_BYTES,
  boothDownloadName,
  checkBoothBodySize,
  checkBoothUpload,
  decodeBoothEventName,
  isBoothCode,
  sha256Hex,
} from "./booth-shares";

const good = { code: "abc123xyz", kind: "photo", contentType: "image/jpeg", eventName: null };

describe("booth share code", () => {
  it("accepts 6 to 20 lowercase letters and digits", () => {
    expect(isBoothCode("abc123")).toBe(true);
    expect(isBoothCode("a".repeat(20))).toBe(true);
  });
  it("rejects short, long, uppercase and unsafe codes", () => {
    for (const bad of ["abc12", "a".repeat(21), "ABC123", "abc-123", "../abc123", "abc 123", "", null]) {
      expect(isBoothCode(bad)).toBe(false);
    }
  });
});

describe("booth upload checks", () => {
  it("passes a photo and names its file after the code", () => {
    expect(checkBoothUpload(good)).toMatchObject({ ok: true, filePath: "abc123xyz.jpg", contentType: "image/jpeg" });
  });
  it("answers 400 for a bad code or kind", () => {
    expect(checkBoothUpload({ ...good, code: "NOPE" })).toMatchObject({ ok: false, status: 400 });
    expect(checkBoothUpload({ ...good, code: null })).toMatchObject({ ok: false, status: 400 });
    expect(checkBoothUpload({ ...good, kind: "gif" })).toMatchObject({ ok: false, status: 400 });
    expect(checkBoothUpload({ ...good, kind: null })).toMatchObject({ ok: false, status: 400 });
  });
  it("wants image/jpeg for photo and test, video/mp4 for boomerang, else 415", () => {
    expect(checkBoothUpload({ ...good, kind: "test" })).toMatchObject({ ok: true, filePath: "abc123xyz.jpg" });
    expect(checkBoothUpload({ ...good, kind: "boomerang", contentType: "video/mp4" })).toMatchObject({
      ok: true,
      filePath: "abc123xyz.mp4",
    });
    expect(checkBoothUpload({ ...good, kind: "boomerang" })).toMatchObject({ ok: false, status: 415 });
    expect(checkBoothUpload({ ...good, contentType: "video/mp4" })).toMatchObject({ ok: false, status: 415 });
    expect(checkBoothUpload({ ...good, contentType: "image/png" })).toMatchObject({ ok: false, status: 415 });
    expect(checkBoothUpload({ ...good, contentType: null })).toMatchObject({ ok: false, status: 415 });
  });
  it("answers 413 over 30 MB and 400 for an empty body", () => {
    expect(checkBoothBodySize(BOOTH_MAX_BYTES)).toBeNull();
    expect(checkBoothBodySize(BOOTH_MAX_BYTES + 1)).toMatchObject({ status: 413 });
    expect(checkBoothBodySize(0)).toMatchObject({ status: 400 });
  });
});

describe("booth event name", () => {
  it("decodes, trims to 80 characters and survives a broken encoding", () => {
    expect(decodeBoothEventName("Mia%27s%207th%20Birthday")).toBe("Mia's 7th Birthday");
    expect(decodeBoothEventName(encodeURIComponent("x".repeat(200)))).toHaveLength(80);
    expect(decodeBoothEventName("100%")).toBe("100%");
    expect(decodeBoothEventName("%20%20")).toBeNull();
    expect(decodeBoothEventName(null)).toBeNull();
  });
});

describe("booth helpers", () => {
  it("names the download after the code", () => {
    expect(boothDownloadName("abc123xyz", "photo")).toBe("craft-and-cling-abc123xyz.jpg");
    expect(boothDownloadName("abc123xyz", "boomerang")).toBe("craft-and-cling-abc123xyz.mp4");
  });
  it("hashes a key as lowercase hex SHA-256", async () => {
    expect(await sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});
