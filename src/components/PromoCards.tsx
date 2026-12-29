/* eslint-disable @next/next/no-img-element */

const SPARKS = [
  { left: "14%", top: "34%", delay: "0s" },
  { left: "82%", top: "28%", delay: "-0.7s" },
  { left: "72%", top: "76%", delay: "-1.4s" },
  { left: "20%", top: "80%", delay: "-1.9s" },
];

const BONUS_ART = [
  { src: "/art/crown.png", className: "is-back-left" },
  { src: "/art/coin.png", className: "is-back-right" },
  { src: "/art/ring.png", className: "is-main" },
];

const CASE_ART = [
  { src: "/art/lollipop.png", className: "is-back-left" },
  { src: "/art/bear.png", className: "is-back-right" },
  { src: "/art/gift.png", className: "is-main" },
];

function Stage({ art, title }: { art: typeof BONUS_ART; title: React.ReactNode }) {
  return (
    <span className="drop-stage" aria-hidden>
      <span className="drop-rays" />
      <span className="drop-title">{title}</span>
      {art.map((item, i) => (
        <img key={item.src} src={item.src} alt="" className={`drop-art ${item.className}`} style={{ animationDelay: `${-i * 0.9}s` }} />
      ))}
      {SPARKS.map((spark) => (
        <i key={spark.delay} className="drop-spark" style={{ left: spark.left, top: spark.top, animationDelay: spark.delay }} />
      ))}
    </span>
  );
}

export function PromoCards({ onOpenCases }: { onOpenCases: () => void }) {
  return (
    <div className="promo-grid">
      <div className="drop is-gold">
        <Stage art={BONUS_ART} title={<>FREE<em>24</em></>} />
        <span className="drop-foot">
          <span>
            <b>Бонус дня</b>
            <small>скоро</small>
          </span>
          <button type="button" className="drop-btn" disabled>
            FREE
          </button>
        </span>
      </div>

      <button type="button" className="drop is-violet" onClick={onOpenCases}>
        <Stage art={CASE_ART} title="GIFTS" />
        <span className="drop-foot">
          <span>
            <b>Кейсы</b>
            <small>от 1 TON</small>
          </span>
          <span className="drop-btn">Открыть</span>
        </span>
      </button>
    </div>
  );
}
