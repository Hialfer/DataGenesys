import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription, firstValueFrom } from 'rxjs';
import Swal from 'sweetalert2';
import { GenesysService } from '../../services/genesys';

@Component({
  selector: 'app-lista-telefonos',
  standalone: true, // 👈 Clave para quitar el error NG2012
  imports: [CommonModule],
  templateUrl: './lista-telefonos.html', // 👈 Apunta al archivo corto real .html
  styleUrls: ['./lista-telefonos.css']    // 👈 Apunta al archivo corto real .css
})
export class ListaTelefonosComponent {
  telefonos: any[] = [];
  cargando: boolean = false;
  private consultaTelefonosSubscription: Subscription | null = null;

  constructor(public genesysService: GenesysService) {}

  consultar() {
    this.cargando = true;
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
        Swal.fire({
          icon: 'error',
          title: 'Error de teléfonos',
          text: 'Error al obtener las estaciones.'
        });
      }
    });
  }

  cancelarOClearTelefonos() {
    if (this.cargando) {
      this.consultaTelefonosSubscription?.unsubscribe();
      this.consultaTelefonosSubscription = null;
      this.cargando = false;
      Swal.fire({
        icon: 'info',
        title: 'Cancelado',
        text: 'Consulta de teléfonos cancelada.'
      });
      return;
    }

    if (this.telefonos.length) {
      this.telefonos = [];
      Swal.fire({
        icon: 'success',
        title: 'Limpieza completada',
        text: 'Vista de teléfonos limpiada.'
      });
    }
  }

  private extractUserId(station: any): string | null {
    const user = station.user || station.owner;
    if (typeof user === 'string' && user.trim()) {
      return user;
    }

    if (typeof user === 'object' && user) {
      return user.id || user.userId || user.ownerId || null;
    }

    return station.userId || station.ownerId || null;
  }

  private extractSiteId(station: any): string | null {
    if (station.site && typeof station.site === 'object') {
      return station.site.id || station.site.siteId || null;
    }
    return station.siteId || null;
  }

  private getAssignedUserName(station: any): string {
    const user = station.user || station.owner;

    if (user && typeof user === 'object') {
      const nameParts = [
        user.name,
        user.displayName,
        user.email,
        user.loginName,
        user.id
      ].filter(Boolean);

      if (nameParts.length) {
        return String(nameParts[0]);
      }
    }

    if (typeof user === 'string' && user.trim()) {
      return 'Resolviendo usuario...';
    }

    const userId = this.extractUserId(station);
    return userId ? 'Resolviendo usuario...' : 'Sin asignar / Compartido';
  }

  private getSiteName(station: any): string {
    if (station.site && typeof station.site === 'object') {
      const siteName = station.site.name || station.site.displayName || station.site.siteName || station.site.site_name;
      if (siteName) {
        return siteName;
      }
    }

    const siteId = this.extractSiteId(station);
    return siteId ? 'Resolviendo site...' : 'N/A';
  }

  private async resolveMissingPhoneDetails(): Promise<void> {
    for (const telefono of this.telefonos) {
      const raw = telefono.raw;
      const missingUser = telefono.assignedUser && /^[0-9a-fA-F-]{36}$/.test(telefono.assignedUser);
      const missingSite = telefono.siteName === 'N/A' && (raw.siteId || raw.site?.id);

      if (missingUser) {
        const userId = telefono.userId;
        if (userId) {
          try {
            const user: any = await firstValueFrom(this.genesysService.getUserById(userId));
            telefono.resolvedAssignedUser = user?.name || user?.displayName || user?.email || user?.loginName || user?.id || userId;
          } catch (e) {
            console.warn('No se pudo resolver usuario', userId, e);
            telefono.resolvedAssignedUser = userId;
          }
        }
      }

      if (missingSite) {
        const siteId = telefono.siteId;
        if (siteId) {
          try {
            const site: any = await firstValueFrom(this.genesysService.getSiteById(siteId));
            telefono.resolvedSiteName = site?.name || site?.displayName || site?.id || siteId;
          } catch (e) {
            console.warn('No se pudo resolver site', siteId, e);
            telefono.resolvedSiteName = siteId;
          }
        }
      }
    }
  }

  descargarCSV() {
    let csv = 'Nombre del Telefono,Pertenece A (Usuario),Site\n';
    this.telefonos.forEach(est => {
      const name = `"${String(est.name || 'Sin nombre').replace(/"/g, '""')}"`;
      const usuario = String(est.resolvedAssignedUser || est.assignedUser || 'Sin asignar / Compartido').replace(/"/g, '""');
      const userLimpio = `"${usuario}"`;
      const site = String(est.resolvedSiteName || est.siteName || 'N/A').replace(/"/g, '""');
      const siteLimpio = `"${site}"`;

      csv += `${name},${userLimpio},${siteLimpio}\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'telefonos_webrtc.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}