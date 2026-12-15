/** TON mark — blue crystal / diamond logo. */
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
        d="M28 4.8 49 17.2v21.6L28 51.2 7 38.8V17.2L28 4.8z"
        fill="#0098EA"
      />
      <path
        d="M28 19.4c-.5-.3-1.1-.3-1.6 0L14.8 26.5c-1 .6-1 2.1 0 2.7L26.4 36c.5.3 1.1.3 1.6 0l11.6-6.8c1-.6 1-2.1 0-2.7L28 19.4z"
        fill="#fff"
      />
      <path d="M26.1 37.8V28.8l-9.8-5.7v9l9.8 5.7z" fill="#fff" opacity=".55" />
      <path d="M29.9 37.8l9.8-5.7v-9l-9.8 5.7v9z" fill="#fff" opacity=".55" />
    </svg>
  );
}

export function StarIcon({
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
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      <path
        d="M12 2.2 14.7 9l7.1.5-5.5 4.4 1.8 6.8L12 16.9 5.9 20.7l1.8-6.8L2.2 9.5 9.3 9 12 2.2z"
        fill="#FFC107"
      />
    </svg>
  );
}
