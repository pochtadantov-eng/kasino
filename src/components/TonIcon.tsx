/** Official TON crystal (blue diamond + white T). */
export function TonIcon({
  size = 16,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 56 56"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      <path
        d="M28 5c-.7 0-1.4.2-2 .6L9.2 16.4C7.9 17.2 7.1 18.7 7.1 20.2v15.6c0 1.5.8 3 2.1 3.8L26 50.4c.6.4 1.3.6 2 .6s1.4-.2 2-.6l16.8-10.8c1.3-.8 2.1-2.3 2.1-3.8V20.2c0-1.5-.8-3-2.1-3.8L30 5.6c-.6-.4-1.3-.6-2-.6z"
        fill="#0098EA"
      />
      <path
        d="M36.5 20.5H31.2v14.7c0 .5-.3.9-.8.9h-4.8c-.5 0-.8-.4-.8-.9V20.5H19.5c-1.3 0-2.1-1.4-1.4-2.5l7.3-10.5c1.2-1.8 4-1.8 5.2 0l7.3 10.5c.7 1.1-.1 2.5-1.4 2.5z"
        fill="#fff"
      />
    </svg>
  );
}

/** Telegram Stars mark — readable on light and dark tiles. */
export function StarIcon({
  size = 16,
  className,
  variant = "gold",
}: {
  size?: number;
  className?: string;
  variant?: "gold" | "onLight";
}) {
  const fill = variant === "onLight" ? "#F5A623" : "#FFC107";
  const stroke = variant === "onLight" ? "#7A4E00" : "#E65100";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      <path
        d="M12 2.2 14.7 9l7.1.5-5.5 4.4 1.8 6.8L12 16.9 5.9 20.7l1.8-6.8L2.2 9.5 9.3 9 12 2.2z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
