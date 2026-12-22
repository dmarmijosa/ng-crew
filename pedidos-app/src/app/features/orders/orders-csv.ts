import { formatDate } from '@angular/common';
import { Order, ORDER_STATUS_LABELS } from './order';

const BOM = '\uFEFF';
const HEADER = ['Pedido', 'Cliente', 'Fecha', 'Estado', 'Total (EUR)'];

/** CSV para Excel en español: BOM, separador `;` y coma decimal. El idioma debe estar registrado. */
export function ordersToCsv(orders: readonly Order[], locale: string): string {
  const rows = orders.map((order) => [
    escapeFormula(order.id),
    escapeFormula(order.customerName),
    formatDate(order.createdAt, 'dd/MM/yyyy', locale),
    ORDER_STATUS_LABELS[order.status],
    order.total.toFixed(2).replace('.', ','),
  ]);
  return BOM + [HEADER, ...rows].map((row) => row.map(quote).join(';')).join('\r\n');
}

/**
 * Evita que la hoja de cálculo ejecute como fórmula un texto ajeno. Entrecomillar no basta, y mirar
 * solo el inicio tampoco: otro programa puede partir el campo por comas, tabuladores o saltos.
 */
function escapeFormula(text: string): string {
  return text.replace(/(^|[,;|\t\r\n])([\s"]*[=+\-@])/g, "$1'$2");
}

function quote(field: string): string {
  return `"${field.replaceAll('"', '""')}"`;
}
