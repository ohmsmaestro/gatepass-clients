import classNames from "classnames";
import type { ReactNode } from "react";

interface AuthColumnProps {
  /** `md` 400 px (most pages), `lg` 440 px (157), `xl` 520 px (156). */
  dimension?: "md" | "lg" | "xl";
  children: ReactNode;
  className?: string;
}

/** The centred form column of the signed-out shell: 16 px gaps. */
const AuthColumn = ({
  dimension = "md",
  children,
  className,
}: AuthColumnProps) => (
  <div
    className={classNames(
      "flex w-full flex-col gap-4",
      {
        "max-w-[400px]": dimension === "md",
        "max-w-[440px]": dimension === "lg",
        "max-w-[520px]": dimension === "xl",
      },
      className,
    )}
  >
    {children}
  </div>
);

export default AuthColumn;
