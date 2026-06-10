import { Component, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GenesysService } from '../../services/genesys'; 
import { firstValueFrom } from 'rxjs';
import Swal from 'sweetalert2'; // <-- IMPORTAMOS SWEETALERT2

interface InteractionItem {
  conversationId: string;
  status: 'Pendiente' | 'Desconectando' | 'Completado' | 'Error';
  errorDetails?: string;
}

@Component({
  selector: 'app-interaction-terminator',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './interaction-terminator.html',
  styleUrls: ['./interaction-terminator.css']
})
export class InteractionTerminatorComponent {
  singleConversationId: string = '';
  bulkInteractions: InteractionItem[] = [];
  isProcessing: boolean = false;
  progress: number = 0;

  constructor(
    private genesysService: GenesysService,
    private cdr: ChangeDetectorRef 
  ) {}

  // --- DESCONEXIÓN INDIVIDUAL ---
  disconnectSingle(): void {
    if (!this.genesysService.isAutenticado()) {
      Swal.fire({
        icon: 'warning',
        title: 'No autenticado',
        text: 'Debes estar autenticado en Genesys antes de realizar esta acción.',
        confirmButtonColor: '#3085d6'
      });
      return;
    }

    if (!this.singleConversationId.trim()) {
      Swal.fire({
        icon: 'info',
        title: 'ID Requerido',
        text: 'Por favor, ingresa un Conversation ID válido.',
        confirmButtonColor: '#3085d6'
      });
      return;
    }

    // Confirmación asíncrona moderna con SweetAlert2
    Swal.fire({
      title: '¿Estás seguro?',
      text: `¿Deseas desconectar la interacción ${this.singleConversationId}?`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Sí, desconectar',
      cancelButtonText: 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        this.executeDisconnect(this.singleConversationId).then(
          () => {
            Swal.fire({
              icon: 'success',
              title: 'Desconectado',
              text: `Interacción ${this.singleConversationId} desconectada con éxito.`,
              timer: 2000,
              showConfirmButton: false
            });
            this.singleConversationId = '';
          },
          (error) => {
            Swal.fire({
              icon: 'error',
              title: 'Error al desconectar',
              text: String(error)
            });
          }
        );
      }
    });
  }

  // --- PROCESAMIENTO CSV (MASIVO) ---
  onFileSelected(event: any): void {
    const file: File = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e: any) => {
      const text = e.target.result;
      this.parseCSV(text);
    };
    reader.readAsText(file);
  }

  parseCSV(text: string): void {
    const lines = text.split('\n');
    const items: InteractionItem[] = [];

    lines.forEach((line, index) => {
      const cleanLine = line.trim();
      if (!cleanLine) return;

      if (index === 0 && (cleanLine.toLowerCase().includes('id') || cleanLine.toLowerCase().includes('conversation'))) {
        return;
      }

      items.push({
        conversationId: cleanLine,
        status: 'Pendiente'
      });
    });

    this.bulkInteractions = items;
    this.progress = 0;
    
    if (this.bulkInteractions.length === 0) {
      Swal.fire({
        icon: 'error',
        title: 'Archivo vacío o inválido',
        text: 'No se encontraron IDs válidos en el archivo.'
      });
    }
  }

  async processBulkDisconnect(): Promise<void> {
    if (!this.genesysService.isAutenticado()) {
      Swal.fire({
        icon: 'warning',
        title: 'No autenticado',
        text: 'Debes estar autenticado en Genesys antes de iniciar el proceso masivo.'
      });
      return;
    }

    if (this.bulkInteractions.length === 0) return;
    
    // Confirmación Masiva
    const confirmacion = await Swal.fire({
      title: '¿Iniciar proceso masivo?',
      text: `¿Proceder con la desconexión masiva de ${this.bulkInteractions.length} interacciones?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Sí, ejecutar',
      cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    this.isProcessing = true;
    let completedCount = 0;

    for (let i = 0; i < this.bulkInteractions.length; i++) {
      this.bulkInteractions[i].status = 'Desconectando';
      this.cdr.detectChanges(); 

      const item = this.bulkInteractions[i];

      try {
        await this.executeDisconnect(item.conversationId);
        item.status = 'Completado';
      } catch (error: any) {
        item.status = 'Error';
        
        if (error?.error && typeof error.error === 'object') {
          item.errorDetails = error.error.message || error.error.code || JSON.stringify(error.error);
        } else if (error?.message) {
          item.errorDetails = error.message;
        } else {
          item.errorDetails = typeof error === 'object' ? JSON.stringify(error) : String(error);
        }
      }

      completedCount++;
      this.progress = Math.round((completedCount / this.bulkInteractions.length) * 100);
      this.cdr.detectChanges(); 
    }

    this.isProcessing = false;
    this.cdr.detectChanges(); 

    // Alerta de finalización limpia y asíncrona
    Swal.fire({
      icon: 'success',
      title: 'Proceso finalizado',
      text: `Se procesaron las ${this.bulkInteractions.length} interacciones con éxito.`,
      confirmButtonColor: '#3085d6'
    });
  }

  private executeDisconnect(conversationId: string): Promise<void> {
    return firstValueFrom(
      this.genesysService.ejecutarDesconexionInteraccion(conversationId)
    );
  }

  clearBulkList(): void {
    this.bulkInteractions = [];
    this.progress = 0;
  }
}