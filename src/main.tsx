import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  ClipboardList,
  UsersRound,
  Warehouse,
  Truck,
  Wallet,
  CheckSquare,
  Search,
  Bell,
  Plus,
  ChevronDown,
  CalendarDays,
  CircleHelp,
  PanelLeft,
  SlidersHorizontal,
  Menu,
  RefreshCw,
  Check,
} from "lucide-react";
import { Logo } from "./Art";
import { type Data, dayDate } from "./model";
import { Access } from "./Access";
import { read, api, toWire } from "./api";
import {
  Workspace,
  Sheet,
  type Page,
  pages,
  type Modal,
  notices,
} from "./shared";
import { Sections, Panel } from "./Sections";
import { Detail, type Commit } from "./Orders";
import Overview from "./Overview";
import "./style.css";

const icons = [
  LayoutDashboard,
  ClipboardList,
  UsersRound,
  Warehouse,
  Truck,
  Wallet,
  CheckSquare,
];
function App({ initial }: { initial: Data }) {
  const [data, update] = useState(initial);
  const role = data.me.role;
  const [period, range] = useState(7);
  const [hash, route] = useState(location.hash);
  const [p, id] = hash.slice(1).split("/").map(Number),
    page = pages[p] || pages[0];
  const order = data.orders.find((o) => o.id === id);
  const [modal, set] = useState<{ name: Modal; id?: number }>(),
    [mini, collapse] = useState(false);
  const [toast, message] = useState(""),
    [busy, working] = useState(false);
  const writing = useRef(false);
  const [q, query] = useState(""),
    [filter, select] = useState("");
  const lastList = useRef(page);
  const tasks = notices(data),
    main = useRef<HTMLElement>(null);
  const open = (name: Modal, id?: number) => set({ name, id });
  const close = () => set(undefined);
  function go(target: Page, id?: number) {
    close();
    if (!id && page !== target) {
      select("");
      query("");
    }
    const next = "#" + pages.indexOf(target) + (id ? "/" + id : "");
    if (location.hash !== next)
      history.pushState({ from: location.hash }, "", next);
    route(next);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    const keydown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!document.querySelector("dialog")) open("Поиск");
      }
    };
    const change = () => {
      close();
      route(location.hash);
    };
    window.addEventListener("keydown", keydown);
    window.addEventListener("hashchange", change);
    return () => {
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("hashchange", change);
    };
  }, []);
  useEffect(() => {
    if (!id) {
      if (lastList.current !== page) {
        query("");
        select("");
      }
      lastList.current = page;
    }
  }, [page, id]);
  useEffect(() => {
    main.current?.focus({ preventScroll: true });
    document.title = (order ? "SO-" + id : page) + " · Salanman";
  }, [hash]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => message(""), 3000);
      return () => clearTimeout(t);
    }
  }, [toast]);
  async function refresh() {
    try {
      update(await read());
      message("Данные обновлены");
    } catch (e) {
      message((e as Error).message);
    }
  }
  const commit: Commit = async (c) => {
    if (writing.current) return "Дождитесь сохранения.";
    writing.current = true;
    working(true);
    try {
      await api("commands", toWire(data, c));
      if (c.action === "password") {
        location.reload();
        return;
      }
      let next: Data;
      try {
        next = await read();
      } catch {
        return "Операция записана. Обновите страницу перед продолжением.";
      }
      update(next);
      close();
      if (c.action === "create") go("Заказы", next.orders[0].id);
      message("Изменения сохранены");
    } catch (e) {
      return (e as Error).message;
    } finally {
      writing.current = false;
      working(false);
    }
  };
  const nav = (
    <nav aria-label="Основные разделы">
      {pages.map((name, i) => {
        const Icon = icons[i];
        return (
          <div key={name}>
            {[0, 3].includes(i) && (
              <div className="navLabel">
                {i === 0 ? "Рабочее место" : "Операции"}
              </div>
            )}
            <button
              title={name}
              aria-current={page === name ? "page" : undefined}
              onClick={() => go(name)}
            >
              <Icon />
              <span>{name}</span>
              {i === 6 && tasks.length > 0 && <b>{tasks.length}</b>}
            </button>
          </div>
        );
      })}
    </nav>
  );
  const tools = (
    <div className="sideTools">
      <button onClick={() => open("Справка")} title="Справка">
        <CircleHelp />
        <span>Справка</span>
      </button>
      <button className="demo" onClick={() => open("Журнал")} title="Журнал">
        <SlidersHorizontal />
        <span>Журнал</span>
      </button>
    </div>
  );
  return (
    <Workspace.Provider value={{ data, role, go, open, period }}>
      <div aria-busy={busy} className={"layout" + (mini ? " mini" : "")}>
        <aside>
          <button
            className="brand"
            onClick={() => go("Обзор")}
            aria-label="Salanman"
          >
            <Logo />
            <span>Salanman</span>
          </button>
          {nav}
          {tools}
        </aside>
        <div className="content">
          <header>
            <button
              className="icon desk"
              aria-label="Свернуть или развернуть меню"
              onClick={() => collapse(!mini)}
            >
              <PanelLeft />
            </button>
            <button
              className="icon mobile"
              aria-label="Меню"
              onClick={() => open("Меню")}
            >
              <Menu />
            </button>
            <button className="brand mobile" onClick={() => go("Обзор")}>
              <Logo />
              Salanman
            </button>
            <button
              className="search"
              onClick={() => open("Поиск")}
              title="Поиск по системе"
            >
              <Search />
              <span>Поиск по системе</span>
              <kbd>Ctrl K</kbd>
            </button>
            <button
              className="icon refresh"
              onClick={refresh}
              aria-label="Обновить данные"
              title="Обновить данные"
            >
              <RefreshCw size={17} />
            </button>
            <button
              className="icon bell"
              aria-label="Уведомления"
              onClick={() => open("Уведомления")}
            >
              <Bell />
              {tasks.length > 0 && <i />}
            </button>
            <button
              className="profile"
              title="Профиль"
              onClick={() => open("Профиль")}
            >
              <em className="sr">Профиль </em>
              <i>
                {data.me.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((v) => v[0])
                  .join("")
                  .toUpperCase()}
              </i>
              <span>
                {data.me.name}
                <small>{role}</small>
              </span>
              <ChevronDown size={16} />
            </button>
          </header>
          <main ref={main} tabIndex={-1}>
            {order ? (
              <Detail
                key={order.id}
                o={order}
                commit={commit}
                back={() =>
                  history.state?.from !== undefined
                    ? history.back()
                    : go("Заказы")
                }
              />
            ) : (
              <>
                <div className="heading">
                  <div>
                    <h1>{page}</h1>
                    {page === "Обзор" && (
                      <p>
                        {dayDate(data.day).toLocaleDateString("ru-RU", {
                          weekday: "long",
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                          timeZone: "UTC",
                        })}
                      </p>
                    )}
                  </div>
                  <div className="actions">
                    {["Обзор", "Финансы"].includes(page) && (
                      <button
                        className="secondary"
                        onClick={() => open("Период")}
                      >
                        <CalendarDays size={17} />
                        <span>Последние </span>
                        {period} дней
                        <ChevronDown size={15} />
                      </button>
                    )}
                    {page === "Клиенты" && (
                      <button
                        className="primary"
                        onClick={() => open("Новый клиент")}
                      >
                        <Plus size={19} />
                        Новый клиент
                      </button>
                    )}
                    {page === "Склад" && (
                      <button
                        className="primary"
                        onClick={() => open("Приход муки")}
                      >
                        <Plus size={19} />
                        Приход муки
                      </button>
                    )}
                    {["Обзор", "Заказы"].includes(page) && (
                      <button
                        className="primary"
                        onClick={() => open("Новый заказ")}
                      >
                        <Plus size={19} />
                        Новый заказ
                      </button>
                    )}
                  </div>
                </div>
                {page === "Обзор" ? (
                  <Overview />
                ) : (
                  <Sections {...{ q, query, filter, select }} page={page} />
                )}
              </>
            )}
          </main>
        </div>
        {modal && (
          <Sheet
            key={modal.name}
            title={modal.name === "Доход" ? "Продажи" : modal.name}
            close={close}
          >
            {modal.name === "Меню" ? (
              <>
                {nav}
                {tools}
              </>
            ) : (
              <Panel
                {...modal}
                commit={commit}
                periodSet={(n) => {
                  range(n);
                  close();
                }}
              />
            )}
          </Sheet>
        )}
        <div className={"toast" + (toast ? " show" : "")} role="status">
          {toast && (
            <>
              <Check size={17} />
              {toast}
            </>
          )}
        </div>
      </div>
    </Workspace.Provider>
  );
}
createRoot(document.getElementById("root")!).render(
  <Access>{(initial) => <App initial={initial} />}</Access>,
);
