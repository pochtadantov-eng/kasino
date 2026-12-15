"use client";

import { useId } from "react";

/**
 * Official TON mark: blue circle + white crystal “T”.
 * Geometry from ton-blockchain/ton brand asset; white fill so it reads on dark UI
 * (the cutout-only logo looks like a black arrow on dark backgrounds).
 */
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
      <circle cx="28" cy="28" r="28" fill="#0098EA" />
      <g transform="scale(0.236877)" fill="#FFFFFF" fillRule="evenodd">
        <path d="M74.1011 62.1964C57.6799 62.1964 47.268 79.9119 55.5308 94.2346L109.964 188.582C113.619 194.922 122.781 194.922 126.436 188.582L180.88 94.2346C189.132 79.9342 178.72 62.1965 162.31 62.1964H74.1011ZM162.288 78.8411C166.031 78.8411 168.234 82.812 166.45 85.9074L137.856 137.091L137.851 137.099L126.506 159.046V78.8411H162.288ZM109.872 78.8516V159.024L98.5376 137.087L98.5334 137.08L69.9294 85.9214L69.8468 85.7724C68.2134 82.6996 70.405 78.8516 74.0899 78.8516H109.872Z" />
      </g>
    </svg>
  );
}

/**
 * Telegram Premium / Stars mark (official star path).
 */
export function StarIcon({
  size = 16,
  className,
  variant = "gold",
}: {
  size?: number;
  className?: string;
  variant?: "gold" | "onLight";
}) {
  const gradId = useId().replace(/:/g, "");
  const fill = variant === "onLight" ? "#F5A623" : `url(#${gradId})`;
  const h = Math.round((size * 15) / 14);
  return (
    <svg
      width={size}
      height={h}
      viewBox="0 0 14 15"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      {variant === "gold" ? (
        <defs>
          <linearGradient id={gradId} x1="7" y1="0" x2="7" y2="15" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FFE082" />
            <stop offset="0.45" stopColor="#FFC107" />
            <stop offset="1" stopColor="#FF8F00" />
          </linearGradient>
        </defs>
      ) : null}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M6.63869 12.1902L3.50621 14.1092C3.18049 14.3087 2.75468 14.2064 2.55515 13.8807C2.45769 13.7216 2.42864 13.5299 2.47457 13.3491L2.95948 11.4405C3.13452 10.7515 3.60599 10.1756 4.24682 9.86791L7.6642 8.22716C7.82352 8.15067 7.89067 7.95951 7.81418 7.80019C7.75223 7.67116 7.61214 7.59896 7.47111 7.62338L3.66713 8.28194C2.89387 8.41581 2.1009 8.20228 1.49941 7.69823L0.297703 6.69116C0.00493565 6.44581 -0.0335059 6.00958 0.211842 5.71682C0.33117 5.57442 0.502766 5.48602 0.687982 5.47153L4.35956 5.18419C4.61895 5.16389 4.845 4.99974 4.94458 4.75937L6.36101 1.3402C6.5072 0.987302 6.91179 0.819734 7.26469 0.965925C7.43413 1.03612 7.56876 1.17075 7.63896 1.3402L9.05539 4.75937C9.15496 4.99974 9.38101 5.16389 9.6404 5.18419L13.3322 5.47311C13.713 5.50291 13.9975 5.83578 13.9677 6.2166C13.9534 6.39979 13.8667 6.56975 13.7269 6.68896L10.9114 9.08928C10.7131 9.25826 10.6267 9.52425 10.6876 9.77748L11.5532 13.3733C11.6426 13.7447 11.414 14.1182 11.0427 14.2076C10.8642 14.2506 10.676 14.2208 10.5195 14.1249L7.36128 12.1902C7.13956 12.0544 6.8604 12.0544 6.63869 12.1902Z"
        fill={fill}
      />
    </svg>
  );
}
