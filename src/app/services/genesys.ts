import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { forkJoin, Observable, of } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { Organizacion } from '../config/organizaciones';

@Injectable({
  providedIn: 'root'
})
export class GenesysService {
  private token: string = '';
  private selectedHost: string = '';

  constructor(private http: HttpClient) {}

  private normalizeHost(host: string): string {
    const cleanHost = host.replace(/^https?:\/\//, '').replace(/\/$/, '');
    return cleanHost.startsWith('api.') ? cleanHost.replace(/^api\./, 'login.') : cleanHost;
  }

  setAuthData(token: string, host: string): void {
    this.token = token;
    this.selectedHost = this.normalizeHost(host);
  }

  isAutenticado(): boolean {
    return this.token !== '';
  }

  /**
   * Generación dinámica del token buscando en organizaciones.ts
   */
  solicitarTokenDinamico(host: string, org: Organizacion): Observable<any> {
    const effectiveHost = this.normalizeHost(host);
    return this.solicitarToken(effectiveHost, org.clientId, org.clientSecret);
  }

  /**
   * Método que realiza la petición real a Genesys
   */
  solicitarToken(host: string, clientId: string, clientSecret: string): Observable<any> {
  // 1. Aseguramos forzosamente que el host sea el de login
  const cleanHost = host.replace(/^https?:\/\//, '').replace(/\/$/, '').replace('api.', 'login.');
  const url = `https://${cleanHost}/oauth/token`;

  // 2. Usamos un string plano en lugar de URLSearchParams para evitar problemas de compatibilidad
  const bodyString = 'grant_type=client_credentials';

  // 3. Header estricto
  const authHeader = btoa(`${clientId}:${clientSecret}`);
  const headers = new HttpHeaders({
    'Authorization': `Basic ${authHeader}`,
    'Content-Type': 'application/x-www-form-urlencoded'
  });

  return this.http.post(url, bodyString, { headers });
}

  obtenerColas(): Observable<any> {
    const baseUrl = this.selectedHost.replace('login.', 'api.');
    const url = `https://${baseUrl}/api/v2/routing/queues?pageSize=100`;
    
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${this.token}`,
      'Content-Type': 'application/json'
    });

    return this.http.get(url, { headers });
  }

  obtenerTelefonosWebRTC(): Observable<any> {
    const baseUrl = this.selectedHost.replace('login.', 'api.');
    const url = `https://${baseUrl}/api/v2/stations?pageSize=100&expand=site,user`;
    
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${this.token}`,
      'Content-Type': 'application/json'
    });

    return this.http.get(url, { headers });
  }

  asignarCodigoDeConclusionACola(queueId: string, wrapUpCodeId: string): Observable<any> {
    const baseUrl = this.selectedHost.replace('login.', 'api.');
    const url = `https://${baseUrl}/api/v2/routing/queues/${queueId}`;
    const body = {
      wrapUpCodes: [
        { id: wrapUpCodeId }
      ]
    };
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${this.token}`,
      'Content-Type': 'application/json'
    });

    return this.http.patch(url, body, { headers });
  }

  createUser(name: string, email: string): Observable<any> {
    const baseUrl = this.selectedHost.replace('login.', 'api.');
    const url = `https://${baseUrl}/api/v2/users`;
    const body = {
      name,
      email,
      state: 'active'
    };
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${this.token}`,
      'Content-Type': 'application/json'
    });

    return this.http.post(url, body, { headers });
  }

  findUserByEmail(email: string): Observable<any> {
    const baseUrl = this.selectedHost.replace('login.', 'api.');
    const url = `https://${baseUrl}/api/v2/users?email=${encodeURIComponent(email)}`;
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${this.token}`,
      'Content-Type': 'application/json'
    });

    return this.http.get(url, { headers });
  }

  getUserById(userId: string): Observable<any> {
    const baseUrl = this.selectedHost.replace('login.', 'api.');
    const url = `https://${baseUrl}/api/v2/users/${encodeURIComponent(userId)}`;
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${this.token}`,
      'Content-Type': 'application/json'
    });

    return this.http.get(url, { headers });
  }

  getSiteById(siteId: string): Observable<any> {
    const baseUrl = this.selectedHost.replace('login.', 'api.');
    const url = `https://${baseUrl}/api/v2/locations/sites/${encodeURIComponent(siteId)}`;
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${this.token}`,
      'Content-Type': 'application/json'
    });

    return this.http.get(url, { headers });
  }

  getUserRoles(userId: string): Observable<any> {
    const baseUrl = this.selectedHost.replace('login.', 'api.');
    const url = `https://${baseUrl}/api/v2/users/${userId}/roles`;
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${this.token}`,
      'Content-Type': 'application/json'
    });

    return this.http.get(url, { headers });
  }

  assignRolesToUser(userId: string, roleIds: string[]): Observable<any> {
    const baseUrl = this.selectedHost.replace('login.', 'api.');
    const url = `https://${baseUrl}/api/v2/users/${userId}`;
    const body = {
      roles: roleIds.map(id => ({ id }))
    };
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${this.token}`,
      'Content-Type': 'application/json'
    });

    return this.http.patch(url, body, { headers });
  }

  getUserGroups(userId: string): Observable<any> {
    const baseUrl = this.selectedHost.replace('login.', 'api.');
    const url = `https://${baseUrl}/api/v2/groups?memberId=${encodeURIComponent(userId)}`;
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${this.token}`,
      'Content-Type': 'application/json'
    });

    return this.http.get(url, { headers });
  }

  addUserToGroup(groupId: string, userId: string): Observable<any> {
    const baseUrl = this.selectedHost.replace('login.', 'api.');
    const url = `https://${baseUrl}/api/v2/groups/${groupId}/members`;
    const body = {
      member: {
        id: userId,
        type: 'USER'
      }
    };
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${this.token}`,
      'Content-Type': 'application/json'
    });

    return this.http.post(url, body, { headers });
  }

  getUserQueues(userId: string): Observable<any> {
    const baseUrl = this.selectedHost.replace('login.', 'api.');
    const url = `https://${baseUrl}/api/v2/routing/queues?memberId=${encodeURIComponent(userId)}&pageSize=100`;
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${this.token}`,
      'Content-Type': 'application/json'
    });

    return this.http.get(url, { headers });
  }

  addUserToQueue(queueId: string, userId: string): Observable<any> {
    const baseUrl = this.selectedHost.replace('login.', 'api.');
    const url = `https://${baseUrl}/api/v2/routing/queues/${queueId}/members`;
    const body = {
      member: {
        id: userId,
        type: 'USER'
      }
    };
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${this.token}`,
      'Content-Type': 'application/json'
    });

    return this.http.post(url, body, { headers });
  }

  copyPermissionsFromMirror(mirrorUserId: string, targetUserId: string): Observable<any> {
    return forkJoin({
      roles: this.getUserRoles(mirrorUserId),
      groups: this.getUserGroups(mirrorUserId),
      queues: this.getUserQueues(mirrorUserId)
    }).pipe(
      switchMap((result) => {
        const roleIds: string[] = (result.roles?.entities || []).map((role: any) => role.id).filter((id: any) => !!id);
        const groupIds: string[] = (result.groups?.entities || []).map((group: any) => group.id).filter((id: any) => !!id);
        const queueIds: string[] = (result.queues?.entities || []).map((queue: any) => queue.id).filter((id: any) => !!id);

        const tasks = [] as Observable<any>[];

        if (roleIds.length) {
          tasks.push(this.assignRolesToUser(targetUserId, roleIds));
        }

        if (groupIds.length) {
          tasks.push(forkJoin(groupIds.map(groupId => this.addUserToGroup(groupId, targetUserId))));
        }

        if (queueIds.length) {
          tasks.push(forkJoin(queueIds.map(queueId => this.addUserToQueue(queueId, targetUserId))));
        }

        return tasks.length ? forkJoin(tasks) : of([]);
      })
    );
  }
}
