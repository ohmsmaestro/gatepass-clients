import classNames from "classnames";
import { NavLink } from "react-router-dom";

export interface UnderlineTab {
  key: string;
  label: string;
  /** The page the tab opens. */
  to: string;
}

interface UnderlineTabsProps {
  /** What the tabs divide, for assistive technology: "Settings sections". */
  label: string;
  tabs: UnderlineTab[];
}

/**
 * The design's underline tabs (199 · Settings): a row of page links over a
 * hairline, the open one in ink with a 2 px underline. Each tab is its own
 * route, so the row is navigation.
 */
export const UnderlineTabs = ({ label, tabs }: UnderlineTabsProps) => (
  <nav aria-label={label} className="flex gap-6 border-b border-line">
    {tabs.map((tab) => (
      <NavLink
        key={tab.key}
        to={tab.to}
        className={({ isActive }) =>
          classNames(
            "-mb-px whitespace-nowrap border-b-2 pb-2.5 text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-focus",
            isActive
              ? "border-content font-semibold text-content"
              : "border-transparent text-content-secondary hover:text-content",
          )
        }
      >
        {tab.label}
      </NavLink>
    ))}
  </nav>
);
