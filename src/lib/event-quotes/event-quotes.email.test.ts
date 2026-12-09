import React from "react";
import { render } from "@react-email/render";
import { beforeEach, describe, expect, it, vi } from "vitest";

const sendTemplateEmail = vi.hoisted(() => vi.fn());
vi.mock("../email-templates/send-email", () => ({ sendTemplateEmail }));

import { template as confirmationTemplate } from "../email-templates/event-quote-confirmation";
import { template as ownerTemplate } from "../email-templates/event-quote-owner-alert";
import { confirmationEmailData, ownerAlertEmailData } from "./event-quotes.email";
import { eventQuoteSchema, todayInManila } from "./event-quotes.schema";
import { notifyOwnerOfEventQuote } from "./event-quotes.server";

const saved = { id: "11111111-2222-4333-8444-555555555555", reference: "EQ-2026-0042", created_at: "2026-12-09T03:30:00Z" };

const request = () =>
  eventQuoteSchema.parse({
    name: "Ana Reyes",
    event_type: "Birthday",
    event_date: todayInManila(new Date(Date.now() + 36 * 60 * 60 * 1000)),
    start_time: "15:00",
    venue: "FREETEXT-VENUE",
    city: "Angeles",
    email: "ana@example.com",
    phone: "0917 123 4567",
    service: "Pick & Press booth",
    package: "Signature",
    theme: "FREETEXT-THEME",
    items: [{ item: "Tote bag", sizes: ["S", "M"], qty: 60, detail: "FREETEXT-DETAIL" }],
    prints: ["4R print"],
    notes: "FREETEXT-NOTES",
  });

describe("event quote emails", () => {
  beforeEach(() => {
    sendTemplateEmail.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("never echoes notes, theme, venue or item detail to the customer", async () => {
    const data = confirmationEmailData(saved, request());
    const html = await render(React.createElement(confirmationTemplate.component, data));
    expect(html).not.toContain("FREETEXT");
    expect(JSON.stringify(data)).not.toContain("FREETEXT");
    for (const expected of ["Hi Ana,", "EQ-2026-0042", "Signature", "Angeles", "Tote bag", "Qty 60", "4R print", "3:00 PM"]) {
      expect(html).toContain(expected);
    }
    expect(confirmationTemplate.subject(data)).toBe("We got your quote request EQ-2026-0042 – Craft & Cling");
  });

  it("shows the owner every field, with a dash for empty ones and the admin link", async () => {
    const data = ownerAlertEmailData(saved, request());
    const html = await render(React.createElement(ownerTemplate.component, data));
    for (const expected of ["FREETEXT-VENUE", "FREETEXT-THEME", "FREETEXT-DETAIL", "FREETEXT-NOTES", "ana@example.com", "—"]) {
      expect(html).toContain(expected);
    }
    expect(html).toContain(`https://craftandcling.shop/portal-admin/event-quotes/${saved.id}`);
    expect(ownerTemplate.subject(data)).toBe(`New event quote request EQ-2026-0042 – Ana Reyes, ${data.eventDate}`);
    expect(ownerTemplate.to).toBe("craftandcling.admin@gmail.com");
  });

  it("sends both emails with the right reply-to and idempotency keys", async () => {
    sendTemplateEmail.mockResolvedValue({ sent: true });
    await notifyOwnerOfEventQuote(saved, request());
    expect(sendTemplateEmail).toHaveBeenCalledTimes(2);
    expect(sendTemplateEmail).toHaveBeenCalledWith(
      "event-quote-owner-alert",
      "craftandcling.admin@gmail.com",
      expect.objectContaining({ replyTo: "ana@example.com", idempotencyKey: `event-quote-owner-${saved.id}` }),
    );
    expect(sendTemplateEmail).toHaveBeenCalledWith(
      "event-quote-confirmation",
      "ana@example.com",
      expect.objectContaining({ replyTo: "craftandcling.admin@gmail.com", idempotencyKey: `event-quote-confirm-${saved.id}` }),
    );
  });

  it("never throws when a send fails, and still attempts the other email", async () => {
    sendTemplateEmail.mockImplementation(async (name: string) => {
      if (name === "event-quote-owner-alert") throw new Error("boom");
      return { sent: true };
    });
    await expect(notifyOwnerOfEventQuote(saved, request())).resolves.toBeUndefined();
    expect(sendTemplateEmail).toHaveBeenCalledTimes(2);

    sendTemplateEmail.mockReset();
    sendTemplateEmail.mockRejectedValue(new Error("boom"));
    await expect(notifyOwnerOfEventQuote(saved, request())).resolves.toBeUndefined();
    expect(sendTemplateEmail).toHaveBeenCalledTimes(2);
  });
});
