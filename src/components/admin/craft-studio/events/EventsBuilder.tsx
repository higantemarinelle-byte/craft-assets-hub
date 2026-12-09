// Craft Studio · Events site. Edits the theme's `events` slice through the
// same draft -> Save draft -> Publish flow as the other builders, so version
// snapshots and rollback cover it. No price fields by design.

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { newId } from "@/lib/storefront/site-config";
import { adminUpdateAsset, resolvePublicAssets } from "@/lib/storefront/assets.functions";
import {
  COLLAGE_BUNDLED,
  PICK_PRESS_BUNDLED,
  STEP_BUNDLED,
  STRIP_BUNDLED,
  THEME_BLOCK_BUNDLED,
  stepPhotoAlt,
  type EventsContent,
  type EventsImageSlot,
  type EventsPackage,
} from "@/lib/storefront/events-content";
import { BUNDLED_PHOTOS } from "@/lib/storefront/event-photos";

import { MediaPicker } from "../MediaPicker";
import { BuilderHeader } from "../site-editor/BuilderHeader";
import { useThemeDraft } from "../site-editor/useThemeDraft";
import { previewTargetForEventsTab } from "@/lib/studio-preview/pages";
import { StudioLivePreview } from "../preview/StudioLivePreview";
import { EventsSiteNotice } from "./EventsSiteNotice";
import { AreaField, LinesField, ListEditor, Section, SwitchRow, TextField } from "./fields";

type SetEvents = (fn: (e: EventsContent) => EventsContent) => void;

export function EventsBuilder() {
  const { draft, dirty, busy, isLoading, error, update, save, publish } = useThemeDraft();
  const [tab, setTab] = useState<string>("home");
  const [mobilePane, setMobilePane] = useState<"edit" | "preview">("edit");
  const [previewExpanded, setPreviewExpanded] = useState(false);

  if (error) return <div className="text-sm text-destructive">Failed to load theme.</div>;
  if (isLoading || !draft) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading events content…
      </div>
    );
  }

  const events = draft.events;
  const setEvents: SetEvents = (fn) => update((t) => ({ ...t, events: fn(t.events) }));

  return (
    <div className="flex h-[calc(100dvh-6.5rem)] flex-col md:h-[calc(100dvh-7.5rem)]">
      <div className="shrink-0">
        <BuilderHeader
          title="Events site"
          subtitle="Craft Studio · Homepage, Pick & Press page, packages, FAQs, quote form and gallery"
          dirty={dirty}
          busy={busy}
          onSave={save}
          onPublish={publish}
        />
      </div>

      {/* Small screens: one pane at a time */}
      <div className="mb-3 flex shrink-0 gap-1 lg:hidden">
        <Button size="sm" variant={mobilePane === "edit" ? "default" : "outline"} onClick={() => setMobilePane("edit")} className="flex-1">Edit</Button>
        <Button size="sm" variant={mobilePane === "preview" ? "default" : "outline"} onClick={() => setMobilePane("preview")} className="flex-1">Preview</Button>
      </div>

      {/* Workspace: editor | live preview, each scrolls on its own */}
      <div className="flex min-h-0 flex-1 gap-4 overflow-hidden">
        {!previewExpanded && (
          <div className={`${mobilePane === "edit" ? "flex" : "hidden"} min-h-0 w-full shrink-0 flex-col lg:flex lg:w-[460px] xl:w-[560px]`}>
            <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden pr-1">
              <EventsSiteNotice about="events" />
              <Tabs value={tab} onValueChange={setTab}>
                <TabsList className="h-auto flex-wrap justify-start">
                  <TabsTrigger value="home">Home</TabsTrigger>
                  <TabsTrigger value="services">Services and steps</TabsTrigger>
                  <TabsTrigger value="pick-press">Pick &amp; Press page</TabsTrigger>
                  <TabsTrigger value="packages">Packages</TabsTrigger>
                  <TabsTrigger value="faq">FAQ</TabsTrigger>
                  <TabsTrigger value="print">Print services</TabsTrigger>
                  <TabsTrigger value="form">Quote form</TabsTrigger>
                  <TabsTrigger value="gallery">Gallery</TabsTrigger>
                </TabsList>

                <TabsContent value="home" className="mt-4 space-y-4">
                  <HomeTab events={events} setEvents={setEvents} />
                </TabsContent>
                <TabsContent value="services" className="mt-4 space-y-4">
                  <ServicesTab events={events} setEvents={setEvents} />
                </TabsContent>
                <TabsContent value="pick-press" className="mt-4 space-y-4">
                  <PickPressTab events={events} setEvents={setEvents} />
                </TabsContent>
                <TabsContent value="packages" className="mt-4 space-y-4">
                  <PackagesTab events={events} setEvents={setEvents} />
                </TabsContent>
                <TabsContent value="faq" className="mt-4 space-y-4">
                  <FaqTab events={events} setEvents={setEvents} />
                </TabsContent>
                <TabsContent value="print" className="mt-4 space-y-4">
                  <PrintTab events={events} setEvents={setEvents} />
                </TabsContent>
                <TabsContent value="form" className="mt-4 space-y-4">
                  <FormTab events={events} setEvents={setEvents} />
                </TabsContent>
                <TabsContent value="gallery" className="mt-4 space-y-4">
                  <GalleryTab events={events} setEvents={setEvents} />
                </TabsContent>
              </Tabs>
            </div>
          </div>
        )}

        <div className={`${mobilePane === "preview" ? "flex" : "hidden"} min-h-0 min-w-0 flex-1 flex-col lg:flex`}>
          <StudioLivePreview
            theme={draft}
            target={previewTargetForEventsTab(tab)}
            targetKey={tab}
            expanded={previewExpanded}
            onToggleExpanded={() => setPreviewExpanded((v) => !v)}
            splitFrom="lg"
          />
        </div>
      </div>
    </div>
  );
}

type TabProps = { events: EventsContent; setEvents: SetEvents };

function setHome<K extends keyof EventsContent["home"]>(setEvents: SetEvents, key: K, value: EventsContent["home"][K]) {
  setEvents((e) => ({ ...e, home: { ...e.home, [key]: value } }));
}

/** Thumbnail of a chosen library photo, with a warning when visitors can't see it. */
function AssetThumb({ assetId }: { assetId: string }) {
  const qc = useQueryClient();
  const updateAsset = useServerFn(adminUpdateAsset);
  const [saving, setSaving] = useState(false);
  const q = useQuery({
    queryKey: ["storefront-assets", assetId],
    queryFn: async () => (await resolvePublicAssets({ data: { ids: [assetId] } })).assets[0] ?? null,
    staleTime: 5 * 60_000,
  });
  if (q.isLoading) return <div className="h-16 w-24 animate-pulse rounded bg-slate-200" />;
  if (!q.data?.url) {
    const showOnWebsite = async () => {
      setSaving(true);
      try {
        await updateAsset({ data: { id: assetId, isPublic: true } });
        await qc.invalidateQueries({ queryKey: ["storefront-assets"] });
        qc.invalidateQueries({ queryKey: ["craft-assets"] });
      } catch {
        toast.error("That change could not be saved. Please try again.");
      } finally {
        setSaving(false);
      }
    };
    return (
      <div className="max-w-xs rounded border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">
        <p>This photo isn&apos;t marked Public in the Media Library, so visitors won&apos;t see it.</p>
        <Button type="button" variant="outline" size="sm" className="mt-2" disabled={saving} onClick={showOnWebsite}>
          {saving ? "Saving…" : "Show it on the website"}
        </Button>
      </div>
    );
  }
  return <img src={q.data.url} alt="" className="h-16 w-24 rounded object-cover" />;
}

/** One fixed photo spot: built-in photo until one is chosen from the library. */
function PhotoSlotField({
  label,
  bundledId,
  slot,
  onChange,
}: {
  label: string;
  bundledId: string;
  slot: EventsImageSlot;
  onChange: (patch: Partial<EventsImageSlot>) => void;
}) {
  const bundled = BUNDLED_PHOTOS[bundledId]?.sources[0]?.url;
  return (
    <div className="rounded-md border border-ink/15 bg-white p-3">
      <div className="mb-2 text-sm font-semibold">{label}</div>
      <div className="flex flex-wrap items-start gap-3">
        {slot.assetId ? <AssetThumb assetId={slot.assetId} /> : bundled ? <img src={bundled} alt="" className="h-16 w-24 rounded object-cover" /> : null}
        <div className="flex flex-wrap gap-2">
          <MediaPicker value={null} onChange={(val) => onChange({ assetId: val?.assetId ?? null })} triggerLabel="Choose from library" />
          {slot.assetId && (
            <Button type="button" variant="outline" size="sm" onClick={() => onChange({ assetId: null })}>
              Use built-in photo
            </Button>
          )}
        </div>
      </div>
      <div className="mt-3">
        <TextField label="Description for screen readers" value={slot.alt} max={200} onChange={(v) => onChange({ alt: v })} />
      </div>
    </div>
  );
}

function HomeTab({ events, setEvents }: TabProps) {
  const hero = events.home.hero;
  const setHero = (patch: Partial<typeof hero>) => setHome(setEvents, "hero", { ...hero, ...patch });
  const setSlot = (i: number, patch: Partial<(typeof hero.collage)[number]>) =>
    setHero({ collage: hero.collage.map((s, idx) => (idx === i ? { ...s, ...patch } : s)) });
  const cta = events.home.cta;

  return (
    <>
      <Section title="Hero">
        <TextField label="Eyebrow" value={hero.eyebrow} onChange={(v) => setHero({ eyebrow: v })} />
        <TextField label="Headline" value={hero.headline} onChange={(v) => setHero({ headline: v })} />
        <AreaField label="Body" value={hero.body} onChange={(v) => setHero({ body: v })} />
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label="Main button label (opens the quote form)" value={hero.primaryLabel} onChange={(v) => setHero({ primaryLabel: v })} />
          <TextField label="Second button label (opens How it works)" value={hero.secondaryLabel} onChange={(v) => setHero({ secondaryLabel: v })} />
        </div>
        <TextField label="Sticker text (leave empty to hide)" value={hero.sticker} onChange={(v) => setHero({ sticker: v })} />
      </Section>

      <Section title="Hero collage photos" hint="Three photos. Leave a slot on the built-in photo or choose one from the Media Library.">
        {hero.collage.map((slot, i) => {
          const bundled = BUNDLED_PHOTOS[COLLAGE_BUNDLED[i] ?? "04"]?.sources[0]?.url;
          return (
            <div key={i} className="rounded-md border border-ink/15 bg-slate-50 p-3">
              <div className="mb-2 text-sm font-semibold">Photo {i + 1}</div>
              <div className="flex flex-wrap items-start gap-3">
                {slot.assetId ? <AssetThumb assetId={slot.assetId} /> : bundled ? <img src={bundled} alt="" className="h-16 w-24 rounded object-cover" /> : null}
                <div className="flex flex-wrap gap-2">
                  <MediaPicker value={null} onChange={(val) => setSlot(i, { assetId: val?.assetId ?? null })} triggerLabel="Choose from library" />
                  {slot.assetId && (
                    <Button type="button" variant="outline" size="sm" onClick={() => setSlot(i, { assetId: null })}>
                      Use built-in photo
                    </Button>
                  )}
                </div>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <TextField label="Caption under the photo" value={slot.caption} onChange={(v) => setSlot(i, { caption: v })} />
                <TextField label="Description for screen readers" value={slot.alt} max={200} onChange={(v) => setSlot(i, { alt: v })} />
              </div>
            </div>
          );
        })}
      </Section>

      <Section title="Photo strip" hint="The row of five photos on the homepage, in this order. Leave a slot on the built-in photo or choose one from the Media Library.">
        {events.home.strip.map((slot, i) => (
          <PhotoSlotField
            key={i}
            label={`Photo ${i + 1}`}
            bundledId={STRIP_BUNDLED[i]?.id ?? "06"}
            slot={slot}
            onChange={(patch) => setHome(setEvents, "strip", events.home.strip.map((x, idx) => (idx === i ? { ...x, ...patch } : x)))}
          />
        ))}
      </Section>

      <Section title="Service area line" hint="Shown under the hero buttons.">
        <AreaField label="Text" value={events.home.serviceArea} onChange={(v) => setHome(setEvents, "serviceArea", v)} rows={2} />
      </Section>

      <Section title="Closing band" hint="The coloured band above the footer on every page.">
        <TextField label="Heading" value={cta.heading} onChange={(v) => setHome(setEvents, "cta", { ...cta, heading: v })} />
        <AreaField label="Text" value={cta.text} onChange={(v) => setHome(setEvents, "cta", { ...cta, text: v })} rows={2} />
        <TextField label="Button label" value={cta.buttonLabel} onChange={(v) => setHome(setEvents, "cta", { ...cta, buttonLabel: v })} />
      </Section>
    </>
  );
}

function ServicesTab({ events, setEvents }: TabProps) {
  const home = events.home;
  const CARD_NAMES = ["Card 1 (links to Pick & Press)", "Card 2 (links to Photo Booth)", "Card 3 (links to Packages)"];
  return (
    <>
      <Section title="Three service cards">
        <TextField label="Section heading" value={home.servicesHeading} onChange={(v) => setHome(setEvents, "servicesHeading", v)} />
        {home.serviceCards.map((card, i) => {
          const patch = (p: Partial<typeof card>) =>
            setHome(setEvents, "serviceCards", home.serviceCards.map((c, idx) => (idx === i ? { ...c, ...p } : c)));
          return (
            <div key={i} className="space-y-3 rounded-md border border-ink/15 bg-slate-50 p-3">
              <div className="text-sm font-semibold">{CARD_NAMES[i]}</div>
              <TextField label="Title" value={card.title} onChange={(v) => patch({ title: v })} />
              <AreaField label="Text" value={card.text} onChange={(v) => patch({ text: v })} rows={2} />
              <TextField label="Link label" value={card.linkLabel} onChange={(v) => patch({ linkLabel: v })} />
            </div>
          );
        })}
      </Section>

      <Section title="How it works" hint="Three steps, shown on the homepage and the Pick & Press page. Each step has a photo.">
        <TextField label="Section heading" value={home.stepsHeading} onChange={(v) => setHome(setEvents, "stepsHeading", v)} />
        <AreaField label="Intro line" value={home.stepsLead} onChange={(v) => setHome(setEvents, "stepsLead", v)} rows={2} />
        {home.steps.map((step, i) => {
          const patch = (p: Partial<typeof step>) => {
            const next = { ...step, ...p };
            // The photo description follows the step's wording until the owner writes their own.
            if (p.alt === undefined && step.alt === stepPhotoAlt(i, step)) next.alt = stepPhotoAlt(i, next);
            setHome(setEvents, "steps", home.steps.map((s, idx) => (idx === i ? next : s)));
          };
          return (
            <div key={i} className="space-y-3 rounded-md border border-ink/15 bg-slate-50 p-3">
              <div className="text-sm font-semibold">Step {i + 1}</div>
              <TextField label="Title" value={step.title} onChange={(v) => patch({ title: v })} />
              <AreaField label="Text" value={step.text} onChange={(v) => patch({ text: v })} rows={2} />
              <PhotoSlotField label="Step photo" bundledId={STEP_BUNDLED[i] ?? "03"} slot={step} onChange={patch} />
            </div>
          );
        })}
      </Section>

      <Section title="Designed around your theme">
        <TextField label="Heading" value={home.themeBlock.heading} onChange={(v) => setHome(setEvents, "themeBlock", { ...home.themeBlock, heading: v })} />
        <AreaField label="First paragraph" value={home.themeBlock.lead} onChange={(v) => setHome(setEvents, "themeBlock", { ...home.themeBlock, lead: v })} />
        <AreaField label="Second paragraph" value={home.themeBlock.body} onChange={(v) => setHome(setEvents, "themeBlock", { ...home.themeBlock, body: v })} rows={2} />
        <PhotoSlotField
          label="Photo beside the text"
          bundledId={THEME_BLOCK_BUNDLED}
          slot={home.themeBlock.photo}
          onChange={(patch) => setHome(setEvents, "themeBlock", { ...home.themeBlock, photo: { ...home.themeBlock.photo, ...patch } })}
        />
      </Section>

      <Section title="Other homepage headings">
        <TextField label="Photo strip heading" value={home.galleryHeading} onChange={(v) => setHome(setEvents, "galleryHeading", v)} />
        <TextField label="Print services teaser heading" value={home.printTeaser.heading} onChange={(v) => setHome(setEvents, "printTeaser", { ...home.printTeaser, heading: v })} />
        <AreaField label="Print services teaser text" value={home.printTeaser.text} onChange={(v) => setHome(setEvents, "printTeaser", { ...home.printTeaser, text: v })} rows={2} />
        <TextField label="Print services teaser link label" value={home.printTeaser.linkLabel} onChange={(v) => setHome(setEvents, "printTeaser", { ...home.printTeaser, linkLabel: v })} />
      </Section>
    </>
  );
}

function PickPressTab({ events, setEvents }: TabProps) {
  const photo = events.pages.pickPress.photo;
  return (
    <Section title="Page photo" hint="The large photo at the top of the Pick & Press page.">
      <PhotoSlotField
        label="Top photo"
        bundledId={PICK_PRESS_BUNDLED}
        slot={photo}
        onChange={(patch) =>
          setEvents((e) => ({ ...e, pages: { ...e.pages, pickPress: { ...e.pages.pickPress, photo: { ...photo, ...patch } } } }))
        }
      />
    </Section>
  );
}

function PackageList({ list, onChange }: { list: EventsPackage[]; onChange: (l: EventsPackage[]) => void }) {
  return (
    <ListEditor
      items={list}
      onChange={onChange}
      max={12}
      addLabel="Add package"
      title={(p) => p.name}
      onAdd={() => ({ id: newId("pkg"), name: "New package", tag: "", inclusions: [], enabled: true })}
      render={(p, patch) => (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="Name" value={p.name} onChange={(v) => patch({ name: v })} />
            <TextField label="Tag (optional, highlights the card)" value={p.tag} onChange={(v) => patch({ tag: v })} />
          </div>
          <LinesField label="What's included" value={p.inclusions} onChange={(v) => patch({ inclusions: v })} maxLines={12} />
          <SwitchRow label="Show this package" checked={p.enabled} onChange={(v) => patch({ enabled: v })} />
        </>
      )}
    />
  );
}

function PackagesTab({ events, setEvents }: TabProps) {
  const p = events.packages;
  const set = (patch: Partial<typeof p>) => setEvents((e) => ({ ...e, packages: { ...e.packages, ...patch } }));
  return (
    <>
      <p className="text-sm text-muted-foreground">
        Packages never show a price. Every card has a &quot;Request a quote&quot; button, and the names here are the
        choices in the quote form.
      </p>
      <Section title="Packages page intro">
        <AreaField label="Text" value={p.intro} onChange={(v) => set({ intro: v })} />
      </Section>
      <Section title="Pick & Press packages">
        <PackageList list={p.pickPress} onChange={(l) => set({ pickPress: l })} />
        <AreaField label="Minimum and add-ons line" value={p.pickPressNote} onChange={(v) => set({ pickPressNote: v })} rows={2} />
      </Section>
      <Section title="Photo booth packages">
        <PackageList list={p.photoBooth} onChange={(l) => set({ photoBooth: l })} />
      </Section>
      <Section title="Bundle">
        <TextField label="Tag" value={p.bundle.tag} onChange={(v) => set({ bundle: { ...p.bundle, tag: v } })} />
        <TextField label="Title" value={p.bundle.title} onChange={(v) => set({ bundle: { ...p.bundle, title: v } })} />
        <AreaField label="Text" value={p.bundle.text} onChange={(v) => set({ bundle: { ...p.bundle, text: v } })} />
      </Section>
    </>
  );
}

function FaqTab({ events, setEvents }: TabProps) {
  return (
    <Section title="Good to know" hint="Shown on the Pick & Press page, in this order.">
      <ListEditor
        items={events.faqs}
        onChange={(faqs) => setEvents((e) => ({ ...e, faqs }))}
        max={30}
        addLabel="Add question"
        title={(f) => f.question}
        onAdd={() => ({ id: newId("faq"), question: "New question", answer: "Answer", enabled: true })}
        render={(f, patch) => (
          <>
            <TextField label="Question" value={f.question} onChange={(v) => patch({ question: v })} />
            <AreaField label="Answer" value={f.answer} onChange={(v) => patch({ answer: v })} />
            <SwitchRow label="Show this question" checked={f.enabled} onChange={(v) => patch({ enabled: v })} />
          </>
        )}
      />
    </Section>
  );
}

function PrintTab({ events, setEvents }: TabProps) {
  return (
    <Section title="Print services cards" hint="Shown on the Print Services page; the titles also appear on the homepage.">
      <ListEditor
        items={events.printServices}
        onChange={(printServices) => setEvents((e) => ({ ...e, printServices }))}
        max={12}
        addLabel="Add card"
        title={(c) => c.title}
        onAdd={() => ({ id: newId("print"), title: "New service", text: "", enabled: true })}
        render={(c, patch) => (
          <>
            <TextField label="Title" value={c.title} onChange={(v) => patch({ title: v })} />
            <AreaField label="Text" value={c.text} onChange={(v) => patch({ text: v })} rows={2} />
            <SwitchRow label="Show this card" checked={c.enabled} onChange={(v) => patch({ enabled: v })} />
          </>
        )}
      />
    </Section>
  );
}

function FormTab({ events, setEvents }: TabProps) {
  const form = events.form;
  const set = (patch: Partial<typeof form>) => setEvents((e) => ({ ...e, form: { ...e.form, ...patch } }));
  return (
    <>
      <Section title="Event types">
        <LinesField label="Choices" value={form.eventTypes} onChange={(v) => set({ eventTypes: v })} maxLines={20} />
      </Section>

      <Section
        title="Services"
        hint="The five services are fixed because the form shows different questions for each. You can rename or hide them. Package choices come from the Packages tab."
      >
        {form.services.map((s) => {
          const patch = (p: Partial<typeof s>) => set({ services: form.services.map((x) => (x.key === s.key ? { ...x, ...p } : x)) });
          return (
            <div key={s.key} className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              <TextField label="Label" value={s.label} max={80} onChange={(v) => patch({ label: v })} />
              <SwitchRow label="Show" checked={s.enabled} onChange={(v) => patch({ enabled: v })} />
            </div>
          );
        })}
      </Section>

      <Section title="Pick & Press items" hint="Shown when the service is Pick & Press or Bundle. Each item also asks an optional 'How many?'.">
        <ListEditor
          items={form.items}
          onChange={(items) => set({ items })}
          max={20}
          addLabel="Add item"
          title={(i) => i.name}
          onAdd={() => ({ id: newId("item"), name: "New item", sizes: [], askDetail: false, enabled: true })}
          render={(item, patch) => (
            <>
              <TextField label="Name" value={item.name} max={80} onChange={(v) => patch({ name: v })} />
              <LinesField
                label="Sizes"
                value={item.sizes}
                onChange={(v) => patch({ sizes: v })}
                maxLines={20}
                hint='One per line, in inches (e.g. 8 x 10). Leave empty to show "Sizes are confirmed in your quote."'
              />
              <SwitchRow label="Ask 'What would you like?' instead of sizes" checked={item.askDetail} onChange={(v) => patch({ askDetail: v })} />
              <SwitchRow label="Show this item" checked={item.enabled} onChange={(v) => patch({ enabled: v })} />
            </>
          )}
        />
      </Section>

      <Section title="Photo booth print options" hint="Shown when the service is Photo booth or Bundle.">
        <LinesField label="Choices" value={form.prints} onChange={(v) => set({ prints: v })} maxLines={10} />
      </Section>
    </>
  );
}

function GalleryTab({ events, setEvents }: TabProps) {
  const g = events.gallery;
  const set = (patch: Partial<typeof g>) => setEvents((e) => ({ ...e, gallery: { ...e.gallery, ...patch } }));
  return (
    <>
      <Section title="Gallery intro">
        <TextField label="Line under the heading" value={g.intro} max={600} onChange={(v) => set({ intro: v })} />
      </Section>
      <Section
        title="Gallery photos"
        hint="Choose photos from the Media Library. While this list is empty, the gallery shows the 10 built-in event photos. Only photos with “Show on the website” switched on in the Media Library show to visitors."
      >
        <div className="space-y-3">
          {g.photos.map((photo, i) => (
            <div key={photo.id} className="rounded-md border border-ink/15 bg-slate-50 p-3">
              <div className="flex flex-wrap items-start gap-3">
                <AssetThumb assetId={photo.assetId} />
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" disabled={i === 0} onClick={() => set({ photos: swap(g.photos, i, i - 1) })}>
                    Move up
                  </Button>
                  <Button type="button" variant="outline" size="sm" disabled={i === g.photos.length - 1} onClick={() => set({ photos: swap(g.photos, i, i + 1) })}>
                    Move down
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => set({ photos: g.photos.filter((x) => x.id !== photo.id) })}>
                    Remove
                  </Button>
                </div>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <TextField label="Caption" value={photo.caption} onChange={(v) => set({ photos: g.photos.map((x) => (x.id === photo.id ? { ...x, caption: v } : x)) })} />
                <TextField label="Description for screen readers" value={photo.alt} max={200} onChange={(v) => set({ photos: g.photos.map((x) => (x.id === photo.id ? { ...x, alt: v } : x)) })} />
              </div>
            </div>
          ))}
          {g.photos.length < 60 ? (
            <MediaPicker
              value={null}
              triggerLabel="Add photo from library"
              onChange={(val) => {
                if (!val) return;
                set({ photos: [...g.photos, { id: newId("gal"), assetId: val.assetId, alt: val.alt ?? "", caption: "" }] });
              }}
            />
          ) : (
            <p className="text-xs text-muted-foreground">Limit of 60 photos reached.</p>
          )}
        </div>
      </Section>
    </>
  );
}

function swap<T>(list: T[], a: number, b: number): T[] {
  if (b < 0 || b >= list.length) return list;
  const next = [...list];
  const x = next[a];
  const y = next[b];
  if (x === undefined || y === undefined) return list;
  next[a] = y;
  next[b] = x;
  return next;
}
