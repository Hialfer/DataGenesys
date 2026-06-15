import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GenesysService } from '../../services/genesys';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-facturacion-licencias',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './facturacion-licencias.html',
  styleUrls: ['./facturacion-licencias.css']
})
export class FacturacionLicenciasComponent implements OnInit {
  startDate: string = '';
  endDate: string = '';
  facturacionData: any = null;
  loading: boolean = false;
  error: string | null = null;
  private sub: Subscription | null = null;

  constructor(private genesysService: GenesysService) {}

  ngOnInit() {
    // Inicializar fechas (por ejemplo, últimos 30 días)
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 30);
    
    this.endDate = end.toISOString().split('T')[0];
    this.startDate = start.toISOString().split('T')[0];
  }

  consultarFacturacion() {
    if (!this.startDate || !this.endDate) {
      this.error = 'Por favor selecciona la fecha de inicio y fin.';
      return;
    }
    
    // Convertir a ISO-8601 strings para genesys
    const startIso = new Date(this.startDate).toISOString();
    const endIso = new Date(this.endDate);
    endIso.setHours(23, 59, 59, 999);
    const endIsoStr = endIso.toISOString();

    this.loading = true;
    this.error = null;
    this.facturacionData = null;

    this.sub = this.genesysService.obtenerFacturacionLicencias(startIso, endIsoStr).subscribe({
      next: (data) => {
        this.facturacionData = data;
        this.loading = false;
      },
      error: (err) => {
        console.error('Error obteniendo facturación', err);
        this.error = 'Ocurrió un error al consultar los datos. ' + (err.error?.message || err.message);
        this.loading = false;
      }
    });
  }

  descargarCSV() {
    if (!this.facturacionData || !this.facturacionData.usages) return;

    // Encabezados del CSV
    let csvContent = 'Tipo de Licencia,Usuario/Recurso,Fecha de Uso\n';

    // Recorrer las licencias y sus recursos asociados
    this.facturacionData.usages.forEach((usage: any) => {
      const licenseName = `"${(usage.name || '').replace(/"/g, '""')}"`;
      
      if (usage.resources && usage.resources.length > 0) {
        usage.resources.forEach((resource: any) => {
          const resourceName = `"${(resource.name || '').replace(/"/g, '""')}"`;
          const date = `"${resource.date || ''}"`;
          csvContent += `${licenseName},${resourceName},${date}\n`;
        });
      } else {
        // En caso de que no tenga recursos detallados (solo conteo general)
        csvContent += `${licenseName},"N/A","N/A"\n`;
      }
    });

    // Agregar BOM para que Excel reconozca correctamente los caracteres especiales y tildes (UTF-8)
    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `reporte_facturacion_${this.startDate}_al_${this.endDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  ngOnDestroy() {
    if (this.sub) {
      this.sub.unsubscribe();
    }
  }
}
