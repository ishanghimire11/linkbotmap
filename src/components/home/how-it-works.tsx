// Three real steps, drawn as glowing nodes along a path (like a crawl).

const STEPS = [
  {
    title: "Paste your website address",
    text: "Any public site works: a business site, a blog, a portfolio, a docs site.",
  },
  {
    title: "We follow every link",
    text: "The crawler starts at your homepage and moves outward one click at a time. It reads your robots.txt and paces itself so your site stays fast.",
  },
  {
    title: "Explore your map",
    text: "Usually ready in a minute or two. Click any page to see what links to it, how deep it sits, and what needs fixing.",
  },
];

const NODE_COLORS = ["#7c3aed", "#2563eb", "#0891b2"];

export function HowItWorks() {
  return (
    <ol className="relative grid gap-12 md:grid-cols-3 md:gap-10">
      {/* The path connecting the steps (desktop) */}
      <span
        aria-hidden
        className="absolute left-5 right-[calc(33%-20px)] top-5 hidden border-t-2 border-dashed border-primary/35 md:block"
      />
      {STEPS.map((step, i) => (
        <li key={step.title} className="relative flex gap-5 md:block">
          <span
            className="relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ring-[6px] ring-[var(--band)] dark:shadow-[0_0_24px_var(--glow)]"
            style={{ backgroundColor: NODE_COLORS[i] }}
            aria-hidden
          >
            {i + 1}
          </span>
          <div className="md:mt-6">
            <h3 className="text-xl font-semibold tracking-[-0.01em]">{step.title}</h3>
            <p className="mt-2 max-w-[22rem] leading-relaxed text-muted-foreground">{step.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
