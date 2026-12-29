const MINE_CELLS = ["gem", "", "bomb", "", "gem", "", "", "", "gem"];
const REVEAL_DELAY: Record<number, string> = { 0: "0s", 4: "0.5s", 8: "1s", 2: "1.6s" };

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
            <div className="hub-cells">
              {MINE_CELLS.map((kind, i) => (
                <i key={i} data-kind={kind || undefined} style={{ ["--d" as string]: REVEAL_DELAY[i] }} />
              ))}
            </div>
          </div>
          Мины
        </div>
        <div className="hub-tile hub-cases">
          <div className="hub-art" aria-hidden>
            <svg viewBox="0 0 80 80">
              <path className="hub-shine" d="M40 2 L45 24 L66 14 L52 32 L40 36 L28 32 L14 14 L35 24 Z" fill="#fff6c0" />
              <rect x="17" y="36" width="46" height="34" rx="5" fill="#7b2ff7" />
              <rect x="35" y="36" width="10" height="34" fill="#ffd54f" />
              <rect x="17" y="36" width="46" height="6" fill="rgba(0,0,0,0.25)" />
              <g className="hub-lid">
                <rect x="13" y="26" width="54" height="13" rx="4" fill="#9b5cff" />
                <rect x="35" y="26" width="10" height="13" fill="#ffe082" />
                <path d="M40 26 C30 10 18 20 40 26 C62 20 50 10 40 26 Z" fill="#ffd54f" />
              </g>
            </svg>
          </div>
          Кейсы
        </div>
      </div>
    </button>
  );
}
