import { Component, OnInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { GenesysService } from '../../services/genesys';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-autenticacion',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './autenticacion.html',
  styleUrls: ['./autenticacion.css']
})
export class AutenticacionComponent implements OnInit {
  @ViewChild('fileInput') fileInput!: ElementRef;
  orgSeleccionada: any = { nombre: '', clientId: '', clientSecret: '', region: '' };
  cargando: boolean = false;
  conectado: boolean = false;

  constructor(private genesys: GenesysService, private http: HttpClient) {}

  ngOnInit() {
    const sesion = localStorage.getItem('genesys_session');
    if (sesion) {
      const data = JSON.parse(sesion);
      this.orgSeleccionada = data;
      this.conectado = true;
      this.genesys.setSession(data.token, data.region);
    }
  }

  ejecutarProceso(proceso: string) {
    if (!this.conectado) {
      Swal.fire('Atención', 'Primero debes conectarte a Genesys Cloud.', 'warning');
      return;
    }
    console.log('Proceso solicitado:', proceso);
  }

  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e: any) => this.parseTextConfig(e.target.result);
    reader.readAsText(file);
  }

  private parseTextConfig(text: string) {
    const config: any = {};
    text.split('\n').forEach(line => {
      const [key, ...val] = line.split('=');
      if (key) config[key.trim()] = val.join('=').trim();
    });

    if (config.clientId && config.clientSecret && config.region) {
      this.orgSeleccionada.nombre = config.nombre || 'Organización';
      this.orgSeleccionada.clientId = config.clientId;
      this.orgSeleccionada.clientSecret = config.clientSecret;
      this.orgSeleccionada.region = config.region;
      this.intentarAutenticacionAutomatica();
    } else {
      Swal.fire('Error', 'El archivo debe incluir clientId, clientSecret y region.', 'error');
    }
  }

  private intentarAutenticacionAutomatica() {
  this.cargando = true;

  // Llamada a TU backend en lugar de a Genesys directamente
  this.http.post('http://localhost:3001/api/autenticar', {
    clientId: this.orgSeleccionada.clientId,
    clientSecret: this.orgSeleccionada.clientSecret,
    region: this.orgSeleccionada.region
  }).subscribe({
    next: (res: any) => {
      this.cargando = false;
      this.conectado = true;
      localStorage.setItem('genesys_session', JSON.stringify({ ...this.orgSeleccionada, token: res.access_token }));
      this.genesys.setSession(res.access_token, this.orgSeleccionada.region); 
      Swal.fire('¡Conectado!', `Región: ${this.orgSeleccionada.region}`, 'success');
    },
    error: (err) => {
      this.cargando = false;
      console.error('Error de autenticación:', err);
      Swal.fire('Error', 'No se pudo conectar. Verifica credenciales.', 'error');
    }
  });
}

  cerrarSesion() {
    localStorage.removeItem('genesys_session');
    this.genesys.setSession('', '');
    this.conectado = false;
    this.orgSeleccionada = { nombre: '', clientId: '', clientSecret: '', region: '' };
    if (this.fileInput) this.fileInput.nativeElement.value = '';
    Swal.fire('Sesión cerrada', 'El sistema ha sido reiniciado.', 'info');
  }

  descargarPlantilla() {
  const instrucciones = `# =========================================================================
# INSTRUCCIONES DE CONFIGURACIÓN DE GENESYS CLOUD
# =========================================================================
# 1. Acceda a su cuenta de Genesys Cloud como Administrador.
# 2. Vaya a: Admin > Integrations > OAuth.
# 3. Cree un nuevo cliente o utilice uno existente:
#    - "Grant Type": Debe seleccionar "Client Credentials".
#    - "Roles": Asegúrese de asignar los permisos necesarios.
# 4. Copie el "Client ID" y el "Client Secret" en los campos de abajo.
# 5. La región coloca la que cooresponda a tu Organización, ejemplo:mypurecloud.com.
# 6. Guarde el archivo y cárguelo en la aplicación.
# =========================================================================

nombre=Mi Organización
clientId=YOUR_CLIENT
clientSecret=YOUR_SECRET
region=your_region`;

  const blob = new Blob([instrucciones], { type: 'text/plain' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'configuracion_genesys.txt';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
}
}