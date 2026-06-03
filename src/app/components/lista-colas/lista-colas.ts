import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import Swal from 'sweetalert2';
import { GenesysService } from '../../services/genesys';

@Component({
  selector: 'app-lista-colas',
  standalone: true, // 👈 Clave para quitar el error NG2012
  imports: [CommonModule],
  templateUrl: './lista-colas.html', // 👈 Apunta al archivo corto real .html
  styleUrls: ['./lista-colas.css']    // 👈 Apunta al archivo corto real .css
})
export class ListaColasComponent {
  colas: any[] = [];
  cargando: boolean = false;
  pageSize = 10;
  currentPage = 1;
  private cargaColasSubscription: Subscription | null = null;

  constructor(public genesysService: GenesysService) {}

  get totalColas(): number {
    return this.colas.length;
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalColas / this.pageSize));
  }

  get pagedColas(): any[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.colas.slice(start, start + this.pageSize);
  }

  get currentRange(): string {
    if (!this.totalColas) {
      return '0 de 0';
    }
    const start = (this.currentPage - 1) * this.pageSize + 1;
    const end = Math.min(this.totalColas, this.currentPage * this.pageSize);
    return `${start}-${end} de ${this.totalColas}`;
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) {
      return;
    }
    this.currentPage = page;
  }

  nextPage(): void {
    this.goToPage(this.currentPage + 1);
  }

  previousPage(): void {
    this.goToPage(this.currentPage - 1);
  }

  cargarColas() {
    this.cargando = true;
    this.cargaColasSubscription = this.genesysService.obtenerColas().subscribe({
      next: (res) => {
        this.colas = res.entities || [];
        this.cargando = false;
        this.cargaColasSubscription = null;
      },
      error: (err) => {
        console.error(err);
        this.cargando = false;
        this.cargaColasSubscription = null;
        Swal.fire({
          icon: 'error',
          title: 'Error de colas',
          text: 'Error al obtener las colas.'
        });
      }
    });
  }

  cancelarOClearColas() {
    if (this.cargando) {
      this.cargaColasSubscription?.unsubscribe();
      this.cargaColasSubscription = null;
      this.cargando = false;
      Swal.fire({
        icon: 'info',
        title: 'Cancelado',
        text: 'Consulta de colas cancelada.'
      });
      return;
    }

    if (this.colas.length) {
      this.colas = [];
      this.currentPage = 1;
      Swal.fire({
        icon: 'success',
        title: 'Limpieza completada',
        text: 'Vista de colas limpiada.'
      });
    }
  }

  descargarCSV() {
    let csv = 'Nombre de la Cola,ID de la Cola\n';
    this.colas.forEach(cola => {
      const name = `"${cola.name.replace(/"/g, '""')}"`;
      csv += `${name},${cola.id}\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'reporte_colas_genesys.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}