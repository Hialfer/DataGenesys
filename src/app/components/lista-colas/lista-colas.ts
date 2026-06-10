import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import Swal from 'sweetalert2';
import { GenesysService } from '../../services/genesys';

@Component({
  selector: 'app-lista-colas',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './lista-colas.html',
  styleUrls: ['./lista-colas.css']
})
export class ListaColasComponent {
  colas: any[] = [];
  cargando: boolean = false;

  constructor(public genesysService: GenesysService) {}

  cargarColas() {
    this.cargando = true;
    this.genesysService.obtenerTodasLasColas().subscribe({
      next: (todasLasColas) => {
        this.colas = todasLasColas;
        this.cargando = false;
        Swal.fire('Éxito', `Se han cargado ${this.colas.length} colas.`, 'success');
      },
      error: (err) => {
        this.cargando = false;
        Swal.fire('Error', 'No se pudieron cargar todas las colas.', 'error');
      }
    });
  }

  descargarCSV() {
    let csv = 'Nombre de la Cola,ID de la Cola\n';
    this.colas.forEach(cola => {
      csv += `"${cola.name.replace(/"/g, '""')}",${cola.id}\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', 'reporte_completo_colas.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}