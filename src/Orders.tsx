import { Bags } from "./Art";
import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, CircleAlert } from "lucide-react";
import {
  type Order,
  type Command,
  type Action,
  num,
  money,
  ton,
  longDate,
  load,
  stock,
  total,
  shipped,
  delivered,
  paid,
  debt,
  advance,
  bills,
  late,
  responsible,
  allowed,
} from "./model";
import { useApp, Badge, Line, Sheet, Empty, Client } from "./shared";
export type Commit = (cmd: Command) => Promise<string | undefined>;
const verb: Record<string, string> = {
  unreserve: "Снять резерв",
  cancel: "Отменить заказ",
  reverse: "Сторнировать платёж",
  create: "Создать заказ",
  confirm: "Подтвердить заказ",
  approve: "Одобрить лимит",
  reserve: "Зарезервировать",
  ship: "Оформить выезд",
  deliver: "Подтвердить передачу",
  pay: "Внести оплату",
  hold: "Карантин",
  release: "Снять карантин",
};
export function Create({
  client = 0,
  commit,
}: {
  client?: number;
  commit: Commit;
}) {
  const { data, open } = useApp();
  const { customers, goods, lots } = data;
  const [id, choose] = useState(client),
    [sku, pick] = useState(0),
    [n, qty] = useState(""),
    [error, fail] = useState("");
  if (!customers.length || !goods.length)
    return (
      <>
        <p>Для заказа нужны клиент и партия муки.</p>
        <button
          className="primary wide"
          onClick={() =>
            open(customers.length ? "Приход муки" : "Новый клиент")
          }
        >
          {customers.length ? "Приход муки" : "Новый клиент"}
        </button>
      </>
    );
  const c = customers[id],
    free = stock(data, sku).free;
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        fail(
          (await commit({
            action: "create",
            amount: +n,
            sku,
            client: id,
            day: data.day,
          })) || "",
        );
      }}
    >
      <label>
        Клиент
        <select data-focus value={id} onChange={(e) => choose(+e.target.value)}>
          {customers.map((c, i) => (
            <option key={i} value={i}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Пшеничная мука · мешок 50 кг
        <select value={sku} onChange={(e) => pick(+e.target.value)}>
          {goods.map((g, i) => (
            <option key={i} value={i}>
              {g} · {lots[i]} · {stock(data, i).free} свободно
            </option>
          ))}
        </select>
      </label>
      <label>
        Количество мешков
        <input
          type="number"
          min="1"
          max="100000"
          required
          value={n}
          onChange={(e) => qty(e.target.value)}
        />
      </label>
      <div className="well">
        <Line title="Доступно">
          {free} меш. · {ton(free)}
        </Line>
        <Line title="Цена по договору">{money(c.price)}</Line>
        <Line title={ton(+n)}>{money(+n * c.price)}</Line>
      </div>
      {+n > free && (
        <p className="warning">
          Не хватает {num(+n - free)} мешков. После подтверждения можно выбрать
          частичный резерв.
        </p>
      )}
      <Submit error={error}>Создать заказ</Submit>
    </form>
  );
}
function Submit({ error, children }: { error: string; children: string }) {
  return (
    <>
      {error && (
        <p role="alert" className="warning">
          {error}
        </p>
      )}
      <button className="primary wide">
        {children}
        <ArrowRight size={17} />
      </button>
    </>
  );
}
function ActionSheet({
  action,
  index,
  o,
  commit,
}: {
  action: Action;
  index: number;
  o: Order;
  commit: Commit;
}) {
  const { data, role } = useApp(),
    { customers, lots } = data,
    free = stock(data, o.sku).free,
    missing = o.qty - shipped(o) - o.reserved;
  const max =
    action === "reserve"
      ? Math.min(free, missing)
      : action === "ship"
        ? o.reserved
        : 1e11;
  const [note, setNote] = useState("");
  const [n, set] = useState(String(action === "pay" ? debt(o) : max)),
    [error, fail] = useState("");
  const confirm = async (e: FormEvent) => {
    e.preventDefault();
    fail(
      (await commit({
        action,
        note,
        amount: +n,
        id: o.id,
        index: action === "deliver" ? o.trips[index].id : index,
      })) || "",
    );
  };
  const limit = customers[o.client].limit,
    exposure = load(data, o);
  if (!allowed(role, action))
    return (
      <p className="warning">
        Для этой операции нужна роль «{responsible[action]}». Обратитесь к
        ответственному сотруднику.
      </p>
    );
  return (
    <form onSubmit={confirm}>
      <Line title={"SO-" + o.id}>{customers[o.client].name}</Line>
      {(action === "confirm" || action === "approve") && (
        <>
          <Line title="Сумма заказа">{money(total(o))}</Line>
          <Line title="Общая нагрузка">{money(exposure)}</Line>
          <Line title="Лимит">{money(limit)}</Line>
          {limit < exposure && (
            <p className="warning">
              Превышение на {money(exposure - limit)}. Требуется решение
              директора.
            </p>
          )}
        </>
      )}
      {action === "reserve" && (
        <>
          <Line title={"Свободно · " + lots[o.sku]}>{num(free)} меш.</Line>
          <Line title="Не зарезервировано">{num(missing)} меш.</Line>
        </>
      )}
      {action === "ship" && (
        <Line title={"В резерве · " + lots[o.sku]}>{max} меш.</Line>
      )}
      {action === "deliver" && (
        <>
          <Line title={"Рейс № " + (index + 1)}>{ton(o.trips[index].qty)}</Line>
          <Line title="Будет начислено">
            {money(o.trips[index].qty * o.price)}
          </Line>
        </>
      )}
      {action === "pay" && <Line title="Долг">{money(debt(o))}</Line>}
      {["reserve", "ship", "pay"].includes(action) && (
        <label>
          {action === "pay" ? "Сумма платежа, UZS" : "Количество мешков"}
          <input
            data-focus
            type="number"
            min="1"
            max={max}
            required
            value={n}
            onChange={(e) => set(e.target.value)}
          />
        </label>
      )}
      {action === "pay" && (
        <div className="well">
          <small>Распределение по срокам</small>
          {bills(o)
            .filter((b) => b.open)
            .map((b, i, a) => (
              <Line key={b.index} title={"Рейс № " + (b.index + 1)}>
                {money(
                  Math.max(
                    0,
                    Math.min(
                      b.open,
                      +n - a.slice(0, i).reduce((v, x) => v + x.open, 0),
                    ),
                  ),
                )}
              </Line>
            ))}
          <Line title="В аванс">{money(Math.max(0, +n - debt(o)))}</Line>
        </div>
      )}
      {["ship", "deliver", "pay", "cancel", "reverse"].includes(action) && (
        <label>
          {action === "ship"
            ? "Номер машины"
            : action === "deliver"
              ? "Получатель"
              : action === "pay"
                ? "Уникальный номер платежа"
                : "Основание"}
          <input
            required
            value={note}
            maxLength={80}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
      )}
      {action === "reverse" && (
        <p>
          Будет создана обратная запись для платежа{" "}
          {o.payments.find((p) => p.id === index)?.reference}.
        </p>
      )}
      {action === "ship" && (
        <p>
          После выезда груз будет в пути. Начисление появится при передаче
          клиенту.
        </p>
      )}
      <Submit error={error}>
        {action === "reserve" && +n < missing
          ? "Подтвердить частичный резерв"
          : action === "confirm" && limit < exposure
            ? "Запросить согласование"
            : action === "pay"
              ? "Распределить платёж"
              : verb[action]}
      </Submit>
    </form>
  );
}
export function Detail({
  o,
  commit,
  back,
}: {
  o: Order;
  commit: Commit;
  back: () => void;
}) {
  const { data, open } = useApp();
  const [cmd, set] = useState<{ action: Action; index: number }>();
  const { customers, goods, lots } = data;
  const st = stock(data, o.sku),
    missing = o.qty - shipped(o) - o.reserved,
    inTransit = shipped(o) - delivered(o),
    held = data.held[o.sku];
  function button(action: Action, index = 0, primary = false) {
    return (
      <button
        className={primary ? "primary" : "secondary"}
        onClick={() => set({ action, index })}
      >
        {verb[action]}
        <ArrowRight size={16} />
      </button>
    );
  }
  const first = o.trips.findIndex((t) => t.delivered === undefined);
  const next =
    o.stage === "cancelled"
      ? null
      : o.stage === "draft"
        ? button("confirm", 0, true)
        : o.stage === "review"
          ? button("approve", 0, true)
          : first >= 0 && !held
            ? button("deliver", first, true)
            : o.reserved && !held
              ? button("ship", 0, true)
              : missing && st.free
                ? button("reserve", 0, true)
                : null;
  return (
    <>
      <button className="link back" onClick={back}>
        <ArrowLeft size={17} />
        Назад
      </button>
      <div className="heading">
        <div className="inline">
          <h1>Заказ SO-{o.id}</h1>
          <Badge o={o} />
        </div>
        <div className="actions">
          <button className="secondary" onClick={() => window.print()}>
            Печать
          </button>
          {next}
        </div>
      </div>
      {held && (
        <p className="warning">
          <CircleAlert size={18} />
          Партия {lots[o.sku]} на карантине. Выезд и передача приостановлены.
          Лаборатория должна разрешить расход.
        </p>
      )}
      {missing > st.free && o.stage === "active" && !held && (
        <p className="warning">
          Не хватает {missing - st.free} мешков. Доступно для резерва {st.free}.
        </p>
      )}
      <div className="split">
        <div className="stack">
          <section className="card pad">
            <div className="between">
              <h2>Состав заказа</h2>
              <small>{longDate(o.day)}</small>
            </div>
            <Line
              title={<Client id={o.client} />}
              onClick={() => open("Клиент", o.client)}
            >
              {customers[o.client].city}
            </Line>
            <button className="product" onClick={() => open("Партия", o.sku)}>
              <Bags />
              <span>
                <small>Пшеничная мука</small>
                <b>{goods[o.sku]}</b>
                <small>
                  {lots[o.sku]} · {ton(o.qty)} · 50 кг/меш.
                </small>
              </span>
              <ArrowRight size={17} />
            </button>
            <Line title={num(o.qty) + " × " + num(o.price)}>
              {money(total(o))}
            </Line>
            <div className="well">
              <div className="between">
                <b>
                  Передано {delivered(o)} из {o.qty}
                </b>
                <b>{Math.round((100 * delivered(o)) / o.qty)}%</b>
              </div>
              <progress
                aria-label="Передано мешков"
                value={delivered(o)}
                max={o.qty}
              />
              <div className="between">
                <small>Резерв · {o.reserved} меш.</small>
                <small>В пути · {inTransit} меш.</small>
              </div>
            </div>
            {o.stage === "active" &&
              missing > 0 &&
              st.free > 0 &&
              !!(o.reserved || inTransit) &&
              button("reserve")}
            <div className="actions">
              {!!o.reserved && button("unreserve")}
              {!o.trips.length && o.stage !== "cancelled" && button("cancel")}
            </div>
            {o.stage === "review" && (
              <p className="warning">
                Нагрузка {money(load(data, o))}. Ожидается решение директора.
              </p>
            )}
          </section>
          <section className="card pad">
            <div className="between">
              <h2>Рейсы</h2>
              {!!o.reserved && first >= 0 && button("ship")}
            </div>
            {!o.trips.length && <Empty>Рейсов пока нет</Empty>}
            {o.trips.map((t, i) => (
              <div key={i} className="line">
                <span>
                  № {i + 1} · {ton(t.qty)}
                  <small>
                    Выезд {longDate(t.day)} · {t.vehicle}{" "}
                    {t.recipient && " → " + t.recipient}
                  </small>
                </span>
                {t.delivered !== undefined ? (
                  <strong>
                    <Check size={16} /> Передано {longDate(t.delivered)}
                  </strong>
                ) : held ? (
                  "Заблокирован"
                ) : (
                  button("deliver", i)
                )}
              </div>
            ))}
          </section>
        </div>
        <div className="stack">
          <section className="card pad">
            <h2>Расчёты</h2>
            <div className="balance">
              <small>{advance(o) ? "Аванс клиента" : "К оплате"}</small>
              <b>
                {num(advance(o) || debt(o))} <small>UZS</small>
              </b>
            </div>
            <Line title="Начислено">{money(delivered(o) * o.price)}</Line>
            <Line title="Получено">{money(paid(o))}</Line>
            <small>
              {bills(o).length
                ? "Распределение по рейсам"
                : "Начисление появится после передачи"}
            </small>
            {!!late(o, data.day) && (
              <p className="warning">Просрочено {money(late(o, data.day))}</p>
            )}
            {bills(o).map((b) => (
              <Line
                key={b.index}
                title={"Рейс № " + (b.index + 1) + " · до " + longDate(b.due)}
              >
                {b.open ? money(b.open) : "Оплачено"}
                {b.open > 0 &&
                  data.day > b.due &&
                  " · " + (data.day - b.due) + " дн."}
              </Line>
            ))}
            {!!debt(o) && <div className="paymentAction">{button("pay")}</div>}
          </section>
          <section className="card pad">
            <h2>История</h2>
            {o.payments
              .filter(
                (p) =>
                  p.amount > 0 && !o.payments.some((r) => r.reverses === p.id),
              )
              .map((p) => (
                <div className="line" key={p.id}>
                  {p.reference} · {money(p.amount)}
                  {button("reverse", p.id)}
                </div>
              ))}
            {[
              { d: o.day, s: "Создан заказ" },
              ...o.trips.flatMap((t, i) => [
                { d: t.day, s: "Выезд рейса № " + (i + 1) },
                ...(t.delivered !== undefined
                  ? [{ d: t.delivered, s: "Передано " + ton(t.qty) }]
                  : []),
              ]),
              ...o.payments.map((p) => ({
                d: p.day,
                s: (p.amount < 0 ? "Сторно " : "Оплата ") + money(p.amount),
              })),
            ]
              .reverse()
              .sort((a, b) => b.d - a.d)
              .map((e, i) => (
                <Line key={i} title={longDate(e.d)}>
                  {e.s}
                </Line>
              ))}
          </section>
        </div>
      </div>
      {cmd && (
        <Sheet title={verb[cmd.action]} close={() => set(undefined)}>
          <ActionSheet
            {...cmd}
            o={o}
            commit={async (c) => {
              const error = await commit(c);
              if (!error) set(undefined);
              return error;
            }}
          />
        </Sheet>
      )}
    </>
  );
}
