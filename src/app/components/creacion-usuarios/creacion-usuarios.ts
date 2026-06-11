import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import * as XLSX from 'xlsx';
import { GenesysService } from '../../services/genesys';

interface BulkUserItem {
  name: string;
  email: string;
  mirrorName: string;
  mirrorEmail: string;
  row: number;
  status?: string;
  error?: string;
}

@Component({
  selector: 'app-creacion-usuarios',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './creacion-usuarios.html',
  styleUrls: ['./creacion-usuarios.css']
})
export class CreacionUsuariosComponent {
  name = '';
  email = '';
  mirrorName = '';
  mirrorEmail = '';
  creando = false;
  mensaje: string | null = null;

  bulkFileName: string | null = null;
  bulkItems: BulkUserItem[] = [];
  creandoMasivo = false;
  bulkMensaje: string | null = null;

  constructor(public genesysService: GenesysService) {}

  async crearIndividual() {
    if (!this.name || !this.email || !this.mirrorName || !this.mirrorEmail) {
      this.mensaje = 'Completa nombre y correo para el usuario y su espejo.';
      return;
    }

    this.creando = true;
    this.mensaje = null;

    try {
      // 1. Crear el usuario espejo en Genesys Cloud pasando por el Proxy
      const mirror = await firstValueFrom(this.genesysService.createUser(this.mirrorName, this.mirrorEmail));
      
      // 2. Crear el usuario objetivo principal pasando por el Proxy
      const user = await firstValueFrom(this.genesysService.createUser(this.name, this.email));
      
      // 3. Ejecutar la clonación masiva de perfiles en el backend
      await firstValueFrom(this.genesysService.copyPermissionsFromMirror(mirror.id, user.id));
      
      this.mensaje = `Usuario '${this.name}' creado correctamente junto con el espejo '${this.mirrorName}' y sus respectivos permisos.`;
      
      // Limpieza de campos de control individuales
      this.name = '';
      this.email = '';
      this.mirrorName = '';
      this.mirrorEmail = '';
    } catch (error: any) {
      console.error(error);
      this.mensaje = error?.error?.message || error?.message || 'Error al crear usuarios a través del servidor.';
    } finally {
      this.creando = false;
    }
  }

  onBulkFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.loadBulkFile(file);
    }
  }

  loadBulkFile(file: File) {
    this.bulkFileName = file.name;
    this.bulkItems = [];
    this.bulkMensaje = null;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        let workbook: XLSX.WorkBook;
        const filename = file.name.toLowerCase();
        if (filename.endsWith('.csv')) {
          const csvText = reader.result as string;
          workbook = XLSX.read(csvText, { type: 'string' });
        } else {
          const arrayBuffer = reader.result as ArrayBuffer;
          workbook = XLSX.read(arrayBuffer, { type: 'array' });
        }

        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows: any[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });
        this.parseBulkRows(rows);
      } catch (err) {
        console.error(err);
        this.bulkMensaje = 'Error al leer el archivo de datos. Asegúrate de usar un .xlsx, .xls o .csv válido.';
      }
    };

    if (file.name.toLowerCase().endsWith('.csv')) {
      reader.readAsText(file);
    } else {
      reader.readAsArrayBuffer(file);
    }
  }

  parseBulkRows(rows: any[]) {
    if (!rows.length) {
      this.bulkMensaje = 'El archivo no contiene filas válidas.';
      return;
    }

    this.bulkItems = rows.map((row, index) => ({
      name: this.getValue(row, ['name', 'nombre', 'fullname', 'displayname']),
      email: this.getValue(row, ['email', 'correo', 'emailaddress']),
      mirrorName: this.getValue(row, ['mirrorname', 'espejoname', 'nombreespejo', 'mirror_name']),
      mirrorEmail: this.getValue(row, ['mirroremaiL', 'correoespejo', 'mirror_email']),
      row: index + 1,
      status: '',
      error: ''
    }));

    this.bulkItems = this.bulkItems.filter(item => item.name || item.email || item.mirrorName || item.mirrorEmail);

    if (!this.bulkItems.length) {
      this.bulkMensaje = 'No se detectaron columnas legibles estructuradas en el archivo cargado.';
      return;
    }

    this.bulkMensaje = 'Archivo de usuarios cargado correctamente. Revisa el listado antes de procesar.';
  }

  getValue(row: any, candidates: string[]): string {
    for (const key of Object.keys(row)) {
      const normalized = key.toString().trim().toLowerCase();
      if (candidates.includes(normalized)) {
        return String(row[key]).trim();
      }
    }
    return '';
  }

  async crearMasivo() {
    if (!this.bulkItems.length) {
      this.bulkMensaje = 'Carga un archivo compatible con usuarios estructurados antes de iniciar.';
      return;
    }

    this.creandoMasivo = true;
    this.bulkMensaje = null;

    for (const item of this.bulkItems) {
      item.status = 'Procesando...';
      item.error = '';

      if (!item.name || !item.email || !item.mirrorName || !item.mirrorEmail) {
        item.status = 'Error';
        item.error = 'Campos estructurales obligatorios ausentes en la fila.';
        continue;
      }

      try {
        // 1. Crear espejo a través del proxy
        const mirror = await firstValueFrom(this.genesysService.createUser(item.mirrorName, item.mirrorEmail));
        
        // 2. Crear usuario principal a través del proxy
        const user = await firstValueFrom(this.genesysService.createUser(item.name, item.email));
        
        // 3. Ejecutar clonación en lote en el servidor Node.js
        await firstValueFrom(this.genesysService.copyPermissionsFromMirror(mirror.id, user.id));
        
        item.status = 'Creado';
      } catch (err: any) {
        console.error(err);
        item.status = 'Error';
        // Extrae el mensaje de error nativo arrojado por el proxy o la API de Genesys
        item.error = err?.error?.message || err?.message || 'Fallo de procesamiento proxy';
      }
    }

    this.creandoMasivo = false;
    this.bulkMensaje = 'Proceso de aprovisionamiento masivo completado. Evalúa las celdas de respuesta.';
  }
}