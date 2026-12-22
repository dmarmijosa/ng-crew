import { CurrencyPipe, DatePipe, KeyValuePipe } from '@angular/common';
import { Component, computed, DOCUMENT, inject, LOCALE_ID, signal } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { ORDER_STATUS_LABELS, OrderStatus } from './order';
import { OrdersApi } from './orders-api';
import { ordersToCsv } from './orders-csv';

@Component({
  imports: [CurrencyPipe, DatePipe, FormField, KeyValuePipe, RouterLink],
  selector: 'app-orders-page',
  styleUrl: './orders-page.css',
  templateUrl: './orders-page.html',
})
export class OrdersPage {
  private readonly document = inject(DOCUMENT);
  private readonly locale = inject(LOCALE_ID);

  protected readonly orders = inject(OrdersApi).list();
  protected readonly statusLabels = ORDER_STATUS_LABELS;
  protected readonly filters = form(signal<{ status: OrderStatus | '' }>({ status: '' }));

  /** Lee `orders.value()`, que lanza si hay error: úsalo solo cuando hay datos. */
  protected readonly visibleOrders = computed(() => {
    const status = this.filters.status().value();
    const orders = this.orders.value();
    return status ? orders.filter((order) => order.status === status) : orders;
  });

  /** El botón desaparece al recargar: el foco pasa al título para no perderse. */
  protected retry(heading: HTMLElement): void {
    this.orders.reload();
    heading.focus();
  }

  protected exportCsv(): void {
    const csv = ordersToCsv(this.visibleOrders(), this.locale);
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = this.document.createElement('a');
    link.href = url;
    link.download = 'pedidos.csv';
    link.click();
    // Se libera después del clic para no cancelar la descarga.
    setTimeout(() => URL.revokeObjectURL(url));
  }
}
