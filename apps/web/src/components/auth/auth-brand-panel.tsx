const decorativeBookPathLeft =
  "M 70 4 C 70 4 50 0 10 0 C 5 0 2 1 0 3 L 0 87 C 2 86 5 85 10 85 C 50 85 70 90 70 90 L 70 4 Z";
const decorativeBookPathRight =
  "M 0 4 C 0 4 20 0 60 0 C 65 0 68 1 70 3 L 70 87 C 68 86 65 85 60 85 C 20 85 0 90 0 90 L 0 4 Z";

const logoBookPathLeft =
  "M 12 2.1 C 12 2.1 9 0 5 0 C 2.5 0 0.5 0.525 0 1.05 L 0 19.95 C 0.5 19.425 2.5 18.9 5 18.9 C 9 18.9 12 21 12 21 L 12 2.1 Z";
const logoBookPathRight =
  "M 12 2.1 C 12 2.1 15 0 19 0 C 21.5 0 23.5 0.525 24 1.05 L 24 19.95 C 23.5 19.425 21.5 18.9 19 18.9 C 15 18.9 12 21 12 21 L 12 2.1 Z";

const decorativeBooks = [
  { left: 60, top: 80, scale: 1.8, fillOpacity: 0.08, strokeOpacity: 0.16 },
  { left: 400, top: 150, scale: 1.2, fillOpacity: 0.06, strokeOpacity: 0.12 },
  { left: 150, top: 600, scale: 2, fillOpacity: 0.09, strokeOpacity: 0.18 },
  { left: 450, top: 700, scale: 1, fillOpacity: 0.06, strokeOpacity: 0.12 },
  { left: 280, top: 350, scale: 1.5, fillOpacity: 0.08, strokeOpacity: 0.16 },
] as const;

const features = [
  "Write and publish articles freely",
  "Connect with your favorite writers",
  "Build your reading community",
] as const;

function DecorativeBook({
  left,
  top,
  scale,
  fillOpacity,
  strokeOpacity,
}: {
  left: number;
  top: number;
  scale: number;
  fillOpacity: number;
  strokeOpacity: number;
}) {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute text-accent"
      style={{
        left,
        top,
        width: 140 * scale,
        height: 90 * scale,
      }}
      viewBox="0 0 140 90"
      fill="none"
    >
      <path
        d={decorativeBookPathLeft}
        fill="currentColor"
        fillOpacity={fillOpacity}
        stroke="currentColor"
        strokeOpacity={strokeOpacity}
        strokeWidth={1.5}
      />
      <path
        d={decorativeBookPathRight}
        fill="currentColor"
        fillOpacity={fillOpacity}
        stroke="currentColor"
        strokeOpacity={strokeOpacity}
        strokeWidth={1.5}
        transform="translate(70 0)"
      />
    </svg>
  );
}

function BrandLogo() {
  return (
    <svg
      aria-hidden="true"
      className="h-8 w-9 text-accent"
      viewBox="0 0 24 21"
      fill="none"
    >
      <path
        d={logoBookPathLeft}
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2.5}
      />
      <path
        d={logoBookPathRight}
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2.5}
      />
    </svg>
  );
}

export function AuthBrandPanel({ className = "" }: { className?: string }) {
  return (
    <aside
      className={`relative min-h-[430px] overflow-hidden bg-brand-panel lg:min-h-screen ${className}`}
    >
      {decorativeBooks.map((book, index) => (
        <DecorativeBook key={index} {...book} />
      ))}

      <div className="relative z-10 flex min-h-[430px] flex-col justify-center px-8 py-12 sm:px-20 lg:min-h-screen">
        <div>
          <div className="flex items-center gap-3">
            <BrandLogo />
            <p className="text-[40px] font-bold leading-none text-text">
              BOOKWEEN
            </p>
          </div>
          <p className="mt-3.5 text-base leading-6 text-text-muted">
            Where readers meet writers.
          </p>

          <ul className="mt-[60px] space-y-8 pl-1">
            {features.map((feature) => (
              <li key={feature} className="flex items-center gap-3">
                <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
                <span className="text-sm font-medium leading-5 text-body">
                  {feature}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </aside>
  );
}
