import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { GenesysService } from '../../services/genesys';
import * as XLSX from 'xlsx';

@Component({
  selector: 'app-asignacion-codigos',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './asignacion-codigos.html',
  styleUrls: ['./asignacion-codigos.css']
})
export class AsignacionCodigosComponent {
  colas: any[] = [];
  queueId: string | null = null;
  codeId: string = '';
  cargandoColas = false;
  asignando = false;
  mensaje: string | null = null;

  bulkFileName: string | null = null;
  bulkAssignments: Array<{ queueId: string; wrapUpCodeId: string; status?: string; error?: string; row: number }> = [];
  asignandoMasivo = false;
  bulkMensaje: string | null = null;
  cancelando = false;
  cancelandoMasivo = false;

  private asignacionSubscription: Subscription | null = null;
  private bulkAsignacionSubscription: Subscription | null = null;
  private bulkAsignacionResolver: (() => void) | null = null;
  private bulkCancelRequested = false;

  constructor(public genesysService: GenesysService) {}

  cargarColas() {
    this.cargandoColas = true;
    this.genesysService.obtenerColas().subscribe({
      next: (res) => {
        this.colas = res.entities || [];
        this.cargandoColas = false;
        this.mensaje = `Se cargaron ${this.colas.length} colas disponibles.`;
      },
      error: (err) => {
        console.error(err);
        this.cargandoColas = false;
        this.mensaje = 'Error al cargar las colas para asignación.';
      }
    });
  }

  asignarCodigo() {
    if (!this.queueId || !this.codeId) {
      this.mensaje = 'Selecciona una cola e ingresa el ID del código de conclusión.';
      return;
    }

    this.cancelando = false;
    this.asignando = true;
    this.asignacionSubscription = this.genesysService.asignarCodigoDeConclusionACola(this.queueId, this.codeId)
      .subscribe({
        next: () => {
          this.asignando = false;
          this.asignacionSubscription = null;
          this.mensaje = `Código '${this.codeId}' asignado correctamente a la cola seleccionada.`;
        },
        error: (err) => {
          console.error(err);
          this.asignando = false;
          this.asignacionSubscription = null;
          this.mensaje = this.cancelando
            ? 'Asignación cancelada.'
            : 'Error al asignar el código de conclusión. Revisa la consola.';
        }
      });
  }

  cancelarAsignacion() {
    if (!this.asignando) {
      return;
    }

    this.cancelando = true;
    this.asignacionSubscription?.unsubscribe();
    this.asignacionSubscription = null;
    this.asignando = false;
    this.mensaje = 'Asignación cancelada.';
  }

  onBulkFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.loadBulkFile(file);
    }
  }

  loadBulkFile(file: File) {
    this.bulkFileName = file.name;
    this.bulkAssignments = [];
    this.bulkMensaje = null;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        let workbook: XLSX.WorkBook;
        const filename = file.name.toLowerCase();
        if (filename.endsWith('.csv')) {
          const csvText = reader.result as string;
          workbook = XLSX.read(csvText, { type: 'string' });
        } else {
          const arrayBuffer = reader.result as ArrayBuffer;
          workbook = XLSX.read(arrayBuffer, { type: 'array' });
        }

        const firstSheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[firstSheetName];
        const rows: any[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });
        this.parseBulkRows(rows);
      } catch (err) {
        console.error(err);
        this.bulkMensaje = 'Error al leer el archivo. Usa un archivo válido .xlsx, .xls o .csv.';
      }
    };

    if (file.name.toLowerCase().endsWith('.csv')) {
      reader.readAsText(file);
    } else {
      reader.readAsArrayBuffer(file);
    }
  }

  parseBulkRows(rows: any[]) {
    if (!rows.length) {
      this.bulkMensaje = 'El archivo no contiene filas válidas.';
      return;
    }

    this.bulkAssignments = rows.map((row, index) => {
      const queueId = this.getValue(row, ['queueid', 'colaid', 'queue_id', 'cola_id', 'id', 'queue']);
      const wrapUpCodeId = this.getValue(row, ['wrapupcodeid', 'codeid', 'codigo', 'wrapupcode', 'wrap_up_code_id', 'code_id', 'codigo_id']);
      return {
        queueId: queueId || '',
        wrapUpCodeId: wrapUpCodeId || '',
        status: '',
        error: '',
        row: index + 1
      };
    });

    if (!this.bulkAssignments.length) {
      this.bulkMensaje = 'No se detectaron filas con columnas válidas.';
      return;
    }

    this.bulkMensaje = 'Archivo cargado. Verifica los valores antes de iniciar la asignación masiva.';
  }

  getValue(row: any, candidates: string[]): string {
    for (const key of Object.keys(row)) {
      const normalized = key.toString().trim().toLowerCase();
      if (candidates.includes(normalized)) {
        return String(row[key]).trim();
      }
    }
    return '';
  }

  async asignarMasivo() {
    if (!this.bulkAssignments.length) {
      this.bulkMensaje = 'Primero carga un archivo y revisa los datos.';
      return;
    }

    this.bulkCancelRequested = false;
    this.cancelandoMasivo = false;
    this.asignandoMasivo = true;
    this.bulkMensaje = null;

    for (const item of this.bulkAssignments) {
      if (this.bulkCancelRequested) {
        item.status = 'Cancelado';
        item.error = 'Operación cancelada por el usuario.';
        break;
      }

      if (!item.queueId || !item.wrapUpCodeId) {
        item.status = 'Error';
        item.error = 'Falta queueId o wrapUpCodeId en esta fila.';
        continue;
      }

      item.status = 'Asignando...';
      await new Promise<void>((resolve) => {
        this.bulkAsignacionResolver = resolve;
        this.bulkAsignacionSubscription = this.genesysService.asignarCodigoDeConclusionACola(item.queueId, item.wrapUpCodeId)
          .subscribe({
            next: () => {
              item.status = 'OK';
              resolve();
            },
            error: (err) => {
              console.error(err);
              item.status = 'Error';
              item.error = err?.message || 'Error en la solicitud';
              resolve();
            }
          });
      });

      this.bulkAsignacionSubscription = null;
      this.bulkAsignacionResolver = null;

      if (this.bulkCancelRequested) {
        item.status = 'Cancelado';
        item.error = 'Operación cancelada por el usuario.';
        break;
      }
    }

    this.asignandoMasivo = false;
    this.bulkMensaje = this.bulkCancelRequested
      ? 'Asignación masiva cancelada.'
      : 'Proceso masivo finalizado. Revisa el estado de cada fila.';
  }

  cancelarAsignacionMasiva() {
    if (!this.asignandoMasivo) {
      return;
    }

    this.bulkCancelRequested = true;
    this.cancelandoMasivo = true;
    this.bulkAsignacionSubscription?.unsubscribe();
    this.bulkAsignacionSubscription = null;
    this.bulkAsignacionResolver?.();
    this.bulkAsignacionResolver = null;
    this.asignandoMasivo = false;
    this.bulkMensaje = 'Cancelando asignación masiva...';
  }
}
