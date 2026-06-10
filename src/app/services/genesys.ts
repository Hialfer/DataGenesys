import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, EMPTY, forkJoin, switchMap, of, BehaviorSubject } from 'rxjs';
import { expand, map, reduce } from 'rxjs/operators';

@Injectable({ providedIn: 'root' })
export class GenesysService {
  private token: string = '';
  public selectedHost: string = ''; // Esto contendrá el dominio, ej: 'sae1.pure.cloud'
  private authSubject = new BehaviorSubject<boolean>(false);
  authStatus$ = this.authSubject.asObservable();

  constructor(private http: HttpClient) {
    const session = localStorage.getItem('genesys_session');
    if (session) {
      const data = JSON.parse(session);
      this.setSession(data.token, data.region);
    }
  }

  // 🔥 URL Base dinámica: transforma 'sae1.pure.cloud' en 'https://api.sae1.pure.cloud'
  private getApiBaseUrl(): string {
    return `https://api.${this.selectedHost}`;
  }

  setSession(token: string, host: string) {
    this.token = token;
    this.selectedHost = host;
    this.authSubject.next(!!token);
  }

  autenticarDirecto(clientId: string, clientSecret: string, region: string): Observable<any> {
    const url = `https://login.${region}/oauth/token`;
    const body = 'grant_type=client_credentials';
    const headers = new HttpHeaders({
      'Content-Type': 'application/x-www-form-urlencoded',
      'Authorization': 'Basic ' + btoa(clientId + ':' + clientSecret)
    });
    return this.http.post(url, body, { headers });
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

  // A partir de aquí, todos los métodos usan this.getApiBaseUrl()
  obtenerTodasLasColas(): Observable<any[]> {
    const url = `${this.getApiBaseUrl()}/api/v2/routing/queues?pageSize=100`;
    return this.http.get<any>(url, { headers: this.getHeaders() }).pipe(
      expand((res: any) => res.nextUri ? this.http.get<any>(this.getApiBaseUrl() + res.nextUri, { headers: this.getHeaders() }) : EMPTY),
      map((res: any) => res.entities || []),
      reduce((acc: any[], curr: any[]) => acc.concat(curr), [])
    );
  }

  createUser(name: string, email: string): Observable<any> {
    return this.http.post(`${this.getApiBaseUrl()}/api/v2/users`, { name, email, state: 'active' }, { headers: this.getHeaders() });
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

  obtenerTelefonosWebRTC(): Observable<any> {
    return this.http.get(`${this.getApiBaseUrl()}/api/v2/stations?pageSize=100&expand=site,user`, { headers: this.getHeaders() });
  }

  getSiteById(siteId: string): Observable<any> {
    return this.http.get(`${this.getApiBaseUrl()}/api/v2/locations/sites/${encodeURIComponent(siteId)}`, { headers: this.getHeaders() });
  }

  getUserById(userId: string): Observable<any> {
    return this.http.get(`${this.getApiBaseUrl()}/api/v2/users/${encodeURIComponent(userId)}`, { headers: this.getHeaders() });
  }

  asignarCodigoDeConclusionACola(queueId: string, wrapUpCodeId: string): Observable<any> {
    return this.http.patch(`${this.getApiBaseUrl()}/api/v2/routing/queues/${queueId}`, { wrapUpCodes: [{ id: wrapUpCodeId }] }, { headers: this.getHeaders() });
  }

  obtenerEvaluaciones(startDate: string, endDate: string): Observable<any> {
    return this.http.post(`${this.getApiBaseUrl()}/api/v2/quality/evaluations/query`, {
      "pageSize": 25,
      "query": { "type": "and", "predicates": [{ "type": "dimension", "dimension": "evaluationDate", "operator": "exists" }] }
    }, { headers: this.getHeaders() });
  }

  copyPermissionsFromMirror(mirrorUserId: string, targetUserId: string): Observable<any> {
    return forkJoin({ roles: this.getUserRoles(mirrorUserId), groups: this.getUserGroups(mirrorUserId), queues: this.getUserQueues(mirrorUserId) }).pipe(
      switchMap((result: any) => {
        const roleIds: string[] = (result.roles?.entities || []).map((r: any) => r.id);
        const groupIds: string[] = (result.groups?.entities || []).map((g: any) => g.id);
        const queueIds: string[] = (result.queues?.entities || []).map((q: any) => q.id);
        const tasks: Observable<any>[] = [];
        if (roleIds.length) tasks.push(this.assignRolesToUser(targetUserId, roleIds));
        if (groupIds.length) tasks.push(forkJoin(groupIds.map((gId: string) => this.addUserToGroup(gId, targetUserId))));
        if (queueIds.length) tasks.push(forkJoin(queueIds.map((qId: string) => this.addUserToQueue(qId, targetUserId))));
        return tasks.length ? forkJoin(tasks) : of([]);
      })
    );
  }

  ejecutarDesconexionInteraccion(conversationId: string): Observable<any> {
    return this.http.get(`${this.getApiBaseUrl()}/api/v2/conversations/${encodeURIComponent(conversationId)}`, { headers: this.getHeaders() }).pipe(
      switchMap((conv: any) => {
        const target = conv.participants.find((p: any) => p.purpose === 'agent' || p.purpose === 'user') || conv.participants[0];
        let mediaType = target.emails?.length ? 'emails' : 'call';
        return mediaType === 'emails' 
          ? this.http.patch(`${this.getApiBaseUrl()}/api/v2/conversations/emails/${encodeURIComponent(conversationId)}`, { state: 'disconnected' }, { headers: this.getHeaders() })
          : this.http.patch(`${this.getApiBaseUrl()}/api/v2/conversations/${encodeURIComponent(conversationId)}/participants/${encodeURIComponent(target.id)}`, { [mediaType === 'emails' ? 'email' : mediaType]: { state: 'disconnected' } }, { headers: this.getHeaders() });
      })
    );
  }

  listarCodigosConclusion(): Observable<any[]> {
    return this.http.get<any>(`${this.getApiBaseUrl()}/api/v2/routing/wrapupcodes?pageSize=100`, { headers: this.getHeaders() }).pipe(
      expand((res: any) => res.nextUri ? this.http.get<any>(this.getApiBaseUrl() + res.nextUri, { headers: this.getHeaders() }) : EMPTY),
      map((res: any) => res.entities || []),
      reduce((acc: any[], curr: any[]) => acc.concat(curr), [])
    );
  }

  crearCodigoConclusion(name: string, divisionId?: string): Observable<any> {
    const body: any = { name };
    if (divisionId) body.divisionId = divisionId;
    return this.http.post(`${this.getApiBaseUrl()}/api/v2/routing/wrapupcodes`, body, { headers: this.getHeaders() });
  }

  // Agregar esto a tu genesys.service.ts
obtenerMetricasCola(queueId: string): Observable<any> {
  const url = `${this.getApiBaseUrl()}/api/v2/analytics/queues/observations/query`;
  const body = {
    "filter": { "type": "and", "predicates": [{ "type": "dimension", "dimension": "queueId", "value": queueId }] }
  };
  return this.http.post(url, body, { headers: this.getHeaders() });
}

// Agregar a tu GenesysService
listarFlujos(): Observable<any> {
  // pageSize=100 para traer todos los flujos activos
  return this.http.get(`${this.getApiBaseUrl()}/api/v2/flows?pageSize=100`, { headers: this.getHeaders() });
}

obtenerDetalleFlujo(id: string): Observable<any> {
    // Esto asegura que use siempre el token vigente del servicio
    return this.http.get(`${this.getApiBaseUrl()}/api/v2/flows/${id}`, { headers: this.getHeaders() });
  }

}