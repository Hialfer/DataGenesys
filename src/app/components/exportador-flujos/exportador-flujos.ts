import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GenesysService } from '../../services/genesys';
import { firstValueFrom } from 'rxjs';
import Swal from 'sweetalert2';
import { HttpClient } from '@angular/common/http';

@Component({
  selector: 'app-exportador-flujos',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './exportador-flujos.html'
})
export class ExportadorFlujosComponent {
  cargando = false;
  listaFlujos: any[] = [];
  tipoSeleccionado: string = 'INBOUNDCALL';
  tiposDisponibles = ['INQUEUECALL', 'INBOUNDCALL', 'OUTBOUNDCALL', 'INQUEUEEMAIL', 'WORKFLOW'];

  constructor(private genesys: GenesysService, private http: HttpClient) {}

  resetUI() {
    this.listaFlujos = [];
    this.cargando = false;
  }

  async cargarListaFlujos() {
    this.cargando = true;
    try {
      const data = await firstValueFrom(this.genesys.listarFlujos());
      this.listaFlujos = data.entities.filter((f: any) => f.type === this.tipoSeleccionado);
      if (this.listaFlujos.length === 0) {
        Swal.fire('Info', 'No se encontraron flujos para este tipo.', 'info');
      }
    } catch (err) {
      Swal.fire('Error', 'No se pudieron cargar los flujos.', 'error');
    } finally {
      this.cargando = false;
    }
  }

  async procesarExportacion(flujosAProcesar: any[]) {
    Swal.fire({
      title: 'Exportando...',
      text: flujosAProcesar.length === 1 ? 'Preparando flujo...' : `Exportando ${flujosAProcesar.length} flujos. Por favor espera...`,
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading()
    });

    this.cargando = true;
    try {
      await firstValueFrom(this.http.post('http://localhost:3001/exportar-masivo', { flows: flujosAProcesar }));
      
      const response = await fetch('http://localhost:3001/api/descargar-flujos-zip');
      if (!response.ok) throw new Error('Error al generar el archivo ZIP');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = flujosAProcesar.length === 1 ? `${flujosAProcesar[0].name}.zip` : 'flujos_architect.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      Swal.fire('¡Éxito!', 'Archivo descargado correctamente.', 'success');
      this.resetUI();
    } catch (err) {
      Swal.fire('Error', 'Hubo un problema durante la exportación.', 'error');
      this.cargando = false;
    }
  }

  async descargarIndividual(flow: any) { await this.procesarExportacion([flow]); }
  async descargarTodo() { await this.procesarExportacion(this.listaFlujos); }

  triggerFileInput() { document.getElementById('fileInput')?.click(); }

  async onFileSelected(event: any) {
    const file: File = event.target.files[0];
    if (!file) return;

    const result = await Swal.fire({
      title: '¿Confirmar importación?',
      text: `Publicar flujo: ${file.name}`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, importar'
    });

    if (result.isConfirmed) { this.subirArchivo(file); }
  }

  async subirArchivo(file: File) {
    Swal.fire({ 
        title: 'Publicando en Genesys', 
        text: `Subiendo ${file.name}...`,
        allowOutsideClick: false, 
        didOpen: () => Swal.showLoading() 
    });

    this.cargando = true;
    const formData = new FormData();
    formData.append('file', file);

    try {
        await firstValueFrom(this.http.post('http://localhost:3001/importar-flujo', formData));
        Swal.fire('¡Éxito!', 'El flujo se ha publicado correctamente.', 'success');
        this.resetUI();
    } catch (err: any) {
        console.error('Error detallado:', err);
        const errorMsg = err.error?.details || 'Revisa la consola del servidor.';
        Swal.fire('Error', 'No se pudo publicar: ' + errorMsg, 'error');
        this.cargando = false;
    }
  }
}