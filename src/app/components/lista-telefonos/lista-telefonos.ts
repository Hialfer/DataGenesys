import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription, firstValueFrom } from 'rxjs';
import Swal from 'sweetalert2';
import { GenesysService } from '../../services/genesys';

@Component({
  selector: 'app-lista-telefonos',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './lista-telefonos.html',
  styleUrls: ['./lista-telefonos.css']
})
export class ListaTelefonosComponent {
  telefonos: any[] = [];
  cargando: boolean = false;
  private consultaTelefonosSubscription: Subscription | null = null;

  paginaActual: number = 1;
  itemsPorPagina: number = 25;

  constructor(public genesysService: GenesysService) {}
  
  // Agrega esto dentro de la clase ListaTelefonosComponent
get estaAutenticado(): boolean {
  return this.genesysService.isAutenticado();
}

  get telefonosPaginados() {
    const inicio = (this.paginaActual - 1) * this.itemsPorPagina;
    const fin = inicio + this.itemsPorPagina;
    return this.telefonos.slice(inicio, fin);
  }

  get totalPaginas() {
    return Math.ceil(this.telefonos.length / this.itemsPorPagina);
  }

  cambiarPagina(nuevaPagina: number) {
    if (nuevaPagina >= 1 && nuevaPagina <= this.totalPaginas) {
      this.paginaActual = nuevaPagina;
    }
  }

  consultar() {
    this.cargando = true;
    this.paginaActual = 1;
    this.consultaTelefonosSubscription = this.genesysService.obtenerTelefonosWebRTC().subscribe({
      next: (res) => {
        const estaciones = res.entities || [];
        this.telefonos = estaciones
          .filter((est: any) => est.type && est.type.toLowerCase().includes('webrtc'))
          .map((est: any) => ({
            id: est.id,
            name: est.name || est.extension || 'Sin nombre',
            assignedUser: this.getAssignedUserName(est),
            siteName: this.getSiteName(est),
            type: est.type || 'N/A',
            raw: est,
            resolvedAssignedUser: undefined,
            resolvedSiteName: undefined,
            userId: this.extractUserId(est),
            siteId: this.extractSiteId(est)
          }));

        this.resolveMissingPhoneDetails();
        this.cargando = false;
        this.consultaTelefonosSubscription = null;
      },
      error: (err) => {
        console.error(err);
        this.cargando = false;
        this.consultaTelefonosSubscription = null;
        Swal.fire({ icon: 'error', title: 'Error de teléfonos', text: 'Error al obtener las estaciones.' });
      }
    });
  }

  cancelarOClearTelefonos() {
    if (this.cargando) {
      this.consultaTelefonosSubscription?.unsubscribe();
      this.cargando = false;
      Swal.fire({ icon: 'info', title: 'Cancelado', text: 'Consulta de teléfonos cancelada.' });
      return;
    }

    if (this.telefonos.length > 0) {
      Swal.fire({
        title: '¿Limpiar resultados?',
        text: 'Esta acción eliminará todos los registros cargados de la tabla.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#3085d6',
        cancelButtonColor: '#d33',
        confirmButtonText: 'Sí, limpiar',
        cancelButtonText: 'Cancelar'
      }).then((result) => {
        if (result.isConfirmed) {
          this.telefonos = [];
          this.paginaActual = 1;
          Swal.fire('Limpiado', 'Los datos han sido eliminados correctamente.', 'success');
        }
      });
    }
  }

  private extractUserId(station: any): string | null {
    const user = station.user || station.owner;
    if (typeof user === 'string' && user.trim()) return user;
    if (typeof user === 'object' && user) return user.id || user.userId || user.ownerId || null;
    return station.userId || station.ownerId || station.webRtcUserId || null;
  }

  private extractSiteId(station: any): string | null {
    // Si el sitio viene como objeto, tratamos de sacar el ID
    if (station.site && typeof station.site === 'object') {
      return station.site.id || station.site.siteId || null;
    }
    // Si viene como ID directo
    if (station.siteId) return station.siteId;
    
    // Si viene dentro de location
    if (station.location?.site?.id) return station.location.site.id;
    
    return null;
  }

  private getAssignedUserName(station: any): string {
    const user = station.user || station.owner;
    return (user && typeof user === 'object') ? (user.name || user.displayName || 'Sin asignar') : 'Sin asignar';
  }

  // MODIFICADO: Ahora intentamos extraer el nombre desde el primer momento
  private getSiteName(station: any): string {
    // Intentamos extraer el nombre de todas las rutas posibles que Genesys usa
    const name = station.site?.name || 
                 station.site?.siteName || 
                 station.location?.site?.name || 
                 station.siteName || 
                 station.site_name;
                 
    return name || 'N/A';
  }

  // 2. Mejora la resolución con logs para ver qué llega
  private async resolveMissingPhoneDetails(): Promise<void> {
    const requests = this.telefonos.map(async (telefono) => {
      // Resolución de Usuario
      if (telefono.userId && !telefono.resolvedAssignedUser) {
        const user: any = await firstValueFrom(this.genesysService.getUserById(telefono.userId)).catch(() => null);
        telefono.resolvedAssignedUser = user?.name || user?.displayName || 'Sin asignar / Compartido';
      }

      // Resolución de Sitio
      if (telefono.siteId && (telefono.siteName === 'N/A' || !telefono.resolvedSiteName)) {
        try {
          const site: any = await firstValueFrom(this.genesysService.getSiteById(telefono.siteId));
          // Aquí puedes ver en consola qué estructura tiene el objeto 'site' real
          console.log('Estructura del sitio recibida:', site);
          
          telefono.resolvedSiteName = site?.name || site?.siteName || site?.description || 'N/A';
        } catch (e) {
          console.warn('Error resolviendo siteId:', telefono.siteId, e);
          telefono.resolvedSiteName = 'No encontrado';
        }
      }
    });
    await Promise.all(requests);
    this.telefonos = [...this.telefonos];
  }

  descargarCSV() {
    let csv = 'Nombre del Telefono,Pertenece A (Usuario),Site\n';
    this.telefonos.forEach(est => {
      csv += `"${String(est.name || 'Sin nombre').replace(/"/g, '""')}","${String(est.resolvedAssignedUser || est.assignedUser || 'Sin asignar / Compartido').replace(/"/g, '""')}","${String(est.resolvedSiteName || est.siteName || 'N/A').replace(/"/g, '""')}"\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'telefonos_webrtc.csv';
    link.click();
  }
}