# Events-first rebuild, revised: editable in Craft Studio, matching the approved mockup

## What changes from the first plan
- Events content is a new `events` part of the theme, edited in Craft Studio through the existing save draft and publish flow. Code holds the defaults (the mockup's copy), so this draft shows the full site with no data written.
- Layout, sections, copy and style follow the approved mockup, with the styled collage hero (`.hero2`). The yellow review bar is left out.
- The quote form gains optional Pick & Press items (with sizes and quantity) and photo booth prints.
- Unchanged from the first plan: header links and "Request a quote" button in code, cart button only when the cart has items, no search icon, CTA band above the Studio footer, all existing addresses kept, admin Event Quotes list and detail, Lato added to the font list, sitemap, privacy page, no prices and nothing invented.

## Pages (as in the mockup)
Home, /pick-and-press (with `#how`), /photo-booth (icon and text only, no images), /packages, /quote, /quote/thanks, /print-services, /gallery, /privacy, and /about (only its page title and description change in code).

## Quote form additions
- Pick & Press items appear when the service is Pick & Press or Bundle. Each item is a checkbox; ticking it reveals size chips (multi-select) where the item has sizes, the help text "Sizes are confirmed in your quote." where it has none, a short text field for "Something else", and an optional "How many?" for every item.
- Photo booth prints appear when the service is Photo booth or Bundle: multi-select chips.
- Changing the service hides the other block and clears its answers so stale choices are never sent.
- The thanks page and the admin detail page list the chosen items, sizes, quantities and prints.

## How the server checks these lists (recommendation: shape and limits only)
The lists are now editable, so checking a request against the published lists would reject a real customer whenever the owner edits a list while that customer has the form open, and a lost request costs more than an odd label. So the server checks shape and size only: up to 20 items; item name up to 80 characters; up to 20 sizes of up to 40 characters each; quantity a whole number from 1 to 100000; detail up to 200 characters; up to 10 prints of up to 80 characters each; service and package up to 80 characters. The text is saved as submitted and shown as plain text in admin. The form itself only offers the published options.

## Craft Studio: new "Events site" editor
Opened from the Storefront editor group; uses the same draft, Save draft and Publish buttons as the other builders, so version snapshots and rollback cover it. Tabs:

| Tab | Fields |
| --- | --- |
| Home | Hero eyebrow, headline, body, two button labels; up to 3 hero collage photos (asset library, default bundled); service-area line; closing band heading, text, button label |
| Services and steps | Three service cards (title, text, link label); three steps (title, text); "Designed around your theme" heading, two paragraphs |
| Packages | Per service (Pick & Press, Photo booth): name, optional tag, inclusions list, enabled, order; minimum and add-ons text; Bundle title and text. No price fields |
| FAQ | Question, answer, enabled, order |
| Print services | Cards: title, text, enabled, order |
| Quote form | Event types; services; packages per service (taken from the Packages tab); Pick & Press items (name, sizes list, enabled); photo booth print options |
| Gallery | Photos from the asset library with alt text and caption, order; empty means the 10 bundled photos |

A notice on this editor, the Navigation builder and the Theme Builder's Hero/Home panels says: header navigation is set in code for now, and the homepage is now edited under Events site.

## Suggested About copy for the owner to paste into Studio at go-live
- **Crafted with care. Made to cling.** Craft & Cling is a customisation team based in Angeles, Pampanga. We bring on-site souvenirs and a photo booth to events such as birthdays, weddings, school and company gatherings, and we print for teams and businesses.
- **Care in the craft.** Every piece is pressed by our team, at your event.
- **Clarity in the process.** You know what's included and what happens next before you book.
- **Creativity in the outcome.** Designs made around your theme.
