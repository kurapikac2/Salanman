import { useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  ArrowRight,
  Wallet,
  Truck,
  ChartNoAxesCombined,
  Clock3,
} from "lucide-react";
import { type Data, sum, num, bills, ton, stock, date } from "./model";
import { useApp, OrderList, Empty } from "./shared";
import { Mill } from "./Art";
export const metrics = ["Доход", "Получено", "Отгружено", "Долг"] as const;
export const titles = [
  "Продажи",
  "Поступления",
  "Отгружено",
  "Дебиторская задолженность",
];
export function numbers(d: Data, start: number, end: number) {
  return d.orders.map((o) => {
    const qty = sum(o.trips, (t) =>
      t.delivered !== undefined && t.delivered >= start && t.delivered <= end
        ? t.qty
        : 0,
    );
    const issued = sum(bills(o), (b) => (b.delivered! <= end ? b.amount : 0));
    const receipts = sum(o.payments, (p) => (p.day <= end ? p.amount : 0));
    return {
      o,
      values: [
        qty * o.price,
        sum(o.payments, (p) => (p.day >= start && p.day <= end ? p.amount : 0)),
        qty,
        Math.max(0, issued - receipts),
      ],
    };
  });
}
export const aggregate = (d: Data, start: number, end: number) => {
  const rows = numbers(d, start, end);
  return metrics.map((_, i) => sum(rows, (r) => r.values[i]));
};
function path(values: number[], limit: number, width: number, height: number) {
  const dx = width / (values.length - 1),
    ys = values.map((v) => height * (1 - v / limit));
  return ys.reduce(
    (s, y, i) =>
      i
        ? s +
          " C" +
          (i - 0.55) * dx +
          " " +
          ys[i - 1] +
          " " +
          (i - 0.45) * dx +
          " " +
          y +
          " " +
          dx * i +
          " " +
          y
        : "M0 " + y,
    "",
  );
}
function Spark({ values, id }: { values: number[]; id: number }) {
  const base = Math.min(0, ...values);
  const line = path(
    values.map((v) => v - base),
    Math.max(...values, 1) - base,
    96,
    30,
  );
  return (
    <svg
      className="spark"
      aria-hidden="true"
      viewBox="-2 -3 100 44"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={"spark" + id} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".21" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={line + " V40H0Z"} fill={"url(#spark" + id + ")"} />
      <path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
export function Tiles() {
  const { data, period, open } = useApp();
  const values = aggregate(data, data.day - period + 1, data.day),
    before = aggregate(data, data.day - period * 2 + 1, data.day - period);
  const daily = Array.from({ length: 14 }, (_, j) =>
    aggregate(data, data.day - 13 + j, data.day - 13 + j),
  );
  return (
    <div className="tiles">
      {metrics.map((m, i) => {
        const Icon = [ChartNoAxesCombined, Wallet, Truck, Clock3][i],
          delta = before[i]
            ? Math.round((values[i] / before[i] - 1) * 1000) / 10
            : null;
        return (
          <button
            title="Сравнение с предыдущим периодом"
            key={m}
            className={"card tile tone" + i}
            onClick={() => open(m)}
          >
            <span className="metricName">
              <i>
                <Icon size={18} />
              </i>
              {i === 3 ? "Долг клиентов" : titles[i]}
            </span>
            <strong>
              {i === 2
                ? num(values[i] / 20)
                : num(
                    Math.abs(values[i]) < 1000000
                      ? values[i]
                      : Math.round(values[i] / 10000) / 100,
                  )}{" "}
              <small>
                {i === 2
                  ? "т"
                  : Math.abs(values[i]) < 1000000
                    ? "UZS"
                    : "млн UZS"}
              </small>
            </strong>
            <span className="trend">
              {delta === null || delta === 0 ? (
                <small>
                  {delta === null ? "Нет сравнения" : "Без изменений"}
                </small>
              ) : (
                <span className={delta < 0 === (i === 3) ? "up" : "down"}>
                  {delta < 0 ? (
                    <ArrowDownRight size={15} />
                  ) : (
                    <ArrowUpRight size={15} />
                  )}
                  {num(Math.abs(delta))}%
                </span>
              )}
              {daily.some((v) => v[i] !== 0) && (
                <Spark id={i} values={daily.map((v) => v[i])} />
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
function Graph() {
  const { period, data } = useApp();
  const [cumulative, accumulate] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const [visible, show] = useState([true, true]);
  const rows = Array.from({ length: period }, (_, i) => {
    const day = data.day - period + 1 + i;
    return {
      day,
      v: aggregate(data, cumulative ? data.day - period + 1 : day, day)
        .slice(0, 2)
        .map((v) => v / 1e6),
    };
  });
  const ceiling = Math.max(1, ...rows.flatMap((r) => r.v)),
    unit = ceiling > 200 ? 25 : ceiling > 50 ? 10 : 1;
  const floor = Math.min(
    0,
    Math.floor(Math.min(...rows.flatMap((r) => r.v)) / unit) * unit,
  );
  const limit = Math.ceil((ceiling - floor) / 4 / unit) * unit * 4;
  const h = hover === null ? null : rows[hover];
  return (
    <section className="card graph">
      <div className="between">
        <h2>Динамика продаж</h2>
        <select
          className="select"
          aria-label="Суммирование данных"
          value={Number(cumulative)}
          onChange={(e) => accumulate(!!+e.target.value)}
        >
          <option value="0">По дням</option>
          <option value="1">Накопительно</option>
        </select>
      </div>
      <div className="legend">
        {["Продажи", "Поступления"].map((s, i) => (
          <button
            key={s}
            aria-pressed={visible[i]}
            onClick={() => {
              const next = [...visible];
              next[i] = !next[i];
              if (!next.some(Boolean)) next[1 - i] = true;
              show(next);
            }}
          >
            <i />
            {s}
          </button>
        ))}
        <span>млн UZS</span>
      </div>
      {rows.some((r) => r.v.some(Boolean)) ? (
        <div className="plot" onMouseLeave={() => setHover(null)}>
          {[4, 3, 2, 1, 0].map((i) => (
            <div className="level" key={i} style={{ top: 100 - i * 25 + "%" }}>
              <span>{floor + (limit * i) / 4}</span>
            </div>
          ))}
          <svg
            aria-hidden="true"
            viewBox="0 0 600 200"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="area" x2="0" y2="1">
                <stop stopColor="#efaf38" stopOpacity=".29" />
                <stop offset="1" stopColor="#efd398" stopOpacity=".03" />
              </linearGradient>
            </defs>
            {[0, 1].map((i) => {
              const line = path(
                rows.map((r) => r.v[i] - floor),
                limit,
                600,
                200,
              );
              return (
                visible[i] && (
                  <g key={i}>
                    {!i && <path d={line + " V200H0Z"} fill="url(#area)" />}
                    <path
                      d={line}
                      stroke={i ? "#698ed8" : "#da951f"}
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                      fill="none"
                    />
                  </g>
                )
              );
            })}
          </svg>
          {rows.map((r, i) => (
            <button
              key={r.day}
              aria-label={
                date(r.day) +
                ". Продажи " +
                num(r.v[0]) +
                ", поступления " +
                num(r.v[1]) +
                " млн UZS"
              }
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              onMouseEnter={() => setHover(i)}
              onClick={() => setHover(i)}
              style={{
                left: (i / (period - 1)) * 100 + "%",
                width: 100 / (period - 1) + "%",
              }}
            >
              {r.v.map(
                (v, k) =>
                  visible[k] &&
                  (period === 7 || hover === i) && (
                    <i
                      key={k}
                      style={{
                        bottom: (100 * (v - floor)) / limit + "%",
                        background: k ? "#698ed8" : "#da951f",
                      }}
                    />
                  ),
              )}
              {((i % Math.ceil(period / 7) === 0 && i !== 12) ||
                i === period - 1) && <span>{date(r.day)}</span>}
            </button>
          ))}
          {h && hover !== null && (
            <div
              className="tip"
              style={{
                left:
                  Math.min(100, Math.max(0, (hover / (period - 1)) * 100)) +
                  "%",
                transform: "translateX(-" + (hover / (period - 1)) * 100 + "%)",
              }}
            >
              <b>{date(h.day)} · млн UZS</b>
              <br />
              Продажи　{num(h.v[0])}
              <br />
              Поступления　{num(h.v[1])}
            </div>
          )}
        </div>
      ) : (
        <div className="zero">
          <ChartNoAxesCombined size={32} />
          <b>Пока нет операций за период</b>
          <p>Здесь появятся суммы передач и поступлений по дням.</p>
        </div>
      )}
    </section>
  );
}
function Warehouse() {
  const { go, data, open } = useApp();
  return (
    <section className="card warehouse">
      <div className="between">
        <h2>Запасы муки</h2>
        <button
          className="icon"
          aria-label="Открыть склад"
          onClick={() => go("Склад")}
        >
          <ArrowUpRight size={19} />
        </button>
      </div>
      <div className="stockTitle">
        <b>{ton(data.goods.reduce((s, _, i) => s + stock(data, i).free, 0))}</b>{" "}
        доступно
      </div>
      {data.goods.slice(-3).map((g, j) => (
        <button
          className="stockLine"
          key={j}
          onClick={() => open("Партия", Math.max(0, data.goods.length - 3) + j)}
        >
          <i />
          <span>
            {g} · {data.lots.slice(-3)[j]}
          </span>
          <b>{ton(stock(data, Math.max(0, data.goods.length - 3) + j).free)}</b>
        </button>
      ))}
      {!data.goods.length && <p>На склад ещё не поступала мука</p>}
      <Mill />
    </section>
  );
}
export default function Overview() {
  const { go, data, period, open } = useApp();
  return (
    <>
      {(!data.customers.length || !data.lots.length || !data.orders.length) && (
        <div className="card between welcome">
          <div>
            <h2>Начало работы</h2>
            <p>
              Добавьте клиента и примите партию муки, чтобы оформить первый
              заказ.
            </p>
          </div>
          <button
            className="secondary"
            onClick={() =>
              open(
                !data.customers.length
                  ? "Новый клиент"
                  : !data.lots.length
                    ? "Приход муки"
                    : "Новый заказ",
              )
            }
          >
            {!data.customers.length
              ? "Добавить клиента"
              : !data.lots.length
                ? "Принять партию"
                : "Создать заказ"}
          </button>
        </div>
      )}
      <Tiles />
      <div className="visuals">
        <Graph key={period} />
        <Warehouse />
      </div>
      <section className="card">
        <div className="between sectionHeading">
          <h2>Последние заказы</h2>
          <button className="link" onClick={() => go("Заказы")}>
            Все заказы <ArrowRight size={16} />
          </button>
        </div>
        <OrderList items={data.orders.slice(0, 5)} />
      </section>
    </>
  );
}
