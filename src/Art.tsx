const range = (n: number) => Array.from({ length: n }, (_, i) => i);
import { useId } from "react";
export function Logo() {
  const key = useId();
  return (
    <svg viewBox="0 0 42 44" width="38" height="40" aria-hidden="true">
      <defs>
        <linearGradient id={key} x2=".9" y2="1">
          <stop stopColor="#e8b959" />
          <stop offset="1" stopColor="#ae6b0e" />
        </linearGradient>
      </defs>
      <g fill={"url(#" + key + ")"}>
        <path d="M20 16C11 10 18 2 23 0c0 6 5 11-3 16Z" />
        {[0, 12].map((i) => (
          <g transform={"translate(0 " + i + ")"} key={i}>
            <path d="M19 29C5 27 7 18 3 11c9 2 17 5 16 18Z" />
            <path d="M22 29c0-12 9-15 18-18-4 6-2 15-18 18Z" />
          </g>
        ))}
      </g>
    </svg>
  );
}
function Ear({ x, y, a, s }: { x: number; y: number; a: number; s: number }) {
  return (
    <g
      transform={
        "translate(" + x + " " + y + ") rotate(" + a + ") scale(" + s + ")"
      }
      fill="currentColor"
    >
      <path d="M0 0L1 60M0 0V-16" stroke="currentColor" fill="none" />
      {range(8).map((i) => (
        <g key={i} transform={"translate(0 " + i * 6 + ")"}>
          {[-1, 1].map((k) => (
            <g key={k} transform={"scale(" + k + " 1)"}>
              <path d="M0 5Q-1 -1 6 -6Q7 0 0 5" />
              <path d="M5 -4L10 -20" stroke="currentColor" strokeWidth=".5" />
            </g>
          ))}
        </g>
      ))}
    </g>
  );
}
function Silo({ x, y }: { x: number; y: number }) {
  return (
    <g
      transform={"translate(" + x + " " + y + ")"}
      stroke="#a87a36"
      strokeWidth=".8"
    >
      <path d="M0 71V12L18 2L36 12V71" fill="url(#metal)" />
      <path d="M0 12L18 2L36 12Z" fill="#d3a05e" />
      <path d="M18 2L22 12H36Z" fill="#966423" />
      {range(14).map((i) => (
        <path key={i} d={"M1 " + (12 + i * 4) + "h34"} opacity=".56" />
      ))}
      <path d="M5 13V71M8 13V71M15 3V0H21V3" fill="none" />
    </g>
  );
}
function Tree({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={"translate(" + x + " " + y + ") scale(" + s + ")"}>
      <path d="M0 0V-14" stroke="#765523" strokeWidth="2" />
      <path d="M0 -6Q-13 -6 -5 -34L0 -48Q16 -5 0 -6" fill="#a58745" />
      <path d="M0 -6Q10 -7 0 -48Q15 -8 0 -6" fill="#6e5828" />
    </g>
  );
}
export function Mill() {
  return (
    <svg
      className="mill"
      viewBox="0 0 460 176"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="metal">
          <stop stopColor="#f7dda4" />
          <stop offset=".37" stopColor="#fff7dc" />
          <stop offset="1" stopColor="#c79455" />
        </linearGradient>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#ffeac0" />
        </linearGradient>
        <linearGradient id="field" x2=".4" y2="1">
          <stop stopColor="#f8d583" />
          <stop offset="1" stopColor="#d49536" />
        </linearGradient>
        <pattern
          id="lines"
          width="4"
          height="5"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <path d="M1 0V5" stroke="#9c6727" opacity=".28" strokeWidth=".9" />
        </pattern>
        <clipPath id="hill">
          <path d="M0 113Q80 97 255 176H0Z" />
        </clipPath>
      </defs>
      <path d="M0 0h460v176H0z" fill="url(#sky)" />
      <circle cx="115" cy="79" r="54" fill="#ffdfa0" opacity=".73" />
      <path
        d="M0 96L58 80L83 84L152 58L191 70L220 65L296 89L460 65V160H0"
        fill="#f6e6c1"
      />
      <path
        d="M0 108L70 93L90 95L132 80L222 100L390 67L460 88V145H0"
        fill="#ecd4a0"
      />
      <path d="M0 123Q94 73 224 113T460 89V166H0" fill="#d5b16f" />
      <path d="M0 123Q94 73 224 113T460 89V166H0" fill="url(#lines)" />
      {[
        [145, 30],
        [164, 21],
        [179, 34],
        [99, 53],
      ].map(([x, y]) => (
        <path
          key={x}
          transform={"translate(" + x + " " + y + ")"}
          d="M-6 -2Q-1 -2 0 1Q3 -3 7 -3"
          stroke="#866330"
          strokeWidth="1.5"
          fill="none"
        />
      ))}
      <g stroke="#95662b" strokeLinejoin="round" strokeWidth="1">
        <path d="M218 110V28L250 19L266 26V110" fill="#fcf0cb" />
        <path d="M250 20V110H266V26Z" fill="#c79658" />
        <path d="M215 29L250 18L269 26L266 28L250 22L215 32Z" fill="#805a29" />
        <path
          d="M243 20V9H250V18M322 60V32H331V57M210 55V39H328M211 36H327V40"
          fill="none"
        />
        <path
          d="M260 40L267 36L273 40L279 36L285 40L291 36L297 40L303 36L309 40L315 36L321 40L327 36"
          fill="none"
        />
        {range(6).map((i) => (
          <path
            key={i}
            d={"M223 " + (34 + 9 * i) + "h6v4h-6z m11 0h6v4h-6z m21 0h4v4h-4z"}
            fill="#896636"
          />
        ))}
        <path d="M222 86V62L206 51L180 60V110H221" fill="#f8e7be" />
        <path
          d="M178 61L206 51L224 62M206 51V105"
          fill="none"
          strokeWidth="2"
        />
        <path d="M185 69h14m-14 8h14m-14 8h14" strokeWidth="3" />
      </g>
      <Silo x={264} y={45} />
      <Silo x={301} y={45} />
      <Silo x={338} y={45} />
      <path d="M148 111V92L193 79L236 94V118" fill="#ffefc9" stroke="#986927" />
      <path d="M144 92L193 77L240 94H230L193 82L145 96Z" fill="#80582d" />
      <path
        d="M184 111V94h18v17M158 98h16v7h-16zm51 0h14v7h-14z"
        fill="#ab7b3c"
      />
      {[61, 72, 82, 138, 150, 244, 256, 377, 388, 409, 420].map((x, i) => (
        <Tree key={x} x={x} y={114 - (i % 3) * 2} s={0.45 + (i % 4) * 0.15} />
      ))}
      <path d="M0 122Q171 90 460 114V176H0Z" fill="#f5d07c" />
      <path d="M460 96Q291 98 106 176H460Z" fill="url(#field)" />
      {range(22).map((i) => (
        <path
          key={i}
          d={
            "M" +
            (106 + i * 18) +
            " 178Q" +
            (220 + i * 13) +
            " 121 " +
            (380 + i * 5) +
            " 102"
          }
          stroke={i % 2 ? "#c68a33" : "#ffdf93"}
          fill="none"
          strokeWidth="3"
        />
      ))}
      <path d="M0 134Q178 93 350 117Q190 112 25 176H0Z" fill="#ffebae" />
      <path d="M0 113Q80 97 255 176H0Z" fill="#d69a40" />
      <g clipPath="url(#hill)">
        {range(16).map((i) => (
          <path
            key={i}
            d={
              "M-10 " +
              (112 + i * 5) +
              "Q66 " +
              (100 + i * 6) +
              " " +
              (280 - i * 12) +
              " 186"
            }
            stroke="#ffde8b"
            strokeWidth="2"
            fill="none"
          />
        ))}
      </g>
      {range(50).map((i) => (
        <g key={i} color={["#c0862d", "#9f6723", "#efbb56", "#b3792d"][i % 4]}>
          <Ear
            x={i * 10}
            y={135 + Math.sin(i * 2) * 16 + Math.sin(i / 18) * 30}
            a={i % 2 ? 10 : -17}
            s={0.36 + (i % 3) * 0.1}
          />
        </g>
      ))}
    </svg>
  );
}
export function Bags() {
  return (
    <svg viewBox="0 0 132 100" className="bags" aria-hidden="true">
      <defs>
        <linearGradient id="kraft">
          <stop stopColor="#d1a66e" />
          <stop offset=".16" stopColor="#f3d59d" />
          <stop offset=".48" stopColor="#ffe7b6" />
          <stop offset=".84" stopColor="#f5d69e" />
          <stop offset="1" stopColor="#cca56e" />
        </linearGradient>
        <linearGradient id="paper">
          <stop stopColor="#e4d8bf" />
          <stop offset=".18" stopColor="#fffdf7" />
          <stop offset=".6" stopColor="#fffefb" />
          <stop offset="1" stopColor="#ebdbbe" />
        </linearGradient>
      </defs>
      <ellipse cx="66" cy="90" rx="63" ry="5" fill="#584423" opacity=".12" />
      {[1, 0].map((i) => (
        <g
          key={i}
          transform={
            i
              ? "translate(55 4) rotate(8 36 50)"
              : "translate(10 13) rotate(-5 36 50)"
          }
        >
          <path
            d="M12 4H62L59 12Q71 30 66 62L71 79Q37 86 2 79L6 65Q0 38 15 12Z"
            fill={i ? "url(#kraft)" : "url(#paper)"}
            stroke="#c4a06c"
          />
          <path
            d="M13 8H61M15 11H59M7 67Q36 72 66 67"
            fill="none"
            stroke="#ac8141"
            strokeDasharray="2 1"
          />
          <path
            d="M7 55Q36 59 66 55V65Q36 70 7 65Z"
            fill={i ? "#876439" : "#d39a3e"}
          />
          <g
            transform="translate(36 24) scale(.51)"
            color={i ? "#81572c" : "#b77a17"}
          >
            <Ear x={0} y={0} a={0} s={0.53} />
          </g>
          <path d="M29 44h14m-20 4h26" stroke="#916836" strokeWidth="2" />
        </g>
      ))}
    </svg>
  );
}
