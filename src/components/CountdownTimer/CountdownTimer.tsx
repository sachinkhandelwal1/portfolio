import { useCountdown } from "../../hooks/useCountdown";
import "./CountdownTimer.css";

interface CountdownTimerProps {
  startDate: Date;
  cycleDays: number;
}

const UNITS: Array<{ key: "days" | "hours" | "minutes" | "seconds"; label: string }> = [
  { key: "days", label: "DAYS" },
  { key: "hours", label: "HRS" },
  { key: "minutes", label: "MIN" },
  { key: "seconds", label: "SEC" },
];

function pad(value: number): string {
  return value.toString().padStart(2, "0");
}

export function CountdownTimer({ startDate, cycleDays }: CountdownTimerProps) {
  const value = useCountdown(startDate, cycleDays);

  const readable = `${value.days} days, ${value.hours} hours, ${value.minutes} minutes, and ${value.seconds} seconds`;

  return (
    <div className="countdown" role="timer" aria-label={`Time remaining: ${readable}`}>
      <div className="countdown__grid" aria-hidden="true">
        {UNITS.map(({ key, label }) => (
          <div className="countdown__unit" key={key}>
            <span className="countdown__value">
              {key === "days" ? value.days : pad(value[key])}
            </span>
            <span className="countdown__label">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
