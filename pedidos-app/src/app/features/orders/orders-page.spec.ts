import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { appConfig } from '../../app.config';
import { Order } from './order';
import { OrdersPage } from './orders-page';

const ORDERS_URL = 'api/orders.json';

// Sin ordenar por ningún campo, para detectar que la página reordena. Fechas a mediodía UTC, para
// que el día no dependa de la zona horaria de quien ejecuta los tests.
const ORDERS: Order[] = [
  order({ id: 'P-3', customerName: 'Berta', createdAt: '2026-03-05T12:00:00Z', total: 1234.5 }),
  order({ id: 'P-1', customerName: 'Carlos', createdAt: '2026-12-21T12:00:00Z', total: 0 }),
  order({ id: 'P-2', customerName: 'Ana', createdAt: '2025-08-15T12:00:00Z', total: 48.99 }),
];

// Estados repetidos y mezclados, para comprobar que el filtro conserva el orden recibido.
const ORDERS_BY_STATUS: Order[] = [
  order({ id: 'P-5', status: 'shipped' }),
  order({ id: 'P-2', status: 'pending' }),
  order({ id: 'P-4', status: 'shipped' }),
  order({ id: 'P-1', status: 'delivered' }),
];

describe('OrdersPage', () => {
  let fixture: ComponentFixture<OrdersPage>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      // appConfig aporta el idioma y la moneda reales de la aplicación.
      providers: [...appConfig.providers, provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(OrdersPage);
    // httpResource lanza la petición en un efecto. No uses whenStable() antes de responder: espera
    // a que termine la petición.
    TestBed.tick();
  });

  // Falla si queda alguna petición sin comprobar. El finally evita que ese fallo deje el TestBed sin
  // reiniciar y haga fallar también al test siguiente.
  afterEach(() => {
    try {
      http.verify();
    } finally {
      TestBed.resetTestingModule();
    }
  });

  it('should show only the loading state until the single request responds', async () => {
    const request = http.expectOne({ method: 'GET', url: ORDERS_URL });

    expect(query('[role="status"]')?.textContent).toContain('Cargando pedidos…');
    expect(query('table')).toBeNull();
    expect(query('[role="alert"]')).toBeNull();
    expect(text()).not.toContain('No hay pedidos.');

    request.flush(ORDERS);
    await fixture.whenStable();

    expect(query('[role="status"]')).toBeNull();
  });

  it('should show one row per order, in the received order and formatted in Spanish', async () => {
    await respondWith(ORDERS);

    expect(rows()).toEqual([
      ['P-3', 'Berta', '5 mar 2026', 'Pendiente', '1.234,50 €'],
      ['P-1', 'Carlos', '21 dic 2026', 'Pendiente', '0,00 €'],
      ['P-2', 'Ana', '15 ago 2025', 'Pendiente', '48,99 €'],
    ]);
  });

  it('should link the id of each row to its detail page', async () => {
    await respondWith(ORDERS);

    const links = queryAll('tbody tr').map((row) =>
      [...row.querySelectorAll('a')].map((link) => [link.textContent, link.getAttribute('href')]),
    );
    expect(links).toEqual([
      [['P-3', '/orders/P-3']],
      [['P-1', '/orders/P-1']],
      [['P-2', '/orders/P-2']],
    ]);
  });

  it('should show every status as Spanish text', async () => {
    await respondWith([
      order({ id: '1', status: 'pending' }),
      order({ id: '2', status: 'processing' }),
      order({ id: '3', status: 'shipped' }),
      order({ id: '4', status: 'delivered' }),
      order({ id: '5', status: 'cancelled' }),
    ]);

    expect(rows().map((cells) => cells[3])).toEqual([
      'Pendiente',
      'En preparación',
      'Enviado',
      'Entregado',
      'Cancelado',
    ]);
  });

  it('should label the table and its scrollable region', async () => {
    await respondWith(ORDERS);

    expect(query('caption')?.textContent?.trim()).toBe('Listado de pedidos');
    expect(queryAll('th[scope="col"]').map((header) => header.textContent?.trim())).toEqual([
      'Pedido',
      'Cliente',
      'Fecha',
      'Estado',
      'Total',
    ]);
    const region = query('[role="region"]');
    expect(region?.getAttribute('tabindex')).toBe('0');
    expect(region?.getAttribute('aria-labelledby')).toBe(query('caption')?.id);
  });

  it('should show the empty message instead of the table when there are no orders', async () => {
    await respondWith([]);

    expect(text()).toContain('No hay pedidos.');
    expect(query('table')).toBeNull();
    expect(query('[role="alert"]')).toBeNull();
  });

  it('should show an understandable error without technical details when the request fails', async () => {
    await failWithServerError();

    expect(query('[role="alert"] p')?.textContent).toBe('No se han podido cargar los pedidos.');
    expect(text()).not.toMatch(/500|Server Error|api\/orders/);
    expect(query('table')).toBeNull();
    expect(text()).not.toContain('No hay pedidos.');
  });

  it('should request the orders again and show them after retrying', async () => {
    await failWithServerError();

    retryButton().click();
    TestBed.tick();

    expect(query('[role="status"]')).not.toBeNull();
    expect(query('[role="alert"]')).toBeNull();

    await respondWith(ORDERS);

    expect(rows()).toHaveLength(ORDERS.length);
    expect(query('[role="alert"]')).toBeNull();
  });

  it('should allow retrying again when the retry also fails', async () => {
    await failWithServerError();

    retryButton().click();
    TestBed.tick();
    await failWithServerError();

    expect(query('[role="alert"]')).not.toBeNull();
    expect(retryButton()).not.toBeNull();
  });

  it('should move the focus from the retry button to the heading and keep it there', async () => {
    await failWithServerError();
    const button = retryButton();
    button.focus();
    expect(document.activeElement).toBe(button);

    button.click();
    TestBed.tick();
    expect(document.activeElement).toBe(query('h1'));

    await respondWith(ORDERS);
    expect(document.activeElement).toBe(query('h1'));
  });

  it.each([
    ['null', null],
    ['an object', {}],
  ])('should show only the error when a 200 response is %s, and recover', async (_, body) => {
    await respondWithBody(body);

    expect(query('[role="alert"] p')?.textContent).toBe('No se han podido cargar los pedidos.');
    expect(query('[role="status"]')).toBeNull();
    expect(query('table')).toBeNull();
    expect(query('select')).toBeNull();
    expect(text()).not.toContain('No hay pedidos.');

    retryButton().click();
    TestBed.tick();
    await respondWith(ORDERS);

    expect(query('[role="alert"]')).toBeNull();
    expect(rows()).toHaveLength(ORDERS.length);
  });

  it('should show the filter and the export only when there are orders', async () => {
    expect(query('select')).toBeNull();
    expect(findButton('Exportar CSV')).toBeUndefined();

    await failWithServerError();
    expect(query('select')).toBeNull();
    expect(findButton('Exportar CSV')).toBeUndefined();

    retryButton().click();
    TestBed.tick();
    await respondWith([]);
    expect(query('select')).toBeNull();
    expect(findButton('Exportar CSV')).toBeUndefined();
  });

  it('should start with every order and offer the statuses in workflow order', async () => {
    await respondWith(ORDERS_BY_STATUS);

    expect(statusFilter().selectedOptions[0].textContent?.trim()).toBe('Todos');
    expect([...statusFilter().options].map((option) => option.textContent?.trim())).toEqual([
      'Todos',
      'Pendiente',
      'En preparación',
      'Enviado',
      'Entregado',
      'Cancelado',
    ]);
    expect(visibleIds()).toEqual(['P-5', 'P-2', 'P-4', 'P-1']);
    expect(filterResult()).toBe('Pedidos mostrados: 4 de 4');
  });

  it('should filter by status without another request and restore every order', async () => {
    await respondWith(ORDERS_BY_STATUS);

    await filterBy('Enviado');
    expect(visibleIds()).toEqual(['P-5', 'P-4']);
    expect(filterResult()).toBe('Pedidos mostrados: 2 de 4');

    await filterBy('Todos');
    expect(visibleIds()).toEqual(['P-5', 'P-2', 'P-4', 'P-1']);
    expect(filterResult()).toBe('Pedidos mostrados: 4 de 4');
    http.expectNone(ORDERS_URL);
  });

  it('should explain that no order matches and keep the filter available', async () => {
    await respondWith(ORDERS_BY_STATUS);

    await filterBy('Cancelado');

    expect(filterResult()).toBe('No hay pedidos con este estado.');
    expect(text()).not.toContain('No hay pedidos.');
    expect(query('table')).toBeNull();
    expect(exportButton().disabled).toBe(true);

    await filterBy('Pendiente');

    expect(visibleIds()).toEqual(['P-2']);
    expect(exportButton().disabled).toBe(false);
  });

  it('should label the filter and announce its result', async () => {
    await respondWith(ORDERS_BY_STATUS);

    expect([...statusFilter().labels].map((label) => label.textContent?.trim())).toEqual([
      'Estado',
    ]);
    expect(query('output')?.getAttribute('for')).toBe(statusFilter().id);
  });

  it('should download every order when there is no filter', async () => {
    await respondWith(ORDERS_BY_STATUS);

    const { fileName, type, lines } = await download();

    expect(fileName).toBe('pedidos.csv');
    expect(type).toBe('text/csv;charset=utf-8');
    expect(lines).toEqual([
      '\uFEFF"Pedido";"Cliente";"Fecha";"Estado";"Total (EUR)"',
      '"P-5";"Cliente";"01/01/2026";"Enviado";"10,00"',
      '"P-2";"Cliente";"01/01/2026";"Pendiente";"10,00"',
      '"P-4";"Cliente";"01/01/2026";"Enviado";"10,00"',
      '"P-1";"Cliente";"01/01/2026";"Entregado";"10,00"',
    ]);
  });

  it('should download only the filtered orders', async () => {
    await respondWith(ORDERS_BY_STATUS);
    await filterBy('Enviado');

    const { lines } = await download();

    expect(lines.slice(1)).toEqual([
      '"P-5";"Cliente";"01/01/2026";"Enviado";"10,00"',
      '"P-4";"Cliente";"01/01/2026";"Enviado";"10,00"',
    ]);
  });

  async function respondWith(orders: Order[]): Promise<void> {
    await respondWithBody(orders);
  }

  /** Admite cuerpos que no cumplen el contrato. */
  async function respondWithBody(body: object | null): Promise<void> {
    http.expectOne(ORDERS_URL).flush(body);
    await fixture.whenStable();
  }

  async function failWithServerError(): Promise<void> {
    http.expectOne(ORDERS_URL).flush('Fallo', { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
  }

  function query(selector: string): HTMLElement | null {
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(selector);
  }

  function queryAll(selector: string): HTMLElement[] {
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(selector)];
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  function findButton(name: string): HTMLButtonElement | undefined {
    return queryAll('button').find((item) => item.textContent?.trim() === name) as
      HTMLButtonElement | undefined;
  }

  function retryButton(): HTMLButtonElement {
    const button = findButton('Reintentar');
    if (!button) throw new Error('No se encuentra el botón "Reintentar"');
    return button;
  }

  function exportButton(): HTMLButtonElement {
    const button = findButton('Exportar CSV');
    if (!button) throw new Error('No se encuentra el botón "Exportar CSV"');
    return button;
  }

  function statusFilter(): HTMLSelectElement {
    const select = query('select');
    if (!select) throw new Error('No se encuentra el filtro por estado');
    return select as HTMLSelectElement;
  }

  /** Elige la opción por su texto, como haría una persona. */
  async function filterBy(label: string): Promise<void> {
    const select = statusFilter();
    const option = [...select.options].find((item) => item.textContent?.trim() === label);
    if (!option) throw new Error(`No se encuentra la opción "${label}"`);
    select.value = option.value;
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();
  }

  function filterResult(): string | undefined {
    return query('output')?.textContent?.trim();
  }

  function visibleIds(): string[] {
    return rows().map((cells) => cells[0]);
  }

  /** Pulsa "Exportar CSV" y devuelve el archivo. jsdom no descarga: se sustituye solo el navegador. */
  async function download(): Promise<{ fileName: string; type: string; lines: string[] }> {
    const createObjectURL = vi.fn((_: Blob) => 'blob:pedidos');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal(
      'URL',
      class extends URL {
        static override createObjectURL = createObjectURL;
        static override revokeObjectURL = revokeObjectURL;
      },
    );
    const links: { href: string; fileName: string; revoked: boolean }[] = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      const revoked = revokeObjectURL.mock.calls.length > 0;
      links.push({ href: this.href, fileName: this.download, revoked });
    });

    try {
      exportButton().click();
      // La URL se libera en un setTimeout: hay que esperarlo antes de restaurar.
      await vi.waitFor(() => expect(revokeObjectURL).toHaveBeenCalledWith('blob:pedidos'));
    } finally {
      click.mockRestore();
      vi.unstubAllGlobals();
    }

    expect(links).toEqual([{ href: 'blob:pedidos', fileName: 'pedidos.csv', revoked: false }]);
    const blob = createObjectURL.mock.calls[0][0];
    // Blob.text() quitaría el BOM.
    const csv = new TextDecoder('utf-8', { ignoreBOM: true }).decode(await blob.arrayBuffer());
    return { fileName: links[0].fileName, type: blob.type, lines: csv.split('\r\n') };
  }

  /** Texto de cada celda. CurrencyPipe separa el símbolo con un espacio duro. */
  function rows(): string[][] {
    return queryAll('tbody tr').map((row) =>
      [...row.querySelectorAll('td')].map((cell) =>
        (cell.textContent ?? '').replace(/\u00a0/g, ' ').trim(),
      ),
    );
  }
});

describe('OrdersPage with an invalid JSON response', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('should show the error state', async () => {
    // HttpTestingController no interpreta el cuerpo: aquí se sustituye fetch para usar el parser real.
    const fetchStub = vi.fn(async () => new Response('<!doctype html>', { status: 200 }));
    vi.stubGlobal('fetch', fetchStub);
    TestBed.configureTestingModule({ providers: [...appConfig.providers, provideHttpClient()] });

    const fixture = TestBed.createComponent(OrdersPage);
    await fixture.whenStable();

    const page = fixture.nativeElement as HTMLElement;
    expect(fetchStub).toHaveBeenCalledOnce();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain(
      'No se han podido cargar los pedidos.',
    );
    expect(page.querySelector('table')).toBeNull();
  });
});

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
