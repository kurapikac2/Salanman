import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import {
  ArrowUpRight,
  ChevronRight,
  X,
  Croissant,
  Wheat,
  Flower,
  Layers,
  House,
  Store,
  Leaf,
  Hexagon,
} from "lucide-react";
import {
  type Data,
  type Order,
  type Role,
  delivered,
  shipped,
  date,
  num,
  ton,
  total,
  debt,
  late,
  paid,
} from "./model";
export const pages = [
  "Обзор",
  "Заказы",
  "Клиенты",
  "Склад",
  "Рейсы",
  "Финансы",
  "Задачи",
] as const;
export type Page = (typeof pages)[number];
export type Modal =
  | "Доход"
  | "Получено"
  | "Отгружено"
  | "Долг"
  | "Клиент"
  | "Партия"
  | "Новый заказ"
  | "Профиль"
  | "Поиск"
  | "Журнал"
  | "Новый клиент"
  | "Изменить клиента"
  | "Приход муки"
  | "Сотрудники"
  | "Новый сотрудник"
  | "Пароль"
  | "Период"
  | "Справка"
  | "Меню"
  | "Уведомления";
export type View = { page: Page; id?: number };
type Context = {
  data: Data;
  role: Role;
  go: (page: Page, id?: number) => void;
  open: (name: Modal, key?: number) => void;
  period: number;
};
export const Workspace = createContext<Context>(null!);
export const useApp = () => useContext(Workspace);
export function Client({ id }: { id: number }) {
  const {
    data: { customers },
  } = useApp();
  const Icon = [Croissant, Wheat, Flower, Layers, House, Store, Leaf, Hexagon][
    id % 8
  ];
  return (
    <span className="customer">
      <i className={"brand" + (id % 8)}>
        <Icon size={18} />
      </i>
      {customers[id].name}
    </span>
  );
}
export const status = (o: Order) => {
  if (o.stage === "cancelled") return ["Отменён", "gray"];
  if (o.stage === "draft") return ["Черновик", "gray"];
  if (o.stage === "review") return ["На согласовании", "amber"];
  if (delivered(o) === o.qty) return ["Исполнен", "green"];
  if (shipped(o) > delivered(o)) return ["В пути", "purple"];
  if (delivered(o)) return ["Частично", "blue"];
  return o.reserved
    ? [o.reserved === o.qty ? "В резерве" : "Часть в резерве", "amber"]
    : ["Подтверждён", "blue"];
};
export function Badge({ o }: { o: Order }) {
  const [s, c] = status(o);
  return <span className={"badge " + c}>{s}</span>;
}
export const payment = (o: Order, day: number) =>
  late(o, day)
    ? "Просрочено"
    : !delivered(o)
      ? "Нет начислений"
      : !debt(o)
        ? "Оплачено"
        : paid(o)
          ? "Частично"
          : "Не оплачено";
export function OrderList({
  items,
  finance = false,
}: {
  items: Order[];
  finance?: boolean;
}) {
  const { data, go } = useApp();
  if (!items.length) return <Empty />;
  return (
    <div className="orders">
      <div className="record labels" aria-hidden="true">
        {[
          "Заказ",
          "Клиент",
          "Дата",
          "Объём",
          finance ? "Долг, UZS" : "Сумма, UZS",
          finance ? "Оплата" : "Статус",
          "",
        ].map((h) => (
          <span key={h}>{h}</span>
        ))}
      </div>
      {items.map((o) => (
        <button
          key={o.id}
          className="record"
          onClick={() => go("Заказы", o.id)}
        >
          <b>SO-{o.id}</b>
          <Client id={o.client} />
          <span>{date(o.day)}</span>
          <span>{ton(o.qty)}</span>
          <strong>{num(finance ? debt(o) : total(o))}</strong>
          {finance ? (
            <span
              className={
                "badge " +
                (late(o, data.day) ? "red" : debt(o) ? "amber" : "green")
              }
            >
              {payment(o, data.day)}
            </span>
          ) : (
            <Badge o={o} />
          )}
          <ChevronRight size={16} />
        </button>
      ))}
    </div>
  );
}
export function Empty({
  children = "По выбранным условиям ничего не найдено.",
}: {
  children?: ReactNode;
}) {
  return (
    <p className="empty" role="status">
      {children}
    </p>
  );
}
export function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const before = document.activeElement as HTMLElement;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-focus]")?.focus();
    return () => {
      dialog.close();
      before?.focus();
    };
  }, []);
  return (
    <dialog
      aria-labelledby="sheet-title"
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="sheet">
        <div className="between">
          <h2 id="sheet-title">{title}</h2>
          <button className="icon" aria-label="Закрыть" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Line({
  title,
  children,
  onClick,
}: {
  title: ReactNode;
  children?: ReactNode;
  onClick?: () => void;
}) {
  const c = (
    <>
      <span>{title}</span>
      <strong>
        {children}
        {onClick && <ArrowUpRight size={15} />}
      </strong>
    </>
  );
  return onClick ? (
    <button className="line" onClick={onClick}>
      {c}
    </button>
  ) : (
    <div className="line">{c}</div>
  );
}
export function notices(d: Data) {
  const result: { id: number; title: string; desc: string }[] = [];
  for (const o of d.orders) {
    const add = (title: string, desc: string) =>
      result.push({ title, id: o.id, desc });
    if (d.alerts.includes(o.id))
      add("Восстановите резерв", "Партия была заблокирована");
    if (o.stage === "review")
      add("Согласуйте лимит", d.customers[o.client].name);
    if (late(o, d.day)) add("Просрочена оплата", num(late(o, d.day)) + " UZS");
    if (shipped(o) > delivered(o))
      add("Подтвердите передачу", ton(shipped(o) - delivered(o)) + " в пути");
    if (o.reserved) add("Подготовьте рейс", ton(o.reserved) + " в резерве");
  }
  return result;
}
