interface LogoMarkProps {
  className?: string;
}

/** The Gatepass gate glyph. Colour comes from the text colour. */
const LogoMark = ({ className }: LogoMarkProps) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M5 20V10a7 7 0 0 1 14 0v10" />
    <path d="M5 20h14" />
    <path d="M12 20v-6" />
  </svg>
);

export default LogoMark;
