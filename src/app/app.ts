import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { AutenticacionComponent } from './components/autenticacion/autenticacion';
import { ListaColasComponent } from './components/lista-colas/lista-colas';
import { ListaTelefonosComponent } from './components/lista-telefonos/lista-telefonos';
import { AsignacionCodigosComponent } from './components/asignacion-codigos/asignacion-codigos';
import { CreacionUsuariosComponent } from './components/creacion-usuarios/creacion-usuarios';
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
    CreacionUsuariosComponent
  ],
  templateUrl: './app.html', // 👈 Verifica que apunte al archivo html donde están las etiquetas
  styleUrls: ['./app.css']
})
export class AppComponent {
  title = 'DataGenesys';
  selectedProcess: 'colas' | 'telefonos' | 'asignacion' | 'usuarios' | null = null;

  constructor(public genesysService: GenesysService) {}

  get canSelectColas(): boolean {
    return this.genesysService.isAutenticado();
  }

  get canSelectTelefonos(): boolean {
    return this.genesysService.isAutenticado();
  }

  selectProcess(process: 'colas' | 'telefonos' | 'asignacion' | 'usuarios'): void {
    if (process === 'colas' && !this.canSelectColas) {
      return;
    }

    if ((process === 'telefonos' || process === 'asignacion' || process === 'usuarios') && !this.canSelectTelefonos) {
      return;
    }

    this.selectedProcess = process;
  }
}
