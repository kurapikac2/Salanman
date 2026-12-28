export type Customer = {
  id: number;
  name: string;
  phone: string;
  city: string;
  price: number;
  limit: number;
};
export type Batch = {
  id: number;
  code: string;
  grade: string;
  initial: number;
  held: boolean;
};
export type Person = {
  id: number;
  name: string;
  role: Role;
  disabled: boolean;
};
export type Journal = {
  id: number;
  actor: string;
  at: string;
  description: string;
  saleId?: number;
};
export const roles = [
  "Менеджер",
  "Кладовщик",
  "Логист",
  "Бухгалтер",
  "Директор",
  "Лаборант",
] as const;
export type Role = (typeof roles)[number];
export type Trip = {
  id: number;
  vehicle: string;
  recipient: string;
  qty: number;
  day: number;
  delivered?: number;
};
export type Pay = {
  id: number;
  reference: string;
  reverses?: number;
  amount: number;
  day: number;
};
export type Order = {
  id: number;
  client: number;
  sku: number;
  price: number;
  qty: number;
  day: number;
  interrupted: boolean;
  stage: "cancelled" | "draft" | "review" | "active";
  reserved: number;
  trips: Trip[];
  payments: Pay[];
  approved?: boolean;
};
export type Data = {
  day: number;
  orders: Order[];
  held: boolean[];
  initial: number[];
  alerts: number[];
  revision: number;
  customers: Customer[];
  batches: Batch[];
  goods: string[];
  lots: string[];
  me: Person;
  team: Person[];
  journal: Journal[];
};
export const sum = <T>(rows: T[], f: (v: T) => number) =>
  rows.reduce((a, b) => a + f(b), 0);
export const num = (v: number) =>
  v.toLocaleString("ru-RU", { maximumFractionDigits: 3 });
export const money = (v: number) => num(v) + " UZS";
export const ton = (q: number) => num(q / 20) + " т";
export const dayDate = (n: number) => new Date(n * 86400000);
export const date = (n: number) =>
  dayDate(n).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
export const longDate = (n: number) =>
  dayDate(n).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
export const shipped = (o: Order) => sum(o.trips, (t) => t.qty);
export const delivered = (o: Order) =>
  sum(o.trips, (t) => (t.delivered !== undefined ? t.qty : 0));
export const paid = (o: Order) => sum(o.payments, (p) => p.amount);
export const total = (o: Order) => o.qty * o.price;
export function bills(o: Order) {
  let left = paid(o);
  return o.trips
    .map((t, i) => ({ ...t, index: i }))
    .filter((t) => t.delivered !== undefined)
    .sort((a, b) => a.delivered! - b.delivered!)
    .map((t) => {
      const amount = t.qty * o.price,
        used = Math.min(left, amount);
      left -= used;
      return {
        ...t,
        due: t.delivered! + 14,
        amount,
        used,
        open: amount - used,
      };
    });
}
export const debt = (o: Order) => Math.max(0, delivered(o) * o.price - paid(o));
export const advance = (o: Order) =>
  Math.max(0, paid(o) - delivered(o) * o.price);
export const late = (o: Order, day: number) =>
  sum(bills(o), (b) => (b.due < day ? b.open : 0));
export function stock(d: Data, sku: number) {
  const orders = d.orders.filter((o) => o.sku === sku);
  const physical = d.initial[sku] - sum(orders, shipped),
    reserved = sum(orders, (o) => o.reserved);
  return { physical, reserved, free: d.held[sku] ? 0 : physical - reserved };
}
export function load(d: Data, o: Order) {
  return (
    sum(
      d.orders.filter(
        (x) => x.id !== o.id && x.client === o.client && x.stage === "active",
      ),
      (x) => debt(x) + (x.qty - delivered(x)) * x.price,
    ) + total(o)
  );
}
export const allowed = (role: Role, action: Action) =>
  role === "Директор" || role === responsible[action];
export const responsible = {
  unreserve: "Менеджер",
  cancel: "Менеджер",
  reverse: "Бухгалтер",
  client: "Менеджер",
  edit: "Менеджер",
  user: "Директор",
  password: "Директор",
  disable: "Директор",
  lot: "Кладовщик",
  create: "Менеджер",
  confirm: "Менеджер",
  reserve: "Менеджер",
  approve: "Директор",
  release: "Лаборант",
  hold: "Лаборант",
  ship: "Кладовщик",
  deliver: "Логист",
  pay: "Бухгалтер",
} as const;
export type Action = keyof typeof responsible;
export type Command = {
  action: Action;
  note?: string;
  name?: string;
  city?: string;
  phone?: string;
  price?: number;
  limit?: number;
  password?: string;
  currentPassword?: string;
  login?: string;
  role?: string;
  id?: number;
  amount?: number;
  sku?: number;
  client?: number;
  index?: number;
  day?: number;
};
