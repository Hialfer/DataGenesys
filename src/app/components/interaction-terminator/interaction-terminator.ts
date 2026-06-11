import { Component, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GenesysService } from '../../services/genesys'; 
import { firstValueFrom } from 'rxjs';
import Swal from 'sweetalert2';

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
        text: 'Debes estar autenticado en la plataforma antes de realizar esta acción.',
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

    Swal.fire({
      title: '¿Estás seguro?',
      text: `¿Deseas desconectar de inmediato la interacción ${this.singleConversationId}?`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Sí, desconectar',
      cancelButtonText: 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        Swal.fire({
          title: 'Procesando...',
          text: 'Enviando comando de desconexión al servidor proxy.',
          allowOutsideClick: false,
          didOpen: () => { Swal.showLoading(); }
        });

        this.executeDisconnect(this.singleConversationId.trim()).then(
          () => {
            Swal.fire({
              icon: 'success',
              title: 'Desconectado',
              text: `Interacción ${this.singleConversationId} finalizada con éxito.`,
              timer: 2000,
              showConfirmButton: false
            });
            this.singleConversationId = '';
          },
          (error) => {
            console.error(error);
            const msg = error?.error?.message || error?.message || 'Error desconocido';
            Swal.fire({
              icon: 'error',
              title: 'Error al desconectar',
              text: `No se pudo finalizar la interacción: ${msg}`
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

      // Omitir cabecera si existe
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
        title: 'Archivo inválido',
        text: 'No se localizaron registros estructurados legibles en el documento.'
      });
    }
  }

  async processBulkDisconnect(): Promise<void> {
    if (!this.genesysService.isAutenticado()) {
      Swal.fire({
        icon: 'warning',
        title: 'No autenticado',
        text: 'Debes estar autenticado en la plataforma antes de iniciar el proceso masivo.'
      });
      return;
    }

    if (this.bulkInteractions.length === 0) return;
    
    const confirmacion = await Swal.fire({
      title: '¿Iniciar proceso masivo?',
      text: `¿Proceder con el cierre forzado de ${this.bulkInteractions.length} interacciones simultáneas?`,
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
        // Mapeo exhaustivo de errores provenientes del backend proxy
        if (error?.error?.error?.message) {
          item.errorDetails = error.error.error.message;
        } else if (error?.error?.message) {
          item.errorDetails = error.error.message;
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

    Swal.fire({
      icon: 'success',
      title: 'Proceso masivo finalizado',
      text: `Concluido el barrido operativo. Se procesaron ${this.bulkInteractions.length} interacciones.`,
      confirmButtonColor: '#3085d6'
    });
  }

  private executeDisconnect(conversationId: string): Promise<void> {
    return firstValueFrom(
      this.genesysService.ejecutarDesconexionInteraccion(conversationId)
    );
  }

  clearBulkList(): void {
    if (this.isProcessing) return;
    this.bulkInteractions = [];
    this.progress = 0;
  }
}