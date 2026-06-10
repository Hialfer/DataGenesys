import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GenesysService } from '../../services/genesys';
import { firstValueFrom } from 'rxjs';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-reporte-operativo',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './reporte-operativo.html', // Asegúrate de que el archivo se llame así
  styleUrls: ['./reporte-operativo.css']   // Asegúrate de que el archivo se llame así
})
export class ReporteOperativoComponent { // Nombre de clase actualizado
  datosOperativos: any[] = [];
  cargando = false;
  datosCargados = false;

  constructor(public genesysService: GenesysService) {}

  async generarReporte() {
  this.cargando = true;
  try {
    // Obtenemos las colas
    const res = await firstValueFrom(this.genesysService.obtenerTodasLasColas());
    
    // Mapeamos el objeto completo para acceder a cualquier propiedad
    this.datosOperativos = res.map((q: any) => ({
      id: q.id,
      nombre: q.name,
      division: q.division?.name || 'N/A',
      miembros: q.memberCount || 0,
      // Usamos dateModified para el "estado" de actividad reciente
      fechaModificacion: new Date(q.dateModified).toLocaleDateString(),
      // Si la cola tiene grabación suprimida o auto-respuesta, lo marcamos
      configuracion: q.suppressInQueueCallRecording ? 'Sin Grabación' : 'Grabando',
      autoRespuesta: q.mediaSettings?.call?.enableAutoAnswer ? 'Activada' : 'Desactivada'
    }));
    
    this.datosCargados = true;
  } catch (err) {
    console.error(err);
    Swal.fire('Error', 'No se pudieron obtener las colas.', 'error');
  } finally {
    this.cargando = false;
  }
}

  descargarCSV() {
  if (!this.datosCargados || this.datosOperativos.length === 0) return;

  // 1. Definir cabeceras
  const headers = ["Nombre", "Division", "Agentes", "Modificada", "AutoRespuesta", "Grabacion"];
  
  // 2. Convertir datos a formato CSV
  const csvRows = this.datosOperativos.map(row => 
    [row.nombre, row.division, row.miembros, row.fechaModificacion, row.autoRespuesta, row.configuracion].join(',')
  );

  // 3. Unir todo con salto de línea
  const csvString = [headers.join(','), ...csvRows].join('\n');

  // 4. Crear el Blob y forzar la descarga
  const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `reporte_operativo_${new Date().toLocaleDateString()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
}
}