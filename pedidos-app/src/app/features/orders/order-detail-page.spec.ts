import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { RouterTestingHarness } from '@angular/router/testing';
import { appConfig } from '../../app.config';
import { Order } from './order';
import { OrderDetailPage } from './order-detail-page';

const ORDERS_URL = 'api/orders.json';
const NOT_FOUND = 'No existe ningún pedido con este identificador.';

// El pedido buscado no es el primero, para detectar que la página muestra otro. Fechas a mediodía
// UTC, para que el día no dependa de la zona horaria de quien ejecuta los tests.
const ORDERS: Order[] = [
  order({ id: 'P-3', customerName: 'Berta' }),
  order({
    id: 'P-1',
    customerName: 'Carlos',
    createdAt: '2026-03-05T12:00:00Z',
    status: 'processing',
    total: 1234.5,
  }),
  order({
    id: 'P-2',
    customerName: 'Ana',
    createdAt: '2025-08-15T12:00:00Z',
    status: 'shipped',
    total: 48.99,
  }),
];

const P1_DETAILS = {
  Cliente: 'Carlos',
  Fecha: '5 mar 2026',
  Estado: 'En preparación',
  Total: '1.234,50 €',
};
const P2_DETAILS = {
  Cliente: 'Ana',
  Fecha: '15 ago 2025',
  Estado: 'Enviado',
  Total: '48,99 €',
};

describe('OrderDetailPage', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      // appConfig aporta las rutas, el idioma y la moneda reales de la aplicación.
      providers: [...appConfig.providers, provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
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
    await open('P-1');
    const request = http.expectOne({ method: 'GET', url: ORDERS_URL });

    expect(visibleStates()).toEqual(['loading']);
    expect(query('[role="status"]')?.textContent).toContain('Cargando pedido…');

    request.flush(ORDERS);
    await harness.fixture.whenStable();

    expect(visibleStates()).toEqual(['data']);
  });

  it('should show the requested order among several, formatted in Spanish', async () => {
    await open('P-1');
    await respondWith(ORDERS);

    expect(heading().textContent).toBe('Pedido P-1');
    expect(details()).toEqual(P1_DETAILS);
    expect(text()).not.toMatch(/Berta|Ana/);
  });

  it.each([
    ['pending', 'Pendiente'],
    ['processing', 'En preparación'],
    ['shipped', 'Enviado'],
    ['delivered', 'Entregado'],
    ['cancelled', 'Cancelado'],
  ] as const)('should show the status %s as %s', async (status, label) => {
    await open('P-1');
    await respondWith([order({ id: 'P-1', status })]);

    expect(details()['Estado']).toBe(label);
  });

  it.each([
    ['the id is not in the list', ORDERS],
    ['the list is empty', []],
  ])('should show only the not found message when %s', async (_, orders) => {
    await open('P-404');
    await respondWith(orders);

    expect(visibleStates()).toEqual(['not found']);
    expect(query('button')).toBeNull();
    expect(heading().textContent).toBe('Pedido P-404');
  });

  it('should show an understandable error without technical details when the request fails', async () => {
    await open('P-1');
    await failWithServerError();

    expect(visibleStates()).toEqual(['error']);
    expect(query('[role="alert"] p')?.textContent).toBe('No se ha podido cargar el pedido.');
    expect(text()).not.toMatch(/500|Server Error|Fallo|api\/orders/);
  });

  it('should request the order again and show it after retrying', async () => {
    await open('P-1');
    await failWithServerError();

    retryButton().click();
    TestBed.tick();
    expect(visibleStates()).toEqual(['loading']);

    await respondWith(ORDERS);

    expect(visibleStates()).toEqual(['data']);
    expect(details()).toEqual(P1_DETAILS);
  });

  it('should allow retrying again when the retry also fails', async () => {
    await open('P-1');
    await failWithServerError();

    retryButton().click();
    TestBed.tick();
    await failWithServerError();
    expect(visibleStates()).toEqual(['error']);

    retryButton().click();
    TestBed.tick();
    await respondWith(ORDERS);
    expect(visibleStates()).toEqual(['data']);
  });

  it('should move the focus from the retry button to the heading and keep it there', async () => {
    await open('P-1');
    await failWithServerError();
    const button = retryButton();
    button.focus();
    expect(document.activeElement).toBe(button);

    button.click();
    TestBed.tick();
    expect(document.activeElement).toBe(heading());

    await respondWith(ORDERS);
    expect(document.activeElement).toBe(heading());
  });

  it.each([
    ['null', null],
    ['an object', {}],
  ])('should show only the error when a 200 response is %s, and recover', async (_, body) => {
    await open('P-1');
    await respondWith(body);

    expect(visibleStates()).toEqual(['error']);
    expect(text()).not.toContain('La respuesta de pedidos no es una lista');

    retryButton().click();
    TestBed.tick();
    await respondWith(ORDERS);

    expect(visibleStates()).toEqual(['data']);
  });

  it('should load the new order, without showing the previous one, when the id changes', async () => {
    const page = await open('P-1');
    await respondWith(ORDERS);
    expect(documentTitle()).toBe('Pedido P-1');
    expect(details()).toEqual(P1_DETAILS);

    // Si el router creara otro componente, este test no probaría la reutilización.
    expect(await open('P-2')).toBe(page);
    const request = http.expectOne(ORDERS_URL);

    expect(visibleStates()).toEqual(['loading']);
    expect(documentTitle()).toBe('Pedido P-2');
    expect(heading().textContent).toBe('Pedido P-2');
    expect(text()).not.toMatch(/P-1|Carlos/);

    request.flush(ORDERS);
    await harness.fixture.whenStable();

    expect(visibleStates()).toEqual(['data']);
    expect(details()).toEqual(P2_DETAILS);
    expect(text()).not.toMatch(/P-1|Carlos/);
  });

  it('should cancel the pending request when the id changes before it responds', async () => {
    await open('P-1');
    const first = http.expectOne(ORDERS_URL);

    await open('P-2');

    expect(first.cancelled).toBe(true);
    expect(visibleStates()).toEqual(['loading']);
    await respondWith(ORDERS);
    expect(details()).toEqual(P2_DETAILS);
  });

  it('should link back to the orders page in every state', async () => {
    await open('P-1');
    expect(visibleStates()).toEqual(['loading']);
    expect(backLink()).toBe('/orders');

    await failWithServerError();
    expect(visibleStates()).toEqual(['error']);
    expect(backLink()).toBe('/orders');

    retryButton().click();
    TestBed.tick();
    await respondWith(ORDERS);
    expect(visibleStates()).toEqual(['data']);
    expect(backLink()).toBe('/orders');

    await open('P-404');
    await respondWith(ORDERS);
    expect(visibleStates()).toEqual(['not found']);
    expect(backLink()).toBe('/orders');
  });

  /** Navega al detalle y deja lanzada la petición, sin responderla. */
  async function open(id: string): Promise<OrderDetailPage> {
    const page = await harness.navigateByUrl(`/orders/${id}`, OrderDetailPage);
    // Al reutilizar el componente, el router asigna el input en una microtarea. No uses whenStable()
    // antes de responder: espera a que termine la petición.
    await Promise.resolve();
    TestBed.tick();
    return page;
  }

  /** Admite cuerpos que no cumplen el contrato. */
  async function respondWith(body: object | null): Promise<void> {
    http.expectOne(ORDERS_URL).flush(body);
    await harness.fixture.whenStable();
  }

  async function failWithServerError(): Promise<void> {
    http.expectOne(ORDERS_URL).flush('Fallo', { status: 500, statusText: 'Server Error' });
    await harness.fixture.whenStable();
  }

  /** Todos los estados visibles: los tests exigen que haya exactamente uno. */
  function visibleStates(): string[] {
    const states = {
      loading: query('[role="status"]') !== null,
      error: query('[role="alert"]') !== null,
      'not found': text().includes(NOT_FOUND),
      data: query('dl') !== null,
    };
    return Object.entries(states)
      .filter(([, visible]) => visible)
      .map(([name]) => name);
  }

  function page(): HTMLElement {
    return harness.fixture.nativeElement as HTMLElement;
  }

  function query(selector: string): HTMLElement | null {
    return page().querySelector<HTMLElement>(selector);
  }

  function text(): string {
    return page().textContent ?? '';
  }

  function heading(): HTMLElement {
    const headings = page().querySelectorAll<HTMLElement>('h1');
    expect(headings).toHaveLength(1);
    return headings[0];
  }

  /** Cada término con su valor. CurrencyPipe separa el símbolo con un espacio duro. */
  function details(): Record<string, string> {
    return Object.fromEntries(
      [...page().querySelectorAll('dt')].map((term) => [
        term.textContent ?? '',
        (term.nextElementSibling?.textContent ?? '').replace(/\u00a0/g, ' '),
      ]),
    );
  }

  function retryButton(): HTMLButtonElement {
    const button = query('button');
    if (button?.textContent?.trim() !== 'Reintentar') {
      throw new Error('No se encuentra el botón "Reintentar"');
    }
    return button as HTMLButtonElement;
  }

  function backLink(): string | null | undefined {
    return [...page().querySelectorAll('a')]
      .find((link) => link.textContent?.trim() === 'Volver a pedidos')
      ?.getAttribute('href');
  }

  function documentTitle(): string {
    return TestBed.inject(Title).getTitle();
  }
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
