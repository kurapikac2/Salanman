import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { api, read } from "./api";
import { Logo, Mill } from "./Art";
import type { Data } from "./model";
export function Access({ children }: { children: (d: Data) => ReactNode }) {
  const [data, set] = useState<Data>(),
    [setup, provision] = useState(false),
    [error, fail] = useState(""),
    [loading, busy] = useState(true);
  async function load() {
    try {
      const session = await api<{ signedIn: boolean; setup: boolean }>(
        "session",
      );
      provision(session.setup);
      if (session.signedIn) set(await read());
    } catch (e) {
      fail((e as Error).message);
    } finally {
      busy(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (setup && form.get("password") !== form.get("repeat")) {
      fail("Пароли не совпадают.");
      return;
    }
    busy(true);
    fail("");
    try {
      await api("session", {
        login: form.get("login"),
        password: form.get("password"),
        name: form.get("name"),
        setup,
      });
      history.replaceState(null, "", location.pathname);
      await load();
    } catch (e) {
      fail((e as Error).message);
      busy(false);
    }
  }
  if (data) return children(data);
  return (
    <main className="access">
      <section className="entry">
        <div className="intro">
          <div className="brand">
            <Logo />
            Salanman
          </div>
          <div>
            <h1>
              Управление
              <br />
              мельницей
            </h1>
            <p>
              Клиенты, запасы, отгрузки и расчёты
              <br />в одном рабочем пространстве.
            </p>
          </div>
          <Mill />
        </div>
        <form onSubmit={login}>
          <LockKeyhole className="lock" size={23} />
          <h2>{setup ? "Настройка Salanman" : "Вход в Salanman"}</h2>
          <p>
            {setup
              ? "Создайте первую учётную запись директора."
              : "Введите данные своей учётной записи."}
          </p>
          {setup && (
            <label>
              Имя и фамилия
              <input name="name" autoComplete="name" required maxLength={100} />
            </label>
          )}
          <label>
            Логин
            <input
              name="login"
              required
              autoComplete="username"
              maxLength={80}
            />
          </label>
          <label>
            Пароль
            <input
              name="password"
              required
              type="password"
              minLength={12}
              maxLength={128}
              placeholder="Не менее 12 символов"
              autoComplete={setup ? "new-password" : "current-password"}
            />
          </label>
          {setup && (
            <label>
              Повторите пароль
              <input
                name="repeat"
                required
                type="password"
                autoComplete="new-password"
              />
            </label>
          )}
          {error && (
            <p role="alert" className="warning">
              {error}
            </p>
          )}
          <button className="primary wide" disabled={loading}>
            {loading
              ? "Подключение…"
              : setup
                ? "Создать учётную запись"
                : "Войти"}
            <ArrowRight size={18} />
          </button>
        </form>
      </section>
    </main>
  );
}
