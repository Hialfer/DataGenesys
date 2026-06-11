import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GenesysService } from '../../services/genesys';
import { firstValueFrom } from 'rxjs';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-reporte-operativo',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './reporte-operativo.html',
  styleUrls: ['./reporte-operativo.css']
})
export class ReporteOperativoComponent {
  datosOperativos: any[] = [];
  cargando = false;
  datosCargados = false;

  constructor(public genesysService: GenesysService) {}

  async generarReporte() {
    this.cargando = true;
    this.datosCargados = false;
    this.datosOperativos = [];

    try {
      // Obtenemos las colas a través de nuestro Proxy local
      const res = await firstValueFrom(this.genesysService.obtenerTodasLasColas());
      
      // El backend ya nos retorna el array directo (response.data.entities)
      const colas = Array.isArray(res) ? res : [];

      if (colas.length === 0) {
        Swal.fire('Información', 'No se encontraron colas activas para reportar.', 'info');
        return;
      }
      
      // Mapeamos los datos necesarios adaptando las propiedades de Genesys
      this.datosOperativos = colas.map((q: any) => ({
        id: q.id,
        nombre: q.name || 'Sin Nombre',
        division: q.division?.name || 'N/A',
        miembros: q.memberCount || 0,
        // Manejo seguro de la fecha por si no viene definida
        fechaModificacion: q.dateModified ? new Date(q.dateModified).toLocaleDateString() : 'N/A',
        // Validaciones booleanas de configuración de la cola
        configuracion: q.suppressInQueueCallRecording ? 'Sin Grabación' : 'Grabando',
        autoRespuesta: q.mediaSettings?.call?.enableAutoAnswer ? 'Activada' : 'Desactivada'
      }));
      
      this.datosCargados = true;
      Swal.fire('Éxito', 'Reporte operativo generado correctamente.', 'success');
    } catch (err) {
      console.error('Error al generar el reporte operativo a través del proxy:', err);
      Swal.fire('Error', 'No se pudo estructurar el reporte de las colas.', 'error');
    } finally {
      this.cargando = false;
    }
  }

  descargarCSV() {
    if (!this.datosCargados || this.datosOperativos.length === 0) {
      Swal.fire('Atención', 'Primero debes generar el reporte para poder exportarlo.', 'warning');
      return;
    }

    // 1. Definir cabeceras en formato CSV estándar
    const headers = ["Nombre", "Division", "Agentes", "Modificada", "AutoRespuesta", "Grabacion"];
    
    // 2. Convertir los renglones escapando caracteres especiales por seguridad en Excel
    const csvRows = this.datosOperativos.map(row => {
      const nombreEscapado = String(row.nombre).replace(/"/g, '""');
      const divisionEscapada = String(row.division).replace(/"/g, '""');
      return `"${nombreEscapado}","${divisionEscapada}",${row.miembros},"${row.fechaModificacion}","${row.autoRespuesta}","${row.configuracion}"`;
    });

    // 3. Unir todo con salto de línea estándar Unix/Windows (\n)
    const csvString = [headers.join(','), ...csvRows].join('\n');

    // 4. Crear el archivo dinámicamente y forzar la descarga en el navegador
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reporte_operativo_${new Date().toLocaleDateString().replace(/\//g, '-')}.csv`;
    
    document.body.appendChild(a);
    a.click();
    
    // Limpieza de memoria
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  }
}