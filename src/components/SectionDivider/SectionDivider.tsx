import "./SectionDivider.css";

interface SectionDividerProps {
  /** Two-digit index, e.g. "01". Purely visual, encodes the section's order. */
  index: string;
  label: string;
}

export function SectionDivider({ index, label }: SectionDividerProps) {
  return (
    <div className="section-divider" role="presentation" aria-hidden="true">
      <span className="section-divider__tag">
        {"// "}
        {index} {label}
      </span>
      <span className="section-divider__line" />
    </div>
  );
}
