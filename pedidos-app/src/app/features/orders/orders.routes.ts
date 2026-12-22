import { Routes } from '@angular/router';
import { OrderDetailPage } from './order-detail-page';
import { OrdersPage } from './orders-page';

export const ordersRoutes: Routes = [
  { path: '', component: OrdersPage, title: 'Pedidos' },
  {
    path: ':id',
    component: OrderDetailPage,
    title: (route) => `Pedido ${route.paramMap.get('id')}`,
  },
];
