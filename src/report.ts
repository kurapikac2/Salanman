import {
  type Data,
  type Order,
  paid,
  debt,
  advance,
  delivered,
  late,
  stock,
  dayDate,
} from "./model";

function csv(value: string | number) {
  if (typeof value === "number") return String(value);
  const safe = /^[\s]*[=+@-]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function report(d: Data, orders?: Order[]) {
  const rows = orders
    ? [
        [
          "Заказ",
          "Дата",
          "Клиент",
          "Партия",
          "Заказано, кг",
          "Передано, кг",
          "Начислено, UZS",
          "Получено, UZS",
          "Долг, UZS",
          "Просрочено, UZS",
          "Аванс, UZS",
          "Статус",
        ],
        ...orders.map((o) => [
          "SO-" + o.id,
          dayDate(o.day).toISOString().slice(0, 10),
          d.customers[o.client].name,
          d.lots[o.sku],
          o.qty * 50,
          delivered(o) * 50,
          delivered(o) * o.price,
          paid(o),
          debt(o),
          late(o, d.day),
          advance(o),
          o.stage,
        ]),
      ]
    : [
        [
          "Партия",
          "Сорт",
          "Принято, меш.",
          "На складе, меш.",
          "В резерве, меш.",
          "Доступно, меш.",
          "Доступно, кг",
          "Карантин",
        ],
        ...d.batches.map((b, i) => {
          const s = stock(d, i);
          return [
            b.code,
            b.grade,
            b.initial,
            s.physical,
            s.reserved,
            s.free,
            s.free * 50,
            b.held ? "Да" : "Нет",
          ];
        }),
      ];
  const content = rows.map((row) => row.map(csv).join(";")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff", content], { type: "text/csv;charset=utf-8" }),
  );
  a.download =
    "Salanman-" +
    (orders ? "orders" : "stock") +
    "-" +
    dayDate(d.day).toISOString().slice(0, 10) +
    ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
