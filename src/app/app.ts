import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { AutenticacionComponent } from './components/autenticacion/autenticacion';
import { ListaColasComponent } from './components/lista-colas/lista-colas';
import { ListaTelefonosComponent } from './components/lista-telefonos/lista-telefonos';
import { AsignacionCodigosComponent } from './components/asignacion-codigos/asignacion-codigos';
import { CreacionUsuariosComponent } from './components/creacion-usuarios/creacion-usuarios';
import { InteractionTerminatorComponent } from './components/interaction-terminator/interaction-terminator';
import { ReporteOperativoComponent } from './components/reporte-operativo/reporte-operativo';
import { ExportadorFlujosComponent } from './components/exportador-flujos/exportador-flujos';
import { FacturacionLicenciasComponent } from './components/facturacion-licencias/facturacion-licencias';
import { GenesysService } from './services/genesys';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    AutenticacionComponent,
    ListaColasComponent,
    ListaTelefonosComponent,
    AsignacionCodigosComponent,
    CreacionUsuariosComponent,
    InteractionTerminatorComponent,
    ReporteOperativoComponent,
    ExportadorFlujosComponent,
    FacturacionLicenciasComponent
  ],
  templateUrl: './app.html',
  styleUrls: ['./app.css']
})
export class AppComponent implements OnInit {
  title = 'DataGenesys';
  isAutenticado: boolean = false;
  // Cambia la línea de definición de selectedProcess por esta:
selectedProcess: 'colas' | 'telefonos' | 'asignacion' | 'usuarios' | 'terminator' | 'calidad' | 'flujos' | 'facturacion' | null = null;
  
  currentDate = new Date().toLocaleDateString('es-CO', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  constructor(public genesysService: GenesysService) {}

  ngOnInit() {
    // Suscripción reactiva al estado del servicio
    this.genesysService.authStatus$.subscribe((status: boolean) => {
      this.isAutenticado = status;
      if (!status) {
        this.selectedProcess = null;
      }
    });
  }

  // Método centralizado para seleccionar procesos
  selectProcess(process: 'colas' | 'telefonos' | 'asignacion' | 'usuarios' | 'terminator' | 'calidad'| 'flujos' | 'facturacion'): void {
    if (this.isAutenticado) {
      this.selectedProcess = process;
    }
  }

  // Getters para compatibilidad con el HTML (evitan errores de compilación)
  get canSelectColas(): boolean {
    return this.isAutenticado;
  }

  get canSelectTelefonos(): boolean {
    return this.isAutenticado;
  }
}