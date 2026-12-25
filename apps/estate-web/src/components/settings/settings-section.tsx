import type { ReactNode } from "react";

interface SettingsSectionProps {
  title: string;
  /** Helper line under the title. */
  description: string;
  children: ReactNode;
}

/**
 * One section of a settings card: the H2 and helper text in a 280 px left
 * column, the controls on the right. Sections stack inside one card with a
 * divider between them.
 */
const SettingsSection = ({
  title,
  description,
  children,
}: SettingsSectionProps) => (
  <section className="grid grid-cols-1 gap-x-8 gap-y-4 border-b border-line-soft px-6 py-6 last:border-b-0 xl:grid-cols-[280px_minmax(0,1fr)]">
    <div>
      <h2 className="text-md font-semibold text-content">{title}</h2>
      <p className="mt-1 text-base text-content-secondary">{description}</p>
    </div>
    <div className="min-w-0">{children}</div>
  </section>
);

export default SettingsSection;
