import type { Data, Batch, Order, Command } from "./model";
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export async function api<T>(route: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch("/api/" + route, {
      headers: { "Content-Type": "application/json", "X-Salanman": "1" },
      method: body ? "POST" : "GET",
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ApiError(
      0,
      "Нет связи с сервером. Проверьте соединение перед повтором.",
    );
  }
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    if (res.status === 401 && route !== "session") location.reload();
    throw new ApiError(
      res.status,
      detail.detail ||
        (res.status === 429
          ? "Слишком много попыток. Повторите через минуту."
          : "Операция не завершена. Проверьте введённые данные и подключение."),
    );
  }
  return res.status === 204 ? (undefined as T) : res.json();
}
type Snapshot = Omit<
  Data,
  "goods" | "lots" | "initial" | "held" | "alerts" | "batches"
> & { lots: Batch[] };
export async function read(): Promise<Data> {
  const raw = await api<Snapshot>("workspace");
  const batches = raw.lots;
  const customerIds = new Map(raw.customers.map((c, i) => [c.id, i]));
  const lotIds = new Map(batches.map((b, i) => [b.id, i]));
  const orders: Order[] = raw.orders.map((o) => ({
    ...o,
    client: customerIds.get(o.client)!,
    sku: lotIds.get(o.sku)!,
    trips: o.trips.map((t) => ({ ...t, delivered: t.delivered ?? undefined })),
  }));
  return {
    ...raw,
    batches,
    orders,
    goods: batches.map((b) => b.grade),
    lots: batches.map((b) => b.code),
    initial: batches.map((b) => b.initial),
    held: batches.map((b) => b.held),
    alerts: orders.filter((o) => o.interrupted).map((o) => o.id),
  };
}
export function toWire(d: Data, c: Command) {
  return {
    ...c,
    day: undefined,
    client: c.client === undefined ? undefined : d.customers[c.client].id,
    sku: c.sku === undefined ? undefined : d.batches[c.sku].id,
    revision: d.revision,
    requestId: crypto.randomUUID(),
  };
}
export async function logout() {
  try {
    await api("logout", {});
    location.replace(location.pathname);
  } catch (e) {
    alert((e as Error).message);
  }
}
