## Risks and open questions

1. **Confirmed: a Studio save from today's live site drops `events`.** Both builders load the draft through `mergeTheme`, which returns only the keys it knows, then save the whole draft back; the server passes unknown parts through unchanged, so nothing restores it. Publishing from the live site then copies that draft, also without `events`. Handling:
   - The site never depends on saved `events`: with it missing, every page shows the code defaults, so a dropped slice loses the owner's edits but never breaks or blanks a page. The same applies when rolling back to a version saved before this change.
   - The owner edits Events content only after this draft is merged and the site is published, since until then the live Studio still runs the old code. The Events editor carries that sentence at the top.
   - This draft's Studio writes to the same live theme, so I will not press Save or Publish there while testing. A save there would not harm the live site, but the edits would be dropped by the next live save.
2. **Lato headings versus "do not change the published font".** Headings follow the Studio heading font, which I must not write. My recommendation: keep headings on the Studio font so tokens keep working, and the owner selects Lato in Theme Builder at go-live; until then this draft shows the current heading font, not Lato. The alternative is to force Lato on the new pages in code, which matches the mockup now but makes Studio's heading font setting ineffective there. Please choose.
3. **Colours** use the Studio palette through token classes, so shades differ slightly from the mockup's own values.
4. **The migration is run from the main project.** Until the table exists, the form shows "couldn't send, message us on Messenger" and the admin list shows an error state. Creating the table before merge is safe because nothing live uses it.
5. **Once the owner saves Events content**, later changes to the code defaults no longer reach the saved fields.
6. **Gallery and collage photos chosen in Studio must be marked public in the asset library**, or they won't show to visitors; the picker will only offer public images.
7. **Not verifiable by me:** the Events site editor, Event Quotes list and detail need a staff or owner sign-in I don't have. I will type-check and test the merge, the limits and the form rules, and check every public page signed out at desktop and phone widths without submitting.
8. **About copy:** I dropped "what it costs" from the mockup's line because no prices are shown before a quote; say if the owner wants the mockup wording kept. The gallery caption "A monster-truck birthday, November 2026." comes from the mockup.
9. **Spam:** honeypot and length limits only.
