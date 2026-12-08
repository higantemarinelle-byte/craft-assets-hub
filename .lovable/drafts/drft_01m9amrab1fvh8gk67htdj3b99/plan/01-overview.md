# Events-first rebuild of the public site

## What the site becomes
- Header on every public page: Pick & Press · Photo Booth · Packages · Print Services · Gallery · About, plus one "Request a quote" button to /quote. Mobile: a full menu panel with the same links and the button, closing on tap.
- The header no longer shows gang sheets, DTF, the shop search icon or the Project Cart button. The cart button reappears only while a visitor has items in their cart, so shop users are never stranded. The account icon stays.
- A "Request a quote" band sits above the existing Craft Studio footer on every public page (same label as the header). The Studio footer, announcement bar, logo and colours are untouched.
- Shop, cart, submit, gang sheet, account and every admin page keep working at their current addresses; they are just no longer linked from the header or homepage.

## Pages
| Address | Content |
| --- | --- |
| / | Hero with photo 01, "Request a quote" + "See how it works" (to /pick-and-press#how); three service cards; three steps with photos 03, 04, 05; "Designed around your theme" with photo 09; gallery strip (06, 07, 08, 10); Print Services teaser; service-area line; closing band. New title, description and share tags. |
| /pick-and-press | What it is, items, about 15 theme-matched designs, our team runs it, how it works (id "how"), the three packages, the four FAQs with your exact wording, CTA. |
| /photo-booth | What's included and the two packages as an icon-and-text layout. No images at all. |
| /packages | Side-by-side cards, minimum and add-ons, bundle. Each button goes to /quote?service=...&package=... |
| /quote | Intro, form, Messenger button. |
| /quote/thanks | Key details repeated, "We'll email your quote to {email}", what happens next, Messenger link. Not indexed. |
| /print-services | Four cards, CTA to /quote?service=print. |
| /gallery | Grid of the 10 photos with alt text and captions. |
| /privacy | Short plain-language notice. |
| /about | Unchanged, apart from fitting the new header (see open questions). |

No prices, testimonials, counts, reply-time promises or stock/AI images anywhere. Copy is written only from the facts you supplied.

## Quote form
- Fields exactly as listed. Service and package are pre-filled from the address and stay editable. Theme gets a highlighted block.
- Checks, in the browser and again on the server: required fields, email shape, phone of 7 to 15 digits after removing spaces, dashes, brackets and a leading + (so 0917…, +63 917…, and landlines pass), event date not in the past (Manila time), guests a whole number from 1 to 100000, notes up to 2000 characters, other text up to 200.
- Hidden honeypot field; a filled one gets a normal-looking success and nothing is saved.
- The thanks page reads the submitted details from the browser tab's own storage, so the email and phone never appear in the address bar. Only the reference is in the address.
- If saving fails, the form keeps what was typed and shows a message with the Messenger link.

## Admin
- Event Quotes in the sidebar directly under Quote Requests.
- List: reference, received date, name, event type, event date, service/package, status. Detail: all fields, status change, internal notes, email and call links. Staff-only, checked on the server for every read and write.
