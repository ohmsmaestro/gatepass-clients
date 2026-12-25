import type { ReactNode } from "react";

interface RuleRowProps {
  /** Used for the ids the control is labelled and described by. */
  id: string;
  title: string;
  description: string;
  /** A switch or a value chip, given the ids of the title and description. */
  children: (labelIds: { titleId: string; descriptionId: string }) => ReactNode;
}

/**
 * One setting of 200 · Settings — Visitor rules: bold title, grey
 * description and the control on the right.
 */
const RuleRow = ({ id, title, description, children }: RuleRowProps) => {
  const titleId = `${id}-title`;
  const descriptionId = `${id}-description`;

  return (
    <div className="flex items-center justify-between gap-6 border-b border-line-soft py-3.5 first:pt-0 last:border-b-0 last:pb-0">
      <div className="min-w-0">
        <p id={titleId} className="text-base font-semibold text-content">
          {title}
        </p>
        <p id={descriptionId} className="text-sm text-content-secondary">
          {description}
        </p>
      </div>
      {children({ titleId, descriptionId })}
    </div>
  );
};

export default RuleRow;
