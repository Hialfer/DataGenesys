import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, EMPTY, forkJoin, switchMap, of, BehaviorSubject } from 'rxjs';
import { expand, map, reduce } from 'rxjs/operators';

@Injectable({ providedIn: 'root' })
export class GenesysService {
  private token: string = '';
  public selectedHost: string = ''; 
  private authSubject = new BehaviorSubject<boolean>(false);
  authStatus$ = this.authSubject.asObservable();
  
  // URL de tu servidor local
  private backendUrl = 'http://localhost:3001';

  constructor(private http: HttpClient) {
    const session = localStorage.getItem('genesys_session');
    if (session) {
      const data = JSON.parse(session);
      this.setSession(data.token, data.region);
    }
  }

  private getApiBaseUrl(): string {
    return `https://api.${this.selectedHost}`;
  }

  setSession(token: string, host: string) {
    this.token = token;
    this.selectedHost = host;
    this.authSubject.next(!!token);
  }

  // Este método ahora debería llamar a tu servidor en lugar de a Genesys directamente
  autenticarDirecto(clientId: string, clientSecret: string, region: string): Observable<any> {
    return this.http.post(`${this.backendUrl}/api/autenticar`, { clientId, clientSecret, region });
  }

  getHeaders(): HttpHeaders {
    return new HttpHeaders({
      'Authorization': `Bearer ${this.token}`,
      'Content-Type': 'application/json'
    });
  }

  isAutenticado(): boolean {
    return !!this.token && this.token.length > 0;
  }

 obtenerTodasLasColas(): Observable<any[]> {
    // Aseguramos que los headers incluyan el token Y la región
    const headers = new HttpHeaders({
        'Authorization': `Bearer ${this.token}`,
        'x-genesys-region': this.selectedHost // Ejemplo: 'mypurecloud.com'
    });

    return this.http.get<any[]>(`${this.backendUrl}/api/colas`, { headers });
}

  // --- EL RESTO DE TU LÓGICA SE MANTIENE IGUAL ---
  
  createUser(name: string, email: string): Observable<any> {
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${this.token}`,
      'x-genesys-region': this.selectedHost
    });
    return this.http.post(`${this.backendUrl}/api/users`, { name, email }, { headers });
  }

  assignRolesToUser(userId: string, roleIds: string[]): Observable<any> {
    return this.http.patch(`${this.getApiBaseUrl()}/api/v2/users/${userId}`, { roles: roleIds.map(id => ({ id })) }, { headers: this.getHeaders() });
  }

  addUserToGroup(groupId: string, userId: string): Observable<any> {
    return this.http.post(`${this.getApiBaseUrl()}/api/v2/groups/${groupId}/members`, { member: { id: userId, type: 'USER' } }, { headers: this.getHeaders() });
  }

  addUserToQueue(queueId: string, userId: string): Observable<any> {
    return this.http.post(`${this.getApiBaseUrl()}/api/v2/routing/queues/${queueId}/members`, { member: { id: userId, type: 'USER' } }, { headers: this.getHeaders() });
  }

  getUserRoles(userId: string): Observable<any> {
    return this.http.get(`${this.getApiBaseUrl()}/api/v2/users/${userId}/roles`, { headers: this.getHeaders() });
  }

  getUserGroups(userId: string): Observable<any> {
    return this.http.get(`${this.getApiBaseUrl()}/api/v2/groups?memberId=${encodeURIComponent(userId)}`, { headers: this.getHeaders() });
  }

  getUserQueues(userId: string): Observable<any> {
    return this.http.get(`${this.getApiBaseUrl()}/api/v2/routing/queues?memberId=${encodeURIComponent(userId)}&pageSize=100`, { headers: this.getHeaders() });
  }

  obtenerTelefonosWebRTC(): Observable<any[]> {
    const headers = new HttpHeaders({
        'Authorization': `Bearer ${this.token}`,
        'x-genesys-region': this.selectedHost
    });

    // Ahora llamamos a nuestro proxy en lugar de a la API de Genesys
    return this.http.get<any[]>(`${this.backendUrl}/api/telefonos`, { headers });
 }

  

  getSiteById(siteId: string): Observable<any> {
    return this.http.get(`${this.getApiBaseUrl()}/api/v2/locations/sites/${encodeURIComponent(siteId)}`, { headers: this.getHeaders() });
  }

  getUserById(userId: string): Observable<any> {
    return this.http.get(`${this.getApiBaseUrl()}/api/v2/users/${encodeURIComponent(userId)}`, { headers: this.getHeaders() });
  }

  asignarCodigoDeConclusionACola(queueId: string, wrapUpCodeId: string): Observable<any> {
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${this.token}`,
      'x-genesys-region': this.selectedHost
    });
    
    // Llamada al proxy de Node usando la misma estructura que espera el backend
    return this.http.put(`${this.backendUrl}/api/colas/${encodeURIComponent(queueId)}/codigos`, 
      { wrapUpCodes: [{ id: wrapUpCodeId }] }, 
      { headers }
    );
  }

  obtenerEvaluaciones(startDate: string, endDate: string): Observable<any> {
    return this.http.post(`${this.getApiBaseUrl()}/api/v2/quality/evaluations/query`, {
      "pageSize": 25,
      "query": { "type": "and", "predicates": [{ "type": "dimension", "dimension": "evaluationDate", "operator": "exists" }] }
    }, { headers: this.getHeaders() });
  }

  copyPermissionsFromMirror(mirrorUserId: string, targetUserId: string): Observable<any> {
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${this.token}`,
      'x-genesys-region': this.selectedHost
    });
    return this.http.post(`${this.backendUrl}/api/users/clone-permissions`, { mirrorUserId, targetUserId }, { headers });
  }

  ejecutarDesconexionInteraccion(conversationId: string): Observable<any> {
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${this.token}`,
      'x-genesys-region': this.selectedHost
    });

    // Delegamos toda la lógica pesada e inspección de participantes a nuestro server.js
    return this.http.post(`${this.backendUrl}/api/conversations/${encodeURIComponent(conversationId)}/disconnect`, {}, { headers });
  }

  listarCodigosConclusion(): Observable<any[]> {
    return this.http.get<any>(`${this.getApiBaseUrl()}/api/v2/routing/wrapupcodes?pageSize=100`, { headers: this.getHeaders() }).pipe(
      expand((res: any) => res.nextUri ? this.http.get<any>(this.getApiBaseUrl() + res.nextUri, { headers: this.getHeaders() }) : EMPTY),
      map((res: any) => res.entities || []),
      reduce((acc: any[], curr: any[]) => acc.concat(curr), [])
    );
  }

  crearCodigoConclusion(name: string, divisionId?: string): Observable<any> {
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${this.token}`,
      'x-genesys-region': this.selectedHost
    });

    const body: any = { name };
    if (divisionId) body.divisionId = divisionId;

    return this.http.post(`${this.backendUrl}/api/codigos`, body, { headers });
  }

  obtenerMetricasCola(queueId: string): Observable<any> {
    const url = `${this.getApiBaseUrl()}/api/v2/analytics/queues/observations/query`;
    const body = {
      "filter": { "type": "and", "predicates": [{ "type": "dimension", "dimension": "queueId", "value": queueId }] }
    };
    return this.http.post(url, body, { headers: this.getHeaders() });
  }

  listarFlujos(): Observable<any> {
    return this.http.get(`${this.getApiBaseUrl()}/api/v2/flows?pageSize=100`, { headers: this.getHeaders() });
  }

  obtenerDetalleFlujo(id: string): Observable<any> {
    return this.http.get(`${this.getApiBaseUrl()}/api/v2/flows/${id}`, { headers: this.getHeaders() });
  }

  obtenerFacturacionLicencias(startDate: string, endDate: string): Observable<any> {
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${this.token}`,
      'x-genesys-region': this.selectedHost
    });
    return this.http.get<any>(`${this.backendUrl}/api/billing/usage`, { headers, params: { startDate, endDate } });
  }
}