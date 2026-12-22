import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ORDER_STATUS_LABELS } from './order';
import { OrdersApi } from './orders-api';

@Component({
  imports: [CurrencyPipe, DatePipe, RouterLink],
  selector: 'app-order-detail-page',
  styleUrl: './order-detail-page.css',
  templateUrl: './order-detail-page.html',
})
export class OrderDetailPage {
  /** Parámetro `:id` de la ruta. */
  readonly id = input.required<string>();

  protected readonly order = inject(OrdersApi).byId(this.id);
  protected readonly statusLabels = ORDER_STATUS_LABELS;

  /** El botón desaparece al recargar: el foco pasa al título para no perderse. */
  protected retry(heading: HTMLElement): void {
    this.order.reload();
    heading.focus();
  }
}
