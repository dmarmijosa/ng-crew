import { httpResource } from '@angular/common/http';
import { ResourceRef, Service, Signal } from '@angular/core';
import { Order } from './order';

@Service()
export class OrdersApi {
  /** Crea un recurso nuevo en cada llamada: invócalo en un contexto de inyección. */
  list() {
    return httpResource<Order[]>(() => 'api/orders.json', {
      defaultValue: [],
      parse: parseOrders,
    });
  }

  /** `undefined` si el pedido no existe. Invócalo en un contexto de inyección. */
  byId(id: Signal<string>): ResourceRef<Order | undefined> {
    return httpResource<Order | undefined>(
      () => {
        // La URL no incluye el id: hay que leerlo aquí para volver a pedir cuando cambia.
        id();
        return 'api/orders.json';
      },
      { parse: (body) => parseOrders(body).find((order) => order.id === id()) },
    );
  }
}

/** Al lanzar, el recurso pasa a estado de error. No valida los campos de cada pedido. */
function parseOrders(body: unknown): Order[] {
  if (!Array.isArray(body)) throw new Error('La respuesta de pedidos no es una lista');
  return body;
}
