import * as React from "react";
import Link from "next/link";
import {
  Sprout,
  Map,
  Beef,
  Users,
  ReceiptText,
  Building2,
  ArrowRight,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const features = [
  {
    icon: Map,
    title: "Land",
    text: "Fields, camps, orchards and pens, with their size, soil and boundaries. See what is on each piece of land right now.",
    points: [
      "Split a farm into camps and smaller parts",
      "Record soil type, irrigation and area",
    ],
  },
  {
    icon: Sprout,
    title: "Crops",
    text: "Plan each season and follow it from planting to harvest. Field work and sprays are recorded against the crop.",
    points: [
      "Know when a field is safe to harvest after a spray",
      "See the full history of every field",
    ],
  },
  {
    icon: Beef,
    title: "Livestock",
    text: "Keep records for single animals or whole groups: where they are, what they weigh and every treatment they have had.",
    points: [
      "Record parents for breeding animals",
      "See waiting periods before animals are sold",
    ],
  },
  {
    icon: Users,
    title: "People",
    text: "The people who sign in, and the workers and contractors who do not. Everyone who worked on a job is recorded with it.",
    points: [
      "Choose what each person can see and change",
      "Include vets, contractors and seasonal workers",
    ],
  },
  {
    icon: ReceiptText,
    title: "Purchases",
    text: "Supplier invoices and receipts, itemised so you know where the money went and what stock you still have.",
    points: [
      "Keep the receipt with the purchase",
      "Track batch numbers and cost per unit",
    ],
  },
  {
    icon: Building2,
    title: "More than one farm",
    text: "Run several farms or estates from one account. Each keeps its own records, currency and time zone.",
    points: [
      "Switch between farms in one step",
      "Nothing is shared between farms",
    ],
  },
];

const exampleFields = [
  { field: "North camp", crop: "Maize, Hutton", area: "120 ha", status: "Growing" },
  { field: "River block", crop: "Soybeans, PAN 1500", area: "85 ha", status: "Growing" },
  { field: "Old orchard", crop: "Apples, Golden Delicious", area: "40 ha", status: "Harvesting" },
  { field: "Home camp", crop: "Cattle, Bonsmara", area: "210 ha", status: "45 animals grazing" },
  { field: "East pivot", crop: "Sunflower, Hysun 33", area: "95 ha", status: "Planned" },
  { field: "Kraal 2", crop: "Nothing planted", area: "2 ha", status: "Empty" },
];

const sprayRecord = [
  { label: "Field", value: "River block" },
  { label: "Crop", value: "Soybeans" },
  { label: "Date", value: "14 November 2026" },
  { label: "Chemical", value: "Glyphosate" },
  { label: "Target", value: "Weeds" },
  { label: "Rate", value: "2 L per ha, 200 L of water per ha" },
  { label: "Safe to harvest from", value: "5 December 2026" },
  { label: "Done by", value: "Petrus Mokoena" },
  { label: "Recorded by", value: "Sipho Dlamini" },
];

export default function LandingPage() {
  return (
    <div className="min-h-dvh w-full bg-paper text-ink-strong">
      <header className="sticky inset-bs-0 z-50 border-b border-line bg-paper/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-6 px-5 sm:px-8 lg:px-10">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-night text-white">
              <Sprout className="h-5 w-5" />
            </span>
            <span className="text-lg font-bold tracking-tight">AgriPulse</span>
          </Link>

          <nav
            aria-label="Main"
            className="hidden items-center gap-8 text-sm font-medium text-ink md:flex"
          >
            <a href="#features" className="transition-colors hover:text-muted">
              What it does
            </a>
            <a href="#records" className="transition-colors hover:text-muted">
              Records
            </a>
            <a href="#farms" className="transition-colors hover:text-muted">
              More than one farm
            </a>
          </nav>

          <div className="flex items-center gap-5">
            <Link
              href="/login"
              className="text-sm font-medium text-ink transition-colors hover:text-muted"
            >
              Sign in
            </Link>
            <Button asChild size="sm">
              <Link href="/dashboard">Open the dashboard</Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        <section className="pt-14 pb-16 sm:pt-24 sm:pb-24">
          <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
            <div className="max-w-4xl space-y-6">
              <h1 className="text-[clamp(2.75rem,6.5vw,5.75rem)] font-bold leading-[0.98] tracking-[-0.035em]">
                Run the whole farm from one place.
              </h1>
              <p className="max-w-2xl text-lg leading-relaxed text-muted sm:text-xl">
                Fields, crops, animals, staff and purchases in one set of
                records, so you can see what happened and what needs doing
                next.
              </p>
              <div className="flex flex-wrap items-center gap-6 pt-2">
                <Button asChild size="lg">
                  <Link href="/dashboard">
                    Open the dashboard
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Link
                  href="/register"
                  className="text-sm font-medium text-ink-strong underline underline-offset-4 transition-colors hover:text-muted"
                >
                  Create an account
                </Link>
              </div>
            </div>

            <figure className="mt-14 sm:mt-20">
              <div className="border border-line-strong bg-paper">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-5 py-4">
                  <p className="text-sm font-semibold">Highveld Heritage Estate</p>
                  <p className="text-xs text-muted">Land · 552 ha in total</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-line-strong text-xs font-medium text-muted">
                        <th scope="col" className="px-3 py-3 text-start sm:px-5">
                          Field
                        </th>
                        <th scope="col" className="px-3 py-3 text-start sm:px-5">
                          Crop or animals
                        </th>
                        <th scope="col" className="hidden px-3 py-3 text-start sm:table-cell sm:px-5">
                          Status
                        </th>
                        <th scope="col" className="px-3 py-3 text-end sm:px-5">
                          Area
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {exampleFields.map((row) => (
                        <tr
                          key={row.field}
                          className="border-b border-line last:border-b-0"
                        >
                          <td className="px-3 py-3.5 font-medium sm:px-5">
                            {row.field}
                          </td>
                          <td className="px-3 py-3.5 text-ink sm:px-5">
                            {row.crop}
                          </td>
                          <td className="hidden px-3 py-3.5 text-muted sm:table-cell sm:px-5">
                            {row.status}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3.5 text-end tabular-nums sm:px-5">
                            {row.area}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <figcaption className="mt-3 text-xs text-muted">
                An example of the land overview in AgriPulse.
              </figcaption>
            </figure>
          </div>
        </section>

        <section id="features" className="border-t border-line py-20 sm:py-28">
          <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
            <div className="max-w-2xl space-y-4">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Everything on the farm, kept in one place
              </h2>
              <p className="text-base leading-relaxed text-muted sm:text-lg">
                Six parts of the farm, each with its own records, all connected
                to the same fields and the same people.
              </p>
            </div>

            <ul className="mt-12 grid grid-cols-1 gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
              {features.map((feature) => {
                const Icon = feature.icon;
                return (
                  <li key={feature.title} className="flex flex-col gap-4 bg-paper p-6 sm:p-8">
                    <Icon className="h-5 w-5 text-ink-strong" />
                    <div className="space-y-2">
                      <h3 className="text-lg font-semibold tracking-tight">
                        {feature.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-muted">
                        {feature.text}
                      </p>
                    </div>
                    <ul className="space-y-2 border-t border-line pt-4">
                      {feature.points.map((point) => (
                        <li key={point} className="flex items-start gap-2.5 text-sm text-ink">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-ink-strong" />
                          {point}
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <section id="records" className="border-t border-line bg-surface py-20 sm:py-28">
          <div className="mx-auto grid w-full max-w-7xl grid-cols-1 items-start gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:px-10">
            <div className="space-y-6 lg:col-span-6">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Records you can trace back
              </h2>
              <p className="text-base leading-relaxed text-muted sm:text-lg">
                When a buyer, an auditor or your own team asks what happened in
                a field, you can show them. Every entry keeps the date, the
                person who did the work and the person who recorded it.
              </p>
              <ul className="space-y-3">
                {[
                  "Sprays and treatments carry their waiting periods, so nothing is harvested or sold too early.",
                  "Notes, weather and quantities stay with the job instead of in a separate spreadsheet.",
                ].map((point) => (
                  <li key={point} className="flex items-start gap-3 text-sm leading-relaxed text-ink sm:text-base">
                    <Check className="mt-1 h-4 w-4 shrink-0 text-ink-strong" />
                    {point}
                  </li>
                ))}
              </ul>
            </div>

            <div className="border border-line-strong bg-paper lg:col-span-6">
              <p className="border-b border-line px-5 py-4 text-sm font-semibold">
                Spray record
              </p>
              <dl className="divide-y divide-line">
                {sprayRecord.map((row) => (
                  <div
                    key={row.label}
                    className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
                  >
                    <dt className="text-sm text-muted">{row.label}</dt>
                    <dd className="text-sm font-medium text-ink-strong sm:text-end">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        <section id="farms" className="bg-night py-20 text-white sm:py-28">
          <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
            <div className="max-w-2xl space-y-4">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                More than one farm, one account
              </h2>
              <p className="text-base leading-relaxed text-line-strong sm:text-lg">
                If you manage several farms or estates, add them all. Each farm
                keeps its own records, and you move between them from the
                sidebar.
              </p>
            </div>

            <ul className="mt-12 grid grid-cols-1 gap-px border border-ink bg-ink sm:grid-cols-3">
              {[
                {
                  title: "Separate records",
                  text: "Fields, crops, animals and people belong to one farm only.",
                },
                {
                  title: "Your own currency and time zone",
                  text: "Each farm shows its own money and local time.",
                },
                {
                  title: "One place to sign in",
                  text: "See every farm you have access to as soon as you sign in.",
                },
              ].map((item) => (
                <li key={item.title} className="space-y-2 bg-night p-6 sm:p-8">
                  <h3 className="text-base font-semibold">{item.title}</h3>
                  <p className="text-sm leading-relaxed text-line-strong">
                    {item.text}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="border-t border-line py-20 sm:py-28">
          <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
            <div className="max-w-2xl space-y-6">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Start with one farm.
              </h2>
              <p className="text-base leading-relaxed text-muted sm:text-lg">
                Add your fields, then the rest follows. Invite your team when
                you are ready.
              </p>
              <div className="flex flex-wrap items-center gap-6">
                <Button asChild size="lg">
                  <Link href="/register">
                    Create an account
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Link
                  href="/login"
                  className="text-sm font-medium text-ink-strong underline underline-offset-4 transition-colors hover:text-muted"
                >
                  Sign in
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line py-10 text-sm text-muted">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-5 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
          <div className="flex items-center gap-2">
            <Sprout className="h-4 w-4 text-ink-strong" />
            <span className="font-semibold text-ink-strong">AgriPulse</span>
            <span>Farm management software</span>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <Link href="/login" className="transition-colors hover:text-ink-strong">
              Sign in
            </Link>
            <Link href="/register" className="transition-colors hover:text-ink-strong">
              Create an account
            </Link>
            <Link href="/dashboard" className="transition-colors hover:text-ink-strong">
              Dashboard
            </Link>
          </div>

          <p>© 2026 AgriPulse. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
