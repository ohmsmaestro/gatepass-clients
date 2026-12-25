import type { ReactNode } from "react";

interface AuthHeadingProps {
  title: string;
  /** The sub-copy under the heading. */
  children?: ReactNode;
}

/** Page heading of a signed-out page: 28 px / 800 with the sub-copy. */
const AuthHeading = ({ title, children }: AuthHeadingProps) => (
  <div>
    <h1 className="text-[28px] font-extrabold leading-[34px] tracking-tight text-content">
      {title}
    </h1>
    {children ? (
      <p className="mt-2 text-md text-content-secondary">{children}</p>
    ) : null}
  </div>
);

export default AuthHeading;
