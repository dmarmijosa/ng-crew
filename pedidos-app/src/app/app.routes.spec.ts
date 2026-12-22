import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { App } from './app';
import { appConfig } from './app.config';

const ORDERS = [
  {
    id: 'P-2',
    customerName: 'Ana',
    createdAt: '2025-08-15T12:00:00Z',
    status: 'pending',
    total: 48.99,
  },
  {
    id: 'P-1',
    customerName: 'Carlos',
    createdAt: '2026-03-05T12:00:00Z',
    status: 'shipped',
    total: 1234.5,
  },
];

describe('routes', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [...appConfig.providers, provideHttpClientTesting()],
    });
  });

  it('should redirect the root to the orders page', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/');
    TestBed.tick();
    TestBed.inject(HttpTestingController).expectOne('api/orders.json').flush([]);
    await fixture.whenStable();

    expect(router.url).toBe('/orders');
    expect(TestBed.inject(Title).getTitle()).toBe('Pedidos');
    const headings = (fixture.nativeElement as HTMLElement).querySelectorAll('h1');
    expect([...headings].map((heading) => heading.textContent)).toEqual(['Pedidos']);
  });

  it('should show the order when entering its URL directly', async () => {
    const fixture = TestBed.createComponent(App);
    const page = fixture.nativeElement as HTMLElement;

    await TestBed.inject(Router).navigateByUrl('/orders/P-1');
    TestBed.tick();
    TestBed.inject(HttpTestingController).expectOne('api/orders.json').flush(ORDERS);
    await fixture.whenStable();

    expect(TestBed.inject(Title).getTitle()).toBe('Pedido P-1');
    expect(page.querySelector('h1')?.textContent).toBe('Pedido P-1');
    expect(page.querySelector('dl')?.textContent).toContain('Carlos');
  });

  it('should open the detail of the order clicked in the list', async () => {
    const fixture = TestBed.createComponent(App);
    const page = fixture.nativeElement as HTMLElement;
    const router = TestBed.inject(Router);
    const http = TestBed.inject(HttpTestingController);
    await router.navigateByUrl('/orders');
    TestBed.tick();
    http.expectOne('api/orders.json').flush(ORDERS);
    await fixture.whenStable();

    page.querySelector<HTMLAnchorElement>('tbody tr:nth-child(2) a')?.click();
    // No uses whenStable() aquí: esperaría a la petición del detalle, todavía sin responder.
    await vi.waitFor(() => expect(router.url).toBe('/orders/P-1'));
    TestBed.tick();
    http.expectOne('api/orders.json').flush(ORDERS);
    await fixture.whenStable();

    expect(TestBed.inject(Title).getTitle()).toBe('Pedido P-1');
    expect(page.querySelector('h1')?.textContent).toBe('Pedido P-1');
    expect(page.querySelector('dl')?.textContent).toContain('Carlos');
    expect(page.querySelector('table')).toBeNull();
  });
});
