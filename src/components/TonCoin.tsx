"use client";

import { useId } from "react";

/** A TON prize: an outlined coin in the same glossy style as the gifts. */
export function TonCoin({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <defs>
        <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c9f1ff" />
          <stop offset="0.45" stopColor="#35b4ff" />
          <stop offset="1" stopColor="#0a63c9" />
        </linearGradient>
        <radialGradient id={`${id}-face`} cx="0.38" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#6fd4ff" />
          <stop offset="0.55" stopColor="#0d96ea" />
          <stop offset="1" stopColor="#0666b8" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="54" r="43" fill="#06417f" stroke="#062a55" strokeWidth="3" />
      <circle cx="50" cy="48" r="43" fill={`url(#${id}-rim)`} stroke="#062a55" strokeWidth="3" />
      <circle cx="50" cy="48" r="33" fill={`url(#${id}-face)`} stroke="#08509a" strokeWidth="2.5" />
      <path
        transform="translate(50 49) scale(0.31) translate(-118.2 -129)"
        fill="#fff"
        stroke="#064a8f"
        strokeWidth="11"
        strokeLinejoin="round"
        paintOrder="stroke"
        fillRule="evenodd"
        d="M74.1011 62.1964C57.6799 62.1964 47.268 79.9119 55.5308 94.2346L109.964 188.582C113.619 194.922 122.781 194.922 126.436 188.582L180.88 94.2346C189.132 79.9342 178.72 62.1965 162.31 62.1964H74.1011ZM162.288 78.8411C166.031 78.8411 168.234 82.812 166.45 85.9074L137.856 137.091L137.851 137.099L126.506 159.046V78.8411H162.288ZM109.872 78.8516V159.024L98.5376 137.087L98.5334 137.08L69.9294 85.9214L69.8468 85.7724C68.2134 82.6996 70.405 78.8516 74.0899 78.8516H109.872Z"
      />
      <path d="M17 40 A35 35 0 0 1 43 14" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.85" />
      <path d="M83 14 l2.6 6.4 6.4 2.6 -6.4 2.6 -2.6 6.4 -2.6 -6.4 -6.4 -2.6 6.4 -2.6 Z" fill="#fff" />
    </svg>
  );
}

/** USDT in the same coin style. */
export function UsdtCoin({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <defs>
        <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d2fff0" />
          <stop offset="0.45" stopColor="#35d0a0" />
          <stop offset="1" stopColor="#0d7f63" />
        </linearGradient>
        <radialGradient id={`${id}-face`} cx="0.38" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#6fe6c0" />
          <stop offset="0.55" stopColor="#22a882" />
          <stop offset="1" stopColor="#127a5d" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="54" r="43" fill="#0b5a46" stroke="#063a2c" strokeWidth="3" />
      <circle cx="50" cy="48" r="43" fill={`url(#${id}-rim)`} stroke="#063a2c" strokeWidth="3" />
      <circle cx="50" cy="48" r="33" fill={`url(#${id}-face)`} stroke="#0e6b52" strokeWidth="2.5" />
      <path
        d="M31 28h38v10H55v6c10 .5 17 2.4 17 4.800 0 2.400-7 4.400-17 4.900V72H45V53.700c-10-.5-17-2.500-17-4.900 0-2.400 7-4.300 17-4.800v-6H31V28Zm24 21.200v-2.600c7 .3 12 1.200 12 2.200 0 1.200-7.600 2.200-17 2.200s-17-1-17-2.200c0-1 5-1.900 12-2.200v2.600c1.500.1 3.200.2 5 .2s3.500-.1 5-.2Z"
        fill="#fff"
        stroke="#0b5a46"
        strokeWidth="3.5"
        strokeLinejoin="round"
        paintOrder="stroke"
      />
      <path d="M17 40 A35 35 0 0 1 43 14" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.85" />
      <path d="M83 14 l2.6 6.4 6.4 2.6 -6.4 2.6 -2.6 6.4 -2.6 -6.4 -6.4 -2.6 6.4 -2.6 Z" fill="#fff" />
    </svg>
  );
}
