// Original panel art, one idea per color. All flat shapes, no images.
const petal = 'M0 0C4 -13 17 -20 30 -17C31 -5 24 9 9 11C4 11 1 7 0 0Z';

const PETALS = [[40, 90, 3.4, 20], [150, 40, 1.6, 130], [210, 210, 5.2, -35], [70, 300, 2.2, 70], [250, 90, 2, 200], [30, 460, 4.4, -10], [190, 420, 1.8, 95], [270, 520, 3.2, 150], [120, 560, 1.5, 10], [110, 190, 1.2, 250]];
const SHARDS = ['0,600 70,250 120,600', '90,600 190,120 210,600', '180,600 300,300 300,600', '0,600 0,420 40,600', '140,600 158,380 240,600', '300,0 210,0 300,150', '300,0 120,0 262,64'];
const LANES = [[30, 0, 90], [30, 210, 60], [30, 430, 120], [100, 90, 140], [100, 330, 50], [100, 520, 60], [170, 20, 60], [170, 180, 170], [170, 460, 60], [240, 120, 60], [240, 280, 60], [240, 420, 150]];

export default function Art({ mode }) {
  return (
    <svg className="art" viewBox="0 0 300 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {mode === 'fruits' && (
        <>
          <path d="M-40 640 L340 60 L340 180 L40 640Z" fill="#8a071b" />
          <path d="M-40 420 L340 -160 L340 -110 L-40 480Z" fill="#c81a33" />
          {PETALS.map(([x, y, s, r], i) => <path key={i} d={petal} transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`} fill={i % 3 === 0 ? '#ff5a68' : i % 3 === 1 ? '#6d0213' : '#e02a42'} />)}
        </>
      )}
      {mode === 'osu' && (
        <>
          <path d="M-20 0 L340 0 L340 220 L-20 520Z" fill="#dce8f4" />
          {SHARDS.map((p, i) => <polygon key={i} points={p} fill={['#b6d2ec', '#8fbbe2', '#c9dff3', '#a5c8e8', '#ffffff', '#c4dbf0', '#ffffff'][i]} />)}
          <polygon points="190,120 200,360 210,600 150,340" fill="#ffffff" opacity=".7" />
        </>
      )}
      {mode === 'mania' && (
        <>
          {[0, 1, 2, 3].map((i) => <rect key={i} x={i * 70 + 12} y="0" width="56" height="600" fill={i % 2 ? '#15101f' : '#1c152b'} />)}
          {LANES.map(([x, y, h], i) => <rect key={i} x={x - 18} y={y} width="56" height={h} fill={i % 4 === 1 ? '#8f5cf0' : i % 4 === 3 ? '#4d2f8c' : '#2f2150'} />)}
          <path d="M-20 520 L340 330 L340 352 L-20 556Z" fill="#b48cff" />
        </>
      )}
      {mode === 'taiko' && (
        <>
          {Array.from({ length: 12 }, (_, i) => <polygon key={i} points="0,-34 620,-78 620,78 0,34" transform={`translate(210 420) rotate(${i * 30 + 8})`} fill={i % 2 ? '#ffcf33' : '#e89f00'} />)}
          <circle cx="210" cy="420" r="172" fill="#1f1604" /><circle cx="210" cy="420" r="150" fill="#fff0bd" />
          <circle cx="210" cy="420" r="96" fill="#e4461f" /><path d="M210 324a96 96 0 0 1 96 96h-34a62 62 0 0 0-62-62z" fill="#ff7a45" />
        </>
      )}
    </svg>
  );
}

// Slow drift behind the page: petals, frost, notes or sparks.
const DRIFT = Array.from({ length: 16 }, (_, i) => ({ left: (i * 61) % 100, dur: 13 + ((i * 7) % 11), delay: -((i * 5.3) % 24), size: 9 + ((i * 5) % 13), sway: ((i * 37) % 120) - 60 }));
export function Drift({ mode }) {
  return (
    <div className="drift" data-kind={mode} aria-hidden="true">
      {DRIFT.map((d, i) => <i key={i} style={{ left: `${d.left}%`, width: d.size, height: d.size, animationDuration: `${d.dur}s`, animationDelay: `${d.delay}s`, '--sway': `${d.sway}px` }} />)}
    </div>
  );
}

export const Cape = () => (
  <svg className="cape" viewBox="0 0 720 900" aria-hidden="true">
    <path d="M300 330C210 400 130 520 20 590C70 600 95 596 130 580C90 660 40 710 -10 740C70 750 130 730 180 690C160 740 140 780 110 815C230 800 330 700 420 600C500 660 560 700 640 716C600 670 585 640 580 600C625 625 660 632 705 628C600 540 520 420 440 330Z" fill="var(--cape)" />
    <path d="M300 330C260 430 210 560 110 815C190 770 260 640 330 500ZM440 330C450 430 500 580 640 716C560 700 500 660 420 600Z" fill="var(--cape-dark)" />
  </svg>
);
