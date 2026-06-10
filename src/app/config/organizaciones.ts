// organizaciones.ts
export interface Organizacion {
  nombre: string;
  clientId: string;
  host: string;
  region: string;
}
// La lista queda vacía o eliminada, ya que la carga será dinámica.
export const ORGANIZACIONES: Organizacion[] = [];