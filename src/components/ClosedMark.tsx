export function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden>
      <path d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5Zm-3 8V7a3 3 0 0 1 6 0v3H9Z" />
    </svg>
  );
}

/** The lock over a plate whose game is switched off; `compact` is the icon alone. */
export function ClosedMark({ compact = false }: { compact?: boolean }) {
  return (
    <span className={`closed-mark${compact ? " is-compact" : ""}`} role="img" aria-label="Закрыто">
      <LockIcon />
      {compact ? null : "Закрыто"}
    </span>
  );
}
