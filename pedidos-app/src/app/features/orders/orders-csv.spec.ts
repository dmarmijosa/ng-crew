import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { Order } from './order';
import { ordersToCsv } from './orders-csv';

registerLocaleData(localeEs);

const BOM = '\uFEFF';
const HEADER = '"Pedido";"Cliente";"Fecha";"Estado";"Total (EUR)"';

describe('ordersToCsv', () => {
  it('should build the whole file for Excel in Spanish, in the received order', () => {
    const csv = toCsv([
      order({ id: 'P-3', customerName: 'Berta', createdAt: '2026-03-05T12:00:00Z', total: 1234.5 }),
      order({ id: 'P-1', customerName: 'Íñigo', createdAt: '2025-12-21T12:00:00Z', total: 0 }),
    ]);

    // Sin salto de línea al final.
    expect(csv).toBe(
      `${BOM}${HEADER}\r\n` +
        '"P-3";"Berta";"05/03/2026";"Pendiente";"1234,50"\r\n' +
        '"P-1";"Íñigo";"21/12/2025";"Pendiente";"0,00"',
    );
  });

  it('should return only the header when there are no orders', () => {
    expect(toCsv([])).toBe(BOM + HEADER);
  });

  it.each([
    ['pending', 'Pendiente'],
    ['processing', 'En preparación'],
    ['shipped', 'Enviado'],
    ['delivered', 'Entregado'],
    ['cancelled', 'Cancelado'],
  ] as const)('should write the status %s as %s', (status, label) => {
    expect(rowOf({ status })).toBe(`"P-0";"Cliente";"01/01/2026";"${label}";"10,00"`);
  });

  it.each([
    ['a separator', 'Ruiz; Hijos', '"Ruiz; Hijos"'],
    ['double quotes', 'Bar "El Puerto"', '"Bar ""El Puerto"""'],
    ['a line break', 'Ruiz\r\nHijos', '"Ruiz\r\nHijos"'],
  ])('should keep a customer with %s in a single field', (_, customerName, field) => {
    expect(rowOf({ customerName })).toBe(`"P-0";${field};"01/01/2026";"Pendiente";"10,00"`);
  });

  it.each(['=1+1', '+1', '-1', '@SUM(A1)', '\t=1+1', '\r=1+1', '\n=1+1'])(
    'should neutralize the formula %j in the customer and in the id',
    (formula) => {
      expect(rowOf({ id: formula, customerName: formula })).toBe(
        `"'${formula}";"'${formula}";"01/01/2026";"Pendiente";"10,00"`,
      );
    },
  );

  // Otro programa puede partir el campo por comas o saltos y dejar la fórmula al inicio de una celda.
  it.each([
    ['Ana,=1+1', "Ana,'=1+1"],
    ['Ana;@SUM(A1)', "Ana;'@SUM(A1)"],
    ['Ana\n=1+1', "Ana\n'=1+1"],
    [' =1+1', "' =1+1"],
    ['Ana,"=1+1"', `Ana,'""=1+1""`],
  ])('should neutralize the formula inside the field %j', (customerName, field) => {
    expect(rowOf({ customerName })).toBe(`"P-0";"${field}";"01/01/2026";"Pendiente";"10,00"`);
  });

  it('should not alter ordinary names with commas, hyphens or at signs', () => {
    expect(rowOf({ customerName: 'Pérez-Gil, Ana' })).toContain('"Pérez-Gil, Ana"');
    expect(rowOf({ customerName: 'a@b.es' })).toContain('"a@b.es"');
  });

  it('should not alter a formula character that is not at the start', () => {
    expect(rowOf({ customerName: 'Ana-María + Co' })).toContain('"Ana-María + Co"');
  });

  it('should keep a negative total as a number', () => {
    expect(rowOf({ total: -1234.5 })).toBe('"P-0";"Cliente";"01/01/2026";"Pendiente";"-1234,50"');
  });
});

function toCsv(orders: Order[]): string {
  return ordersToCsv(orders, 'es');
}

/** Lo que sigue a la cabecera en el CSV de un solo pedido. */
function rowOf(overrides: Partial<Order>): string {
  return toCsv([order(overrides)]).slice(`${BOM}${HEADER}\r\n`.length);
}

function order(overrides: Partial<Order>): Order {
  return {
    id: 'P-0',
    customerName: 'Cliente',
    createdAt: '2026-01-01T12:00:00Z',
    status: 'pending',
    total: 10,
    ...overrides,
  };
}
