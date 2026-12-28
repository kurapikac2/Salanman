import { report } from "./report";
import { Admin } from "./Admin";
import { useState } from "react";
import { Check, Search, Plus, PackageOpen, TriangleAlert } from "lucide-react";
import {
  type Data,
  stock,
  debt,
  late,
  advance,
  sum,
  ton,
  money,
  longDate,
  delivered,
  total,
  type Order,
  type Action,
} from "./model";
import {
  useApp,
  Client,
  OrderList,
  Empty,
  Line,
  notices,
  status,
  type Modal,
} from "./shared";
import { type Commit, Create } from "./Orders";
import { metrics, numbers, titles, Tiles } from "./Overview";
export function Tasks() {
  const { data, go } = useApp();
  const items = notices(data);
  return items.length ? (
    <>
      {items.map((x, i) => (
        <Line
          key={i}
          title={
            <>
              {x.title}
              <small>{x.desc}</small>
            </>
          }
          onClick={() => go("Заказы", x.id)}
        >
          SO-{x.id}
        </Line>
      ))}
    </>
  ) : (
    <Empty>Все задачи выполнены</Empty>
  );
}
const matches = ({ customers, lots }: Data, o: Order, q: string) =>
  ("so-" + o.id + " " + customers[o.client].name + " " + lots[o.sku])
    .toLowerCase()
    .includes(q.trim().toLowerCase());
export function Sections({
  page,
  q,
  query,
  filter,
  select,
}: {
  page: string;
  q: string;
  query: (s: string) => void;
  filter: string;
  select: (s: string) => void;
}) {
  const { data, go, open } = useApp();
  const { goods, lots, customers } = data;
  const name = page;
  const finance = name === "Финансы";
  const orders = data.orders.filter(
    (o) =>
      (!finance || delivered(o)) &&
      matches(data, o, q) &&
      (!filter ||
        (finance
          ? filter === "Просрочено"
            ? late(o, data.day)
            : filter === "С долгом"
              ? debt(o)
              : !debt(o)
          : status(o)[0] === filter)),
  );
  if (name === "Задачи")
    return (
      <section className="card pad">
        <Tasks />
      </section>
    );
  if (name === "Склад")
    return (
      <>
        <section className="card pad">
          <div className="between">
            <h2>Склад готовой продукции</h2>
            {!!goods.length && (
              <button className="link" onClick={() => report(data)}>
                Скачать CSV
              </button>
            )}
          </div>
          {!goods.length && (
            <Empty>Пока нет партий. Оформите приход муки.</Empty>
          )}
          <p>Пшеничная мука · мешок 50 кг</p>
          {goods.map((g, i) => {
            const s = stock(data, i);
            return (
              <Line
                key={i}
                onClick={() => open("Партия", i)}
                title={
                  <>
                    <b>
                      {g} · {lots[i]}
                    </b>
                    <small>
                      {s.physical} меш. на складе · {s.reserved} в резерве
                    </small>
                  </>
                }
              >
                {data.held[i] ? "Карантин" : ton(s.free) + " свободно"}
              </Line>
            );
          })}
        </section>
        <section className="card pad">
          <h2>Действующие резервы</h2>
          {data.orders
            .filter((o) => o.reserved)
            .map((o) => (
              <Line
                key={o.id}
                title={"SO-" + o.id + " · " + lots[o.sku]}
                onClick={() => go("Заказы", o.id)}
              >
                {o.reserved} меш.
              </Line>
            ))}
          {!data.orders.some((o) => o.reserved) && <Empty>Резервов нет</Empty>}
        </section>
      </>
    );
  const search = (
    <label className="find">
      <Search size={17} />
      <input
        value={q}
        onChange={(e) => query(e.target.value)}
        aria-label="Поиск по списку"
        type="search"
        placeholder="Поиск по списку"
      />
    </label>
  );
  if (name === "Клиенты") {
    const clients = customers
      .map((c, i) => ({ ...c, i }))
      .filter((c) =>
        (c.name + c.city).toLowerCase().includes(q.toLowerCase().trim()),
      );
    return (
      <section className="card pad">
        {search}
        {clients.map((c) => (
          <Line
            key={c.i}
            title={<Client id={c.i} />}
            onClick={() => open("Клиент", c.i)}
          >
            {c.city}
          </Line>
        ))}
        {!clients.length && <Empty />}
      </section>
    );
  }
  if (name === "Рейсы") {
    const trips = data.orders
      .filter((o) => matches(data, o, q))
      .flatMap((o) => o.trips.map((t, i) => ({ t, o, i })))
      .sort(
        (a, b) =>
          Number(a.t.delivered !== undefined) -
            Number(b.t.delivered !== undefined) || b.t.day - a.t.day,
      );
    return (
      <section className="card pad">
        {search}
        {trips.map(({ t, o, i }) => (
          <Line
            key={o.id + "-" + i}
            title={
              <>
                SO-{o.id} · Рейс № {i + 1}
                <small>
                  {customers[o.client].name} · {ton(t.qty)} · {longDate(t.day)}
                </small>
              </>
            }
            onClick={() => go("Заказы", o.id)}
          >
            {t.delivered !== undefined ? "Передано" : "В пути"}
          </Line>
        ))}
        {!trips.length && <Empty />}
      </section>
    );
  }
  return (
    <>
      {finance && <Tiles />}
      <section className="card">
        <div className="filters">
          {search}
          <select
            aria-label="Фильтр статуса"
            value={filter}
            onChange={(e) => select(e.target.value)}
          >
            <option value="">Все статусы</option>
            {(finance
              ? ["С долгом", "Просрочено", "Оплачено"]
              : [
                  "Отменён",
                  "Черновик",
                  "На согласовании",
                  "Подтверждён",
                  "Часть в резерве",
                  "В резерве",
                  "В пути",
                  "Частично",
                  "Исполнен",
                ]
            ).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          {!!orders.length && (
            <button className="link" onClick={() => report(data, orders)}>
              Скачать CSV
            </button>
          )}
          {(filter || q) && (
            <button
              className="link"
              onClick={() => {
                query("");
                select("");
              }}
            >
              Сбросить
            </button>
          )}
        </div>
        <OrderList items={orders} finance={finance} />
      </section>
    </>
  );
}
export function Panel({
  name,
  id = 0,
  commit,
  periodSet,
}: {
  name: Modal;
  id?: number;
  commit: Commit;
  periodSet: (n: number) => void;
}) {
  const { data, go, open, period } = useApp(),
    { goods, lots, customers } = data,
    [q, set] = useState(""),
    [pending, ask] = useState(""),
    [error, fail] = useState("");
  if (
    [
      "Справка",
      "Профиль",
      "Новый клиент",
      "Изменить клиента",
      "Приход муки",
      "Журнал",
      "Пароль",
      "Сотрудники",
      "Новый сотрудник",
    ].includes(name)
  )
    return <Admin name={name} id={id} commit={commit} />;
  if (name === "Новый заказ") return <Create client={id} commit={commit} />;
  if (name === "Уведомления") return <Tasks />;
  if (name === "Период")
    return (
      <>
        <p>
          Продажи, поступления и отгрузки по {longDate(data.day)} включительно.
          Долг и запасы показаны на конец дня. Изменения в процентах рассчитаны
          к предыдущему периоду.
        </p>
        {[7, 14].map((n) => (
          <button key={n} className="line" onClick={() => periodSet(n)}>
            Последние {n} дней{period === n && <Check size={18} />}
          </button>
        ))}
      </>
    );
  if (name === "Клиент") {
    const c = customers[id],
      orders = data.orders.filter((o) => o.client === id);
    return (
      <>
        <h3>
          <Client id={id} />
        </h3>
        <Line title="Карточка" onClick={() => open("Изменить клиента", id)}>
          Изменить
        </Line>
        {c.phone && <Line title="Телефон">{c.phone}</Line>}
        <Line title="Город">{c.city}</Line>
        <Line title="Цена за мешок">{money(c.price)}</Line>
        <Line title="Лимит">{money(c.limit)}</Line>
        <Line title="Долг">{money(sum(orders, debt))}</Line>
        <Line title="Авансы">{money(sum(orders, advance))}</Line>
        <button
          className="primary wide"
          onClick={() => open("Новый заказ", id)}
        >
          <Plus size={17} /> Новый заказ
        </button>
        <h3>Заказы</h3>
        {orders.map((o) => (
          <Line
            key={o.id}
            title={"SO-" + o.id}
            onClick={() => go("Заказы", o.id)}
          >
            {money(total(o))}
          </Line>
        ))}
        {!orders.length && <Empty>Первый заказ ещё не создан</Empty>}
      </>
    );
  }
  if (name === "Партия") {
    const s = stock(data, id),
      held = data.held[id],
      action: Action = held ? "release" : "hold";
    return (
      <>
        <h3>
          {goods[id]} · {lots[id]}
        </h3>
        <Line title="На складе">{s.physical} меш.</Line>
        <Line title="Резерв">{s.reserved} меш.</Line>
        <Line title="Доступно">
          {s.free} меш. · {ton(s.free)}
        </Line>
        <p>
          {held
            ? "Расход закрыт до решения лаборатории. После допуска резервы восстанавливаются вручную."
            : "Карантин отменит активные резервы этой партии. Ответственные увидят задачи."}
        </p>
        {pending && (
          <label>
            Основание решения
            <input
              value={q}
              onChange={(e) => set(e.target.value)}
              maxLength={150}
            />
          </label>
        )}
        {error && (
          <p role="alert" className="warning">
            {error}
          </p>
        )}
        <button
          className="secondary wide"
          onClick={async () =>
            pending
              ? fail((await commit({ action, sku: id, note: q })) || "")
              : ask("yes")
          }
        >
          {held ? <PackageOpen size={17} /> : <TriangleAlert size={17} />}
          {pending
            ? "Подтвердить решение"
            : held
              ? "Разрешить расход"
              : "Поместить в карантин"}
        </button>
      </>
    );
  }
  if (name === "Поиск") {
    const clients = customers
      .map((c, i) => ({ ...c, i }))
      .filter(
        (c) => q && c.name.toLowerCase().includes(q.toLowerCase().trim()),
      );
    const orders = data.orders.filter((o) => matches(data, o, q)).slice(0, 8);
    const skus = goods
      .map((g, i) => ({ g, i }))
      .filter(
        (x) =>
          q && (x.g + lots[x.i]).toLowerCase().includes(q.toLowerCase().trim()),
      );
    return (
      <>
        <input
          data-focus
          type="search"
          aria-label="Поиск"
          placeholder="Клиент, заказ или партия"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
        {clients.map((c) => (
          <Line
            key={c.i}
            title={<Client id={c.i} />}
            onClick={() => open("Клиент", c.i)}
          >
            Клиент
          </Line>
        ))}
        {skus.map((x) => (
          <Line key={x.i} title={x.g} onClick={() => open("Партия", x.i)}>
            {lots[x.i]}
          </Line>
        ))}
        {orders.map((o) => (
          <Line
            key={o.id}
            title={customers[o.client].name}
            onClick={() => go("Заказы", o.id)}
          >
            SO-{o.id}
          </Line>
        ))}
        {!orders.length && !clients.length && !skus.length && <Empty />}
      </>
    );
  }
  const i = metrics.findIndex((m) => m === name);
  if (i < 0) return null;
  const rows = numbers(data, data.day - period + 1, data.day).filter(
    (x) => x.values[i],
  );
  const format = i === 2 ? ton : money;
  return (
    <>
      <p>
        {
          [
            "Начислено при передаче клиентам",
            "Платежи, включая авансы",
            "Масса переданных мешков",
            "Неоплаченные начисления на конец дня",
          ][i]
        }{" "}
        {i !== 3 ? "за " + period + " дней" : ""} · {longDate(data.day)}
      </p>
      <Line title={titles[i]}>{format(sum(rows, (r) => r.values[i]))}</Line>
      {rows.map(({ o, values }) => (
        <Line
          key={o.id}
          title={
            <>
              SO-{o.id}
              <small>{customers[o.client].name}</small>
            </>
          }
          onClick={() => go("Заказы", o.id)}
        >
          {format(values[i])}
        </Line>
      ))}
      {!rows.length && <Empty />}
    </>
  );
}
