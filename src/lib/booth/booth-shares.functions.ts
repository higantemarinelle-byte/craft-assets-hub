// Photo booth digital copies: what the guest page reads. Public by design:
// the code in the link is the only thing a guest has.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { BOOTH_CODE_PATTERN, type BoothShareResult } from "./booth-shares";
import { readBoothShare } from "./booth-shares.server";

export const getBoothShare = createServerFn({ method: "GET" })
  .inputValidator((raw: unknown) => z.object({ code: z.string().regex(BOOTH_CODE_PATTERN) }).parse(raw))
  .handler(async ({ data }): Promise<BoothShareResult> => {
    const { setResponseHeader } = await import("@tanstack/react-start/server");
    setResponseHeader("Cache-Control", "no-store");
    return readBoothShare(data.code);
  });
