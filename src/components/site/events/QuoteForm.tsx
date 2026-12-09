// The event quote form. Options (event types, services, packages, items,
// sizes, prints) come from the published `events` content. Validation uses
// the same schema as the server.

import { useMutation } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { CONTACT } from "@/content/site";
import { submitEventQuote } from "@/lib/event-quotes/event-quotes.functions";
import {
  QUOTE_LIMITS,
  THANKS_STORAGE_KEY,
  eventQuoteSchema,
  fieldErrors,
  todayInManila,
  type EventQuoteInput,
  type ThanksSummary,
} from "@/lib/event-quotes/event-quotes.schema";
import { enabledPackages, type EventsContent, type ServiceKey } from "@/lib/storefront/events-content";
import { PREVIEW_FORM_NOTE, useStudioPreview } from "@/lib/studio-preview/context";
import { sendQuoteRequest } from "./quote-submit";
import { btnPrimary } from "./ui";

const NOT_SURE = "Not sure yet";
const focus = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cyan";
const inputBase = `w-full min-h-12 rounded-xl border-2 bg-card px-3.5 py-3 text-base text-ink ${focus}`;
const inputClass = (bad: boolean) => `${inputBase} ${bad ? "border-destructive" : "border-ink/15"}`;
const labelClass = "mb-1.5 block font-black text-ink";
const hintClass = "mt-1 text-sm text-ink/70";

type ItemState = { checked: boolean; sizes: string[]; qty: string; detail: string };
const EMPTY_ITEM: ItemState = { checked: false, sizes: [], qty: "", detail: "" };

export function packageOptions(events: EventsContent, service: ServiceKey): string[] {
  if (service === "pick-press") return [...enabledPackages(events.packages.pickPress).map((p) => p.name), NOT_SURE];
  if (service === "photo-booth") return [...enabledPackages(events.packages.photoBooth).map((p) => p.name), NOT_SURE];
  if (service === "print") return ["Not applicable"];
  return [NOT_SURE];
}

function defaultPackage(options: string[], wanted?: string): string {
  if (wanted) {
    const match = options.find((o) => o.toLowerCase() === wanted.toLowerCase());
    if (match) return match;
  }
  return options.includes(NOT_SURE) ? NOT_SURE : (options[0] ?? "");
}

function toggle(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function wholeNumber(raw: string): number | null {
  const n = Number(raw);
  return raw.trim() !== "" && Number.isInteger(n) && n >= 1 && n <= QUOTE_LIMITS.maxQty ? n : null;
}

function Field({
  id,
  label,
  required,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="mb-[18px]">
      <label htmlFor={id} className={labelClass}>
        {label}
        {required && (
          <>
            {" "}
            <span className="text-magenta" aria-hidden="true">
              *
            </span>
          </>
        )}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className={hintClass}>
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm font-bold text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function describedBy(id: string, hint: boolean, error: boolean): string | undefined {
  const ids = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ");
  return ids || undefined;
}

function Chip({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="relative cursor-pointer">
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={onChange} />
      <span className="inline-flex min-h-11 items-center rounded-full border-2 border-ink/15 bg-card px-4 py-2 font-bold text-ink peer-checked:border-magenta peer-checked:bg-magenta peer-checked:text-cream peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-cyan">
        {label}
      </span>
    </label>
  );
}

export function QuoteForm({
  events,
  initialService,
  initialPackage,
}: {
  events: EventsContent;
  initialService?: string;
  initialPackage?: string;
}) {
  const navigate = useNavigate();
  const submit = useServerFn(submitEventQuote);
  // Inside the Craft Studio live preview this form never sends.
  const preview = useStudioPreview();

  const services = useMemo(() => events.form.services.filter((s) => s.enabled), [events.form.services]);
  const formItems = useMemo(() => events.form.items.filter((i) => i.enabled), [events.form.items]);
  const firstService: ServiceKey =
    services.find((s) => s.key === initialService)?.key ?? services[0]?.key ?? "unsure";

  const [v, setV] = useState({
    name: "",
    event_type: "",
    event_date: "",
    start_time: "",
    venue: "",
    city: "",
    theme: "",
    guests: "",
    email: "",
    phone: "",
    notes: "",
    website: "",
  });
  const [service, setService] = useState<ServiceKey>(firstService);
  const [pkg, setPkg] = useState(() => defaultPackage(packageOptions(events, firstService), initialPackage));
  const [items, setItems] = useState<Record<string, ItemState>>({});
  const [prints, setPrints] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [attempted, setAttempted] = useState(false);
  const [sendError, setSendError] = useState(false);

  const showItems = service === "pick-press" || service === "bundle";
  const showPrints = service === "photo-booth" || service === "bundle";
  const pkgOptions = packageOptions(events, service);
  const serviceLabel = services.find((s) => s.key === service)?.label ?? "";

  const buildPayload = (state = v): EventQuoteInput => ({
    name: state.name,
    event_type: state.event_type,
    event_date: state.event_date,
    start_time: state.start_time,
    venue: state.venue,
    city: state.city,
    email: state.email,
    phone: state.phone,
    service: serviceLabel,
    package: pkg,
    theme: state.theme,
    expected_guests: state.guests.trim() === "" ? null : Number(state.guests),
    items: showItems
      ? formItems
          .filter((i) => items[i.id]?.checked)
          .map((i) => {
            const s = items[i.id] ?? EMPTY_ITEM;
            return {
              item: i.name,
              sizes: s.sizes.filter((z) => i.sizes.includes(z)),
              qty: wholeNumber(s.qty),
              detail: i.askDetail ? s.detail.trim().slice(0, QUOTE_LIMITS.detail) : "",
            };
          })
      : [],
    prints: showPrints ? prints.filter((p) => events.form.prints.includes(p)) : [],
    notes: state.notes,
    source_page: typeof window === "undefined" ? "" : `${window.location.pathname}${window.location.search}`.slice(0, 200),
    website: state.website,
  });

  const validate = (state = v) => {
    const parsed = eventQuoteSchema.safeParse(buildPayload(state));
    const next = parsed.success ? {} : fieldErrors(parsed.error);
    setErrors(next);
    return parsed;
  };

  const set = (key: keyof typeof v) => (value: string) => {
    const next = { ...v, [key]: value };
    setV(next);
    if (attempted) validate(next);
  };

  const changeService = (key: ServiceKey) => {
    setService(key);
    setPkg(defaultPackage(packageOptions(events, key)));
    // Answers for a block that no longer applies are cleared, never sent.
    if (!(key === "pick-press" || key === "bundle")) setItems({});
    if (!(key === "photo-booth" || key === "bundle")) setPrints([]);
  };

  const updateItem = (id: string, patch: Partial<ItemState>) =>
    setItems((prev) => ({ ...prev, [id]: { ...(prev[id] ?? EMPTY_ITEM), ...patch } }));

  const mutation = useMutation({
    mutationFn: (payload: EventQuoteInput) => sendQuoteRequest({ preview: preview.active, submit, payload }),
    onSuccess: (res, payload) => {
      if (!res.ok) {
        setSendError(true);
        return;
      }
      const summary: ThanksSummary = {
        reference: res.reference,
        name: payload.name.trim(),
        event_type: payload.event_type,
        event_date: payload.event_date,
        start_time: payload.start_time,
        venue: payload.venue.trim(),
        city: payload.city.trim(),
        email: payload.email.trim(),
        service: payload.service ?? "",
        package: payload.package ?? "",
        theme: (payload.theme ?? "").trim(),
        items: (payload.items ?? []).map((i) => ({ item: i.item, sizes: i.sizes ?? [], qty: i.qty ?? null, detail: i.detail ?? "" })),
        prints: payload.prints ?? [],
      };
      try {
        window.sessionStorage.setItem(THANKS_STORAGE_KEY, JSON.stringify(summary));
      } catch {
        // Private browsing: the thanks page falls back to its general message.
      }
      void navigate({ to: "/quote/thanks", search: res.reference ? { ref: res.reference } : {} });
    },
    onError: () => setSendError(true),
  });

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (preview.active) return;
    setAttempted(true);
    setSendError(false);
    const parsed = validate();
    if (!parsed.success) {
      const first = parsed.error.issues[0]?.path[0];
      const idFor: Record<string, string> = { expected_guests: "q-guests" };
      const el = document.getElementById(idFor[String(first)] ?? `q-${String(first)}`);
      el?.focus();
      return;
    }
    mutation.mutate(buildPayload());
  };

  const err = (key: string) => errors[key];

  return (
    <form onSubmit={onSubmit} noValidate className="mt-[26px] max-w-[680px]" aria-label="Request a quote" {...(preview.active ? { "data-studio-preview-form": "" } : {})}>
      <Field id="q-name" label="Your name" required error={err("name")}>
        <input
          id="q-name"
          autoComplete="name"
          maxLength={QUOTE_LIMITS.text}
          value={v.name}
          onChange={(e) => set("name")(e.target.value)}
          aria-required="true"
          aria-invalid={!!err("name")}
          aria-describedby={describedBy("q-name", false, !!err("name"))}
          className={inputClass(!!err("name"))}
        />
      </Field>

      <Field id="q-event_type" label="Event type" required error={err("event_type")}>
        <select
          id="q-event_type"
          value={v.event_type}
          onChange={(e) => set("event_type")(e.target.value)}
          aria-required="true"
          aria-invalid={!!err("event_type")}
          aria-describedby={describedBy("q-event_type", false, !!err("event_type"))}
          className={inputClass(!!err("event_type"))}
        >
          <option value="">Choose one</option>
          {events.form.eventTypes.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </Field>

      <div className="grid gap-x-3.5 sm:grid-cols-2">
        <Field id="q-event_date" label="Event date" required error={err("event_date")}>
          <input
            id="q-event_date"
            type="date"
            min={todayInManila()}
            value={v.event_date}
            onChange={(e) => set("event_date")(e.target.value)}
            aria-required="true"
            aria-invalid={!!err("event_date")}
            aria-describedby={describedBy("q-event_date", false, !!err("event_date"))}
            className={inputClass(!!err("event_date"))}
          />
        </Field>
        <Field id="q-start_time" label="Start time" required error={err("start_time")}>
          <input
            id="q-start_time"
            type="time"
            value={v.start_time}
            onChange={(e) => set("start_time")(e.target.value)}
            aria-required="true"
            aria-invalid={!!err("start_time")}
            aria-describedby={describedBy("q-start_time", false, !!err("start_time"))}
            className={inputClass(!!err("start_time"))}
          />
        </Field>
      </div>

      <div className="grid gap-x-3.5 sm:grid-cols-2">
        <Field id="q-venue" label="Venue" required error={err("venue")}>
          <input
            id="q-venue"
            maxLength={QUOTE_LIMITS.text}
            value={v.venue}
            onChange={(e) => set("venue")(e.target.value)}
            aria-required="true"
            aria-invalid={!!err("venue")}
            aria-describedby={describedBy("q-venue", false, !!err("venue"))}
            className={inputClass(!!err("venue"))}
          />
        </Field>
        <Field id="q-city" label="City" required error={err("city")}>
          <input
            id="q-city"
            placeholder="e.g. Angeles"
            autoComplete="address-level2"
            maxLength={QUOTE_LIMITS.text}
            value={v.city}
            onChange={(e) => set("city")(e.target.value)}
            aria-required="true"
            aria-invalid={!!err("city")}
            aria-describedby={describedBy("q-city", false, !!err("city"))}
            className={inputClass(!!err("city"))}
          />
        </Field>
      </div>

      <div className="mb-[18px] rounded-2xl border-2 border-yellow bg-yellow/15 p-[18px]">
        <label htmlFor="q-theme" className={labelClass}>
          Theme
        </label>
        <input
          id="q-theme"
          placeholder="e.g. monster trucks, princess, company colours. Not sure yet is fine"
          maxLength={QUOTE_LIMITS.text}
          value={v.theme}
          onChange={(e) => set("theme")(e.target.value)}
          aria-describedby="q-theme-hint"
          className={inputClass(false)}
        />
        <p id="q-theme-hint" className={hintClass}>
          Not sure yet is fine. Matching your theme is what we do best.
        </p>
      </div>

      <div className="grid gap-x-3.5 sm:grid-cols-2">
        <Field id="q-service" label="Service">
          <select id="q-service" value={service} onChange={(e) => changeService(e.target.value as ServiceKey)} className={inputClass(false)}>
            {services.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        <Field id="q-package" label="Package">
          <select id="q-package" value={pkg} onChange={(e) => setPkg(e.target.value)} className={inputClass(false)}>
            {pkgOptions.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {showItems && formItems.length > 0 && (
        <fieldset className="mb-[18px] rounded-2xl border-2 border-ink/15 bg-card p-[18px]">
          <legend className="px-1.5 text-lg font-black text-ink">Pick &amp; Press items</legend>
          <p className="mb-1.5 text-sm text-ink/70">
            Tick the items you&apos;d like your guests to choose from. Sizes are in inches. Not sure yet? Leave it and
            we&apos;ll suggest options in your quote.
          </p>
          {formItems.map((item) => {
            const s = items[item.id] ?? EMPTY_ITEM;
            const base = `q-item-${item.id}`;
            return (
              <div key={item.id} className="border-t border-ink/10 py-2.5">
                <label className="flex min-h-11 cursor-pointer items-center gap-3 font-black text-ink">
                  <input
                    type="checkbox"
                    id={base}
                    checked={s.checked}
                    onChange={(e) => updateItem(item.id, e.target.checked ? { checked: true } : { ...EMPTY_ITEM })}
                    aria-expanded={s.checked}
                    aria-controls={`${base}-more`}
                    className={`size-[22px] shrink-0 accent-magenta ${focus}`}
                  />
                  {item.name}
                </label>
                {s.checked && (
                  <div id={`${base}-more`} className="pt-1 pb-1.5 pl-[34px]">
                    {item.sizes.length > 0 ? (
                      <div role="group" aria-labelledby={`${base}-sizes`} className="mb-3">
                        <div id={`${base}-sizes`} className="mb-2 text-[15px] font-bold text-ink">
                          Size (inches), pick one or more
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {item.sizes.map((size) => (
                            <Chip
                              key={size}
                              label={size}
                              checked={s.sizes.includes(size)}
                              onChange={() => updateItem(item.id, { sizes: toggle(s.sizes, size) })}
                            />
                          ))}
                        </div>
                      </div>
                    ) : item.askDetail ? (
                      <div className="mb-2">
                        <label htmlFor={`${base}-detail`} className={labelClass}>
                          What would you like?
                        </label>
                        <input
                          id={`${base}-detail`}
                          placeholder="e.g. fans, aprons"
                          maxLength={QUOTE_LIMITS.detail}
                          value={s.detail}
                          onChange={(e) => updateItem(item.id, { detail: e.target.value })}
                          className={inputClass(false)}
                        />
                      </div>
                    ) : (
                      <p className="mb-2.5 text-sm text-ink/70">Sizes are confirmed in your quote.</p>
                    )}
                    <div className="max-w-[180px]">
                      <label htmlFor={`${base}-qty`} className={labelClass}>
                        How many? <span className="font-normal">(optional)</span>
                      </label>
                      <input
                        id={`${base}-qty`}
                        type="number"
                        min={1}
                        max={QUOTE_LIMITS.maxQty}
                        inputMode="numeric"
                        value={s.qty}
                        onChange={(e) => updateItem(item.id, { qty: e.target.value })}
                        className={inputClass(false)}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </fieldset>
      )}

      {showPrints && events.form.prints.length > 0 && (
        <fieldset className="mb-[18px] rounded-2xl border-2 border-ink/15 bg-card p-[18px]">
          <legend className="px-1.5 text-lg font-black text-ink">Photo booth prints</legend>
          <p className="mb-2 text-sm text-ink/70">
            Pick one or more print options. Not sure yet? Leave it and we&apos;ll explain the options in your quote.
          </p>
          <div className="flex flex-wrap gap-2">
            {events.form.prints.map((p) => (
              <Chip key={p} label={p} checked={prints.includes(p)} onChange={() => setPrints((prev) => toggle(prev, p))} />
            ))}
          </div>
        </fieldset>
      )}

      <Field id="q-guests" label="Expected guests" hint="Optional. Helps us quote souvenir numbers." error={err("expected_guests")}>
        <input
          id="q-guests"
          type="number"
          min={1}
          inputMode="numeric"
          value={v.guests}
          onChange={(e) => set("guests")(e.target.value)}
          aria-invalid={!!err("expected_guests")}
          aria-describedby={describedBy("q-guests", true, !!err("expected_guests"))}
          className={inputClass(!!err("expected_guests"))}
        />
      </Field>

      <div className="grid gap-x-3.5 sm:grid-cols-2">
        <Field id="q-email" label="Email" required hint="We'll send your quote here." error={err("email")}>
          <input
            id="q-email"
            type="email"
            autoComplete="email"
            maxLength={255}
            value={v.email}
            onChange={(e) => set("email")(e.target.value)}
            aria-required="true"
            aria-invalid={!!err("email")}
            aria-describedby={describedBy("q-email", true, !!err("email"))}
            className={inputClass(!!err("email"))}
          />
        </Field>
        <Field id="q-phone" label="Contact number" required hint="Mobile or Viber." error={err("phone")}>
          <input
            id="q-phone"
            type="tel"
            autoComplete="tel"
            placeholder="0917 123 4567"
            maxLength={40}
            value={v.phone}
            onChange={(e) => set("phone")(e.target.value)}
            aria-required="true"
            aria-invalid={!!err("phone")}
            aria-describedby={describedBy("q-phone", true, !!err("phone"))}
            className={inputClass(!!err("phone"))}
          />
        </Field>
      </div>

      <Field id="q-notes" label="Anything else we should know?" error={err("notes")}>
        <textarea
          id="q-notes"
          maxLength={QUOTE_LIMITS.notes}
          value={v.notes}
          onChange={(e) => set("notes")(e.target.value)}
          aria-invalid={!!err("notes")}
          aria-describedby={describedBy("q-notes", false, !!err("notes"))}
          className={`${inputClass(!!err("notes"))} min-h-[110px]`}
        />
      </Field>

      {/* Honeypot: off-screen, skipped by keyboards and screen readers. */}
      <div className="absolute -left-[9999px]" aria-hidden="true">
        <label htmlFor="q-website">Website</label>
        <input id="q-website" name="website" tabIndex={-1} autoComplete="off" value={v.website} onChange={(e) => set("website")(e.target.value)} />
      </div>

      {sendError && (
        <div role="alert" className="mb-4 rounded-xl border-2 border-destructive bg-card p-4 text-ink">
          <p className="font-black">We couldn&apos;t send your request just now.</p>
          <p className="mt-1">
            Your details are still here, so please try again, or{" "}
            <a href={CONTACT.messengerUrl} target="_blank" rel="noopener noreferrer" className="font-bold text-magenta underline">
              message us on Messenger
            </a>
            .
          </p>
        </div>
      )}

      {preview.active && (
        <p role="note" className="mb-3 max-w-fit rounded-lg border border-ink/20 bg-card px-3 py-2 text-sm font-bold text-ink">
          {PREVIEW_FORM_NOTE}
        </p>
      )}
      <button type="submit" disabled={mutation.isPending} className={`${btnPrimary} disabled:opacity-60`}>
        {mutation.isPending ? "Sending…" : "Send my request"}
      </button>
      <p className="mt-3 text-sm text-ink/70">
        We use these details only to reply to your request.{" "}
        <Link to="/privacy" className={`font-bold text-ink underline ${focus}`}>
          Privacy notice
        </Link>
      </p>
    </form>
  );
}
