import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import Swal from 'sweetalert2';
import { GenesysService } from '../../services/genesys';
import { ORGANIZACIONES, Organizacion } from '../../config/organizaciones';

@Component({
  selector: 'app-autenticacion',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './autenticacion.html',
  styleUrls: ['./autenticacion.css']
})
export class AutenticacionComponent {
  listaOrganizaciones = ORGANIZACIONES; // Trae la lista completa del archivo config
  orgSeleccionada: Organizacion | null = null;
  selectedRegionLabel: string | null = null;
  selectedHost: string | null = null;
  
  cargando: boolean = false;
  tokenGenerado: boolean = false;
  debugMessages: string[] = [];

  constructor(private genesysService: GenesysService) {}

  private addDebugMessage(message: string): void {
    this.debugMessages.push(message);
    console.log(message);
  }

  private labelForHost(host: string): string {
    switch (host) {
      case 'login.mypurecloud.com':
        return 'US East (Virginia)';
      case 'login.usw2.purecloud.com':
        return 'US West (Oregon)';
      case 'login.mypurecloud.de':
        return 'EU (Frankfurt)';
      default:
        return host;
    }
  }

  private hostForRegion(region: string | undefined): string | null {
    if (!region) {
      return null;
    }

    switch (region) {
      case 'US East (Virginia)':
        return 'login.mypurecloud.com';
      case 'US West (Oregon)':
        return 'login.usw2.purecloud.com';
      case 'EU (Frankfurt)':
        return 'login.mypurecloud.de';
      default:
        return null;
    }
  }

  onOrganizacionChange(): void {
    if (!this.orgSeleccionada) {
      this.selectedRegionLabel = null;
      this.selectedHost = null;
      return;
    }

    this.selectedRegionLabel = this.orgSeleccionada.region ?? (this.orgSeleccionada.host ? this.labelForHost(this.orgSeleccionada.host) : null);
    this.selectedHost = this.orgSeleccionada.host ?? this.hostForRegion(this.orgSeleccionada.region ?? undefined);
  }

  conectar() {
    if (!this.orgSeleccionada) {
      Swal.fire({
        icon: 'warning',
        title: 'Falta organización',
        text: 'Por favor selecciona una organización.'
      });
      return;
    }

    if (!this.selectedHost) {
      Swal.fire({
        icon: 'warning',
        title: 'Host no determinado',
        text: 'No se pudo determinar la región/host para esta organización. Revisa la configuración.'
      });
      return;
    }

    this.cargando = true;
    const requestedHost = this.selectedHost;

    this.addDebugMessage(`Autenticacion: enviar token request host=${requestedHost} org=${this.orgSeleccionada.nombre}`);
    this.addDebugMessage(`ClientId=${this.orgSeleccionada.clientId}`);

    this.genesysService.solicitarTokenDinamico(
      requestedHost,
      this.orgSeleccionada
    ).subscribe({
      next: (res) => {
        this.genesysService.setAuthData(res.access_token, requestedHost);
        this.tokenGenerado = true;
        this.cargando = false;
      },
      error: (err) => {
        const details = `Error al obtener token: status=${err.status ?? 'N/A'} message=${err.message ?? 'N/A'} body=${JSON.stringify(err.error ?? err)}`;
        console.error(details, err);
        this.addDebugMessage(details);
        Swal.fire({
          icon: 'error',
          title: 'Error de autenticación',
          text: 'Revisa la consola y el área de depuración.'
        });
        this.cargando = false;
      }
    });
  }
}