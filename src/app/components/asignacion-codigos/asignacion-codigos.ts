import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GenesysService } from '../../services/genesys';
import * as XLSX from 'xlsx';
import Swal from 'sweetalert2';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-asignacion-codigos',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './asignacion-codigos.html',
  styleUrls: ['./asignacion-codigos.css']
})
export class AsignacionCodigosComponent implements OnInit {
  colas: any[] = [];
  nuevoCodigoNombre: string = '';
  archivoSeleccionado: File | null = null;
  
  queueId: string | null = null;
  codeId: string = '';
  cargandoColas = false;
  asignando = false;
  mensaje: string | null = null;

  constructor(public genesysService: GenesysService) {}

  ngOnInit() {
    this.cargarColas();
  }

  private mostrarAlerta(icon: 'success' | 'error' | 'info', title: string, text: string) {
    Swal.fire({ icon, title, text, confirmButtonText: 'Aceptar' });
  }

  cargarColas() {
    this.cargandoColas = true;
    this.genesysService.obtenerTodasLasColas().subscribe({
      next: (res: any[]) => {
        this.colas = res;
        this.cargandoColas = false;
      },
      error: () => {
        this.cargandoColas = false;
        this.mostrarAlerta('error', 'Error', 'No se pudieron cargar las colas.');
      }
    });
  }

  gestionarCreacionCodigo() {
    if (this.nuevoCodigoNombre) {
      Swal.fire({
        title: 'Confirmar',
        text: `¿Crear el código: ${this.nuevoCodigoNombre}?`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'Sí, crear'
      }).then(async (result) => {
        if (result.isConfirmed) {
          try {
            await firstValueFrom(this.genesysService.crearCodigoConclusion(this.nuevoCodigoNombre));
            this.mostrarAlerta('success', 'Éxito', 'Código creado.');
            this.nuevoCodigoNombre = '';
          } catch {
            this.mostrarAlerta('error', 'Error', 'No se pudo crear el código.');
          }
        }
      });
    } else if (this.archivoSeleccionado) {
      this.procesarArchivoMasivo(this.archivoSeleccionado);
    }
  }

  onFileChange(event: any) {
    this.archivoSeleccionado = event.target.files[0];
  }

  private procesarArchivoMasivo(file: File) {
  const reader = new FileReader();

  reader.onload = (e: any) => {
    const workbook = XLSX.read(e.target.result, { type: 'binary' });
    const data: any[] = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]]);

    // Usamos un contador para saber cuándo termina todo
    let procesados = 0;
    let total = data.filter(r => r.name).length;

    data.forEach((row) => {
      if (row.name) {
        console.log(`Intentando enviar petición para: ${row.name}`); // <--- DEBUG: Mira esto en consola
        
        this.genesysService.crearCodigoConclusion(row.name, row.division).subscribe({
          next: (res) => {
            console.log(`Éxito en ${row.name}:`, res);
            procesados++;
            this.verificarFin(procesados, total);
          },
          error: (err) => {
            console.error(`Error crítico en ${row.name}:`, err); // <--- DEBUG: Si falla, aquí verás por qué
            procesados++;
            this.verificarFin(procesados, total);
          }
        });
      }
    });
  };
  reader.readAsBinaryString(file);
}

private verificarFin(actual: number, total: number) {
  if (actual === total) {
    Swal.close();
    this.mostrarAlerta('success', 'Finalizado', `Se procesaron ${total} códigos.`);
  }
}

  asignarCodigo() {
    if (!this.queueId || !this.codeId) return;
    this.asignando = true;
    this.genesysService.asignarCodigoDeConclusionACola(this.queueId, this.codeId).subscribe({
      next: () => {
        this.asignando = false;
        this.mostrarAlerta('success', 'Asignado', 'Código asignado exitosamente.');
      },
      error: () => {
        this.asignando = false;
        this.mostrarAlerta('error', 'Error', 'No se pudo asignar.');
      }
    });
  }

  descargarPlantilla() {
    const ws = XLSX.utils.json_to_sheet([{ name: 'EJEMPLO_CODIGO', division: 'ID_DIVISION' }]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Plantilla');
    XLSX.writeFile(wb, 'plantilla_codigos.xlsx');
  }
}