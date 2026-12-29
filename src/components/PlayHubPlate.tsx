/* eslint-disable @next/next/no-img-element */
export function PlayHubPlate({ onOpen }: { onOpen: () => void }) {
  return (
    <button type="button" className="preview-card hub" onClick={onOpen}>
      <div className="plate-head">
        <span className="badge badge-new">NEW</span>
        <span className="plate-title">PLAY HUB</span>
      </div>
      <div className="hub-grid">
        <div className="hub-tile hub-up">
          <div className="hub-art" aria-hidden>
            <svg viewBox="0 0 80 80">
              <circle cx="40" cy="40" r="30" fill="rgba(0,0,0,0.2)" stroke="rgba(255,255,255,0.3)" strokeWidth="7" />
              <circle cx="40" cy="40" r="30" fill="none" stroke="#fff" strokeWidth="7" strokeDasharray="53 188.5" transform="rotate(-90 40 40)" />
              <path className="hub-needle" d="M40 3 L46 17 L34 17 Z" fill="#ffe259" />
              <text x="40" y="45" textAnchor="middle" fontSize="15" fontWeight="900" fill="#fff">28%</text>
            </svg>
          </div>
          Апгрейд
        </div>
        <div className="hub-tile hub-mines">
          <div className="hub-art" aria-hidden>
            <div className="hub-pair">
              <img src="/art/bomb.png" alt="" />
              <img src="/art/gem.png" alt="" />
            </div>
          </div>
          Мины
        </div>
        <div className="hub-tile hub-cases">
          <div className="hub-art" aria-hidden>
            <img src="/art/gift.png" alt="" className="hub-gift" />
          </div>
          Кейсы
        </div>
      </div>
    </button>
  );
}
