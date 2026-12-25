/** 159 · Let's set up Palm Estate (WebSetupWelcome.dc.html): the dark "HOW PEOPLE JOIN" panel. */

const JOIN_STEPS = [
  {
    title: "You invite landlords",
    description: "By phone number, for the units they own",
  },
  {
    title: "Landlords invite tenants",
    description: "With the rent and tenancy dates",
  },
  {
    title: "Tenants add household and staff",
    description: "And make passes for their visitors",
  },
];

/** The invitation chain: the estate never invites tenants itself. */
const HowPeopleJoinPanel = () => (
  <section
    aria-labelledby="how-people-join-title"
    className="rounded-lg bg-night p-5 text-white"
  >
    <h2
      id="how-people-join-title"
      className="text-tiny font-semibold uppercase tracking-[0.08em] text-lime"
    >
      How people join
    </h2>
    <ol className="mt-4 space-y-4">
      {JOIN_STEPS.map((joinStep, stepPosition) => (
        <li key={joinStep.title} className="flex items-start gap-3">
          <span
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-pill bg-white/10 font-figure text-sm font-semibold text-lime"
            aria-hidden="true"
          >
            {stepPosition + 1}
          </span>
          <div>
            <p className="text-base font-semibold text-white">
              {joinStep.title}
            </p>
            <p className="text-sm text-white/70">{joinStep.description}</p>
          </div>
        </li>
      ))}
    </ol>
  </section>
);

export default HowPeopleJoinPanel;
