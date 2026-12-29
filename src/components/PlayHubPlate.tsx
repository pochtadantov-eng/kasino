/* eslint-disable @next/next/no-img-element */

const GEM_CELLS = new Set([2, 4, 6]);

export function PlayHubPlate({ onOpen }: { onOpen: () => void }) {
  return (
    <button type="button" className="preview-card banner hub" onClick={onOpen}>
      <span className="banner-badge is-new">
        <img src="/art/gem.png" alt="" />
        NEW
      </span>
      <span className="banner-title">
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M7 6h10a6 6 0 0 1 6 6c0 4-1 7-3 7s-3-3-5-3H9c-2 0-3 3-5 3s-3-3-3-7a6 6 0 0 1 6-6Zm0 3v2H5v2h2v2h2v-2h2v-2H9V9H7Zm9 1a1.3 1.3 0 1 0 0 .1V10Zm3 3a1.3 1.3 0 1 0 0 .1V13Z" />
        </svg>
        PLAY HUB
      </span>

      <span className="hub-card hub-up" aria-hidden>
        <svg viewBox="0 0 80 80">
          <circle cx="40" cy="40" r="30" fill="rgba(0,0,0,0.2)" stroke="rgba(255,255,255,0.3)" strokeWidth="7" />
          <circle cx="40" cy="40" r="30" fill="none" stroke="#fff" strokeWidth="7" strokeDasharray="53 188.5" transform="rotate(-90 40 40)" />
          <path className="hub-needle" d="M40 2 L47 18 L33 18 Z" fill="#ffe259" />
          <text x="40" y="46" textAnchor="middle" fontSize="16" fontWeight="900" fill="#fff">28%</text>
        </svg>
        <b>Апгрейд</b>
      </span>

      <span className="hub-card hub-cases" aria-hidden>
        <img src="/art/gift.png" alt="" className="hub-gift" />
        <b>Кейсы</b>
      </span>

      <span className="hub-card hub-mines" aria-hidden>
        <span className="hub-grid">
          {Array.from({ length: 9 }, (_, i) => (
            <i key={i}>
              {GEM_CELLS.has(i) ? <img src="/art/gem.png" alt="" style={{ animationDelay: `${i * 0.22}s` }} /> : null}
            </i>
          ))}
        </span>
        <b>Мины</b>
      </span>
    </button>
  );
}
