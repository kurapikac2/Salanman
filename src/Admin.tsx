import { useState, type FormEvent } from "react";
import type { Commit } from "./Orders";
import { type Modal, Line, Empty, useApp } from "./shared";
import { roles, type Command } from "./model";
import { logout } from "./api";
export function Admin({
  name,
  id,
  commit,
}: {
  name: Modal;
  id: number;
  commit: Commit;
}) {
  const { data, open, go } = useApp(),
    [error, fail] = useState(""),
    [target, choose] = useState(0);
  const current = name === "Изменить клиента" ? data.customers[id] : undefined;
  const alert = error && (
    <p role="alert" className="warning">
      {error}
    </p>
  );
  if (name === "Профиль")
    return (
      <>
        <Line title={data.me.name}>{data.me.role}</Line>
        {data.me.role === "Директор" && (
          <Line onClick={() => open("Сотрудники")} title="Сотрудники">
            {data.team.length}
          </Line>
        )}
        <Line onClick={() => open("Пароль")} title="Сменить пароль" />
        <button className="secondary wide" onClick={logout}>
          Выйти из системы
        </button>
      </>
    );
  if (name === "Журнал")
    return (
      <>
        {!data.journal.length && <Empty>Операций пока нет</Empty>}
        {data.journal.map((j) => (
          <Line
            key={j.id}
            title={
              <>
                {j.description}
                <small>
                  {j.actor} ·{" "}
                  {new Date(j.at).toLocaleString("ru-RU", {
                    timeZone: "Asia/Tashkent",
                  })}
                </small>
              </>
            }
            onClick={j.saleId ? () => go("Заказы", j.saleId) : undefined}
          >
            {j.saleId ? "SO-" + j.saleId : ""}
          </Line>
        ))}
      </>
    );
  if (name === "Сотрудники")
    return (
      <>
        <button
          className="primary wide"
          onClick={() => open("Новый сотрудник")}
        >
          Добавить сотрудника
        </button>
        {data.team.map((m) => (
          <div className="line" key={m.id}>
            <span>
              {m.name}
              <small>
                {m.role} {m.disabled && " · Доступ закрыт"}
              </small>
            </span>
            {m.id !== data.me.id && (
              <button
                className="secondary"
                onClick={async () =>
                  target !== m.id
                    ? choose(m.id)
                    : fail(
                        (await commit({ action: "disable", id: m.id })) || "",
                      )
                }
              >
                {target === m.id
                  ? "Подтвердить"
                  : m.disabled
                    ? "Включить"
                    : "Отключить"}
              </button>
            )}
          </div>
        ))}
        {alert}
      </>
    );
  if (name === "Справка")
    return (
      <>
        <h3>Первые шаги</h3>
        <p>
          Добавьте клиента с ценой за мешок и кредитным лимитом. В разделе
          «Склад» примите партию. После проверки укажите основание допуска в
          карточке партии.
        </p>
        <p>
          Создайте и подтвердите заказ, зарезервируйте мешки. При выезде укажите
          номер машины, а при передаче — получателя. Начисление возникнет после
          передачи.
        </p>
        <p>
          Платежи распределяются внутри заказа по очереди передач. Излишек
          учитывается авансом. Срок оплаты — 14 дней. Время операций — Ташкент.
        </p>
        <p>
          Ctrl K открывает поиск. Последние 200 изменений доступны в журнале.
        </p>
      </>
    );
  const lot = name === "Приход муки",
    account = name === "Новый сотрудник",
    password = name === "Пароль";
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const val = (k: string) => fields.get(k)?.toString();
    let c: Command;
    if (lot)
      c = {
        action: "lot",
        name: val("name"),
        note: val("note"),
        amount: Number(val("amount")),
      };
    else if (password)
      c = {
        action: "password",
        password: val("password"),
        currentPassword: val("currentPassword"),
      };
    else if (account)
      c = {
        action: "user",
        login: val("login"),
        role: val("role"),
        name: val("name"),
        password: val("password"),
      };
    else
      c = {
        action: current ? "edit" : "client",
        id: current?.id,
        name: val("name"),
        city: val("city"),
        phone: val("phone"),
        price: Number(val("price")),
        limit: Number(val("limit")),
      };
    if ((account || password) && val("repeat") !== c.password)
      return fail("Пароли не совпадают.");
    fail((await commit(c)) || "");
  }
  return (
    <form onSubmit={save}>
      {!password && (
        <label>
          {lot ? "Сорт муки" : account ? "Имя сотрудника" : "Название клиента"}
          <input
            data-focus
            name="name"
            required
            maxLength={lot ? 64 : 100}
            defaultValue={current?.name}
          />
        </label>
      )}
      {lot ? (
        <>
          <label>
            Код партии
            <input name="note" required maxLength={48} />
          </label>
          <label>
            Мешков по 50 кг
            <input type="number" name="amount" min="1" max="1000000" required />
          </label>
          <p>Партия поступит на карантин до допуска лаборатории.</p>
        </>
      ) : account || password ? (
        <>
          {password ? (
            <label>
              Текущий пароль
              <input
                name="currentPassword"
                type="password"
                required
                autoComplete="current-password"
              />
            </label>
          ) : (
            <>
              <label>
                Логин
                <input name="login" required maxLength={80} />
              </label>
              <label>
                Роль
                <select name="role">
                  {roles.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </label>
              <p>
                Все сотрудники видят общие данные предприятия. Роль ограничивает
                операции записи.
              </p>
            </>
          )}
          <label>
            Новый пароль
            <input
              name="password"
              minLength={12}
              maxLength={128}
              required
              type="password"
              autoComplete="new-password"
            />
          </label>
          <label>
            Повторите пароль
            <input
              name="repeat"
              required
              type="password"
              autoComplete="new-password"
            />
          </label>
        </>
      ) : (
        <>
          <label>
            Город
            <input
              name="city"
              required
              maxLength={80}
              defaultValue={current?.city}
            />
          </label>
          <label>
            Телефон
            <input
              type="tel"
              name="phone"
              maxLength={40}
              defaultValue={current?.phone}
            />
          </label>
          <label>
            Цена за мешок, UZS
            <input
              type="number"
              name="price"
              min="1"
              max="100000000"
              required
              defaultValue={current?.price}
            />
          </label>
          <label>
            Кредитный лимит, UZS
            <input
              type="number"
              name="limit"
              min="0"
              max="100000000000"
              required
              defaultValue={current?.limit}
            />
          </label>
          <p>
            Превышение лимита согласует другой директор. Цена уже созданных
            заказов сохранится.
          </p>
        </>
      )}
      {alert}
      <button className="primary wide">
        {lot ? "Принять на склад" : "Сохранить"}
      </button>
    </form>
  );
}
