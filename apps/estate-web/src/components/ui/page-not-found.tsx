import { Link } from "react-router-dom";

interface PageNotFoundProps {
  title?: string;
  message?: string;
  linkLabel?: string;
  linkTo?: string;
}

/** Centred message with a way back; used for unknown URLs and no access. */
const PageNotFound = ({
  title = "We can’t find that page",
  message = "The link may be old, or the page may have moved.",
  linkLabel = "Back to overview",
  linkTo = "/overview",
}: PageNotFoundProps) => (
  <div className="flex h-full min-h-[60vh] w-full flex-col items-center justify-center gap-2 p-8 text-center">
    <h1 className="text-title text-content">{title}</h1>
    <p className="max-w-sm text-base text-content-secondary">{message}</p>
    <Link
      to={linkTo}
      className="mt-3 inline-flex h-control items-center rounded bg-primary-500 px-3.5 text-base font-semibold text-white hover:bg-primary-600"
    >
      {linkLabel}
    </Link>
  </div>
);

export default PageNotFound;
