import { createFileRoute } from "@tanstack/react-router";
import { useTheme } from "@/lib/theme-context";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/about")({
  head: () =>
    pageHead({
      title: "About Craft & Cling | Crafted with care. Made to cling.",
      description:
        "Craft & Cling is a customisation team based in Angeles, Pampanga, bringing on-site souvenirs and a photo booth to events, and printing for teams and businesses.",
      path: "/about",
    }),
  ssr: false,
  component: About,
});

function About() {
  const { theme } = useTheme();
  const blocks = theme.pages.about.blocks;
  return (
    <div className="bg-cream">
      <section className="mx-auto max-w-4xl px-4 py-20 md:px-6">
        <div className="text-xs font-bold uppercase tracking-widest text-magenta">About us</div>
        <h1 className="mt-2 text-display text-4xl md:text-6xl">{blocks[0]?.heading ?? "About"}</h1>
        <div className="mt-8 space-y-8 text-lg text-ink/80">
          {blocks.map((b, i) => (
            <div key={i}>
              {i > 0 && <h2 className="text-display text-2xl mb-2">{b.heading}</h2>}
              <p>{b.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
