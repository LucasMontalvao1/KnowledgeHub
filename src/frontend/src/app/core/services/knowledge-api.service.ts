import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Project, Category, Tag, Procedure, ProcedureAttachment, Ticket, TechDocument, DocumentAttachment } from '../models/models';

@Injectable({
  providedIn: 'root'
})
export class KnowledgeApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = 'http://127.0.0.1:5000/api';

  // Health
  getHealth(): Observable<any> {
    return this.http.get(`${this.baseUrl}/health`);
  }

  // Projects
  getProjects(): Observable<Project[]> {
    return this.http.get<Project[]>(`${this.baseUrl}/projects`);
  }

  getProjectById(id: string): Observable<Project> {
    return this.http.get<Project>(`${this.baseUrl}/projects/${id}`);
  }

  createProject(project: Partial<Project>): Observable<Project> {
    return this.http.post<Project>(`${this.baseUrl}/projects`, project);
  }

  updateProject(id: string, project: Partial<Project>): Observable<void> {
    return this.http.put<void>(`${this.baseUrl}/projects/${id}`, project);
  }

  deleteProject(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/projects/${id}`);
  }

  // Categories
  getCategories(targetType?: string): Observable<Category[]> {
    let params = new HttpParams();
    if (targetType) params = params.set('targetType', targetType);
    return this.http.get<Category[]>(`${this.baseUrl}/categories`, { params });
  }

  createCategory(category: Partial<Category>): Observable<Category> {
    return this.http.post<Category>(`${this.baseUrl}/categories`, category);
  }

  // Tags
  getTags(): Observable<Tag[]> {
    return this.http.get<Tag[]>(`${this.baseUrl}/tags`);
  }

  // Documents
  getDocuments(projectId?: string, categoryId?: string): Observable<TechDocument[]> {
    let params = new HttpParams();
    if (projectId) params = params.set('projectId', projectId);
    if (categoryId) params = params.set('categoryId', categoryId);
    return this.http.get<TechDocument[]>(`${this.baseUrl}/documents`, { params });
  }

  getDocumentById(id: string): Observable<TechDocument> {
    return this.http.get<TechDocument>(`${this.baseUrl}/documents/${id}`);
  }

  createDocument(document: Partial<TechDocument>): Observable<TechDocument> {
    return this.http.post<TechDocument>(`${this.baseUrl}/documents`, document);
  }

  updateDocument(id: string, document: Partial<TechDocument>): Observable<void> {
    return this.http.put<void>(`${this.baseUrl}/documents/${id}`, document);
  }

  deleteDocument(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/documents/${id}`);
  }

  toggleDocumentFavorite(id: string): Observable<{ isFavorite: boolean }> {
    return this.http.post<{ isFavorite: boolean }>(`${this.baseUrl}/documents/${id}/favorite`, {});
  }

  getDocumentAttachments(documentId: string): Observable<DocumentAttachment[]> {
    return this.http.get<DocumentAttachment[]>(`${this.baseUrl}/documents/${documentId}/attachments`);
  }

  uploadDocumentAttachment(documentId: string, file: File): Observable<DocumentAttachment> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<DocumentAttachment>(`${this.baseUrl}/documents/${documentId}/attachments`, formData);
  }

  deleteDocumentAttachment(attachmentId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/documents/attachments/${attachmentId}`);
  }

  // Procedures
  getProcedures(projectId?: string, categoryId?: string): Observable<Procedure[]> {
    let params = new HttpParams();
    if (projectId) params = params.set('projectId', projectId);
    if (categoryId) params = params.set('categoryId', categoryId);
    return this.http.get<Procedure[]>(`${this.baseUrl}/procedures`, { params });
  }

  getProcedureById(id: string): Observable<Procedure> {
    return this.http.get<Procedure>(`${this.baseUrl}/procedures/${id}`);
  }

  createProcedure(procedure: Partial<Procedure>): Observable<Procedure> {
    return this.http.post<Procedure>(`${this.baseUrl}/procedures`, procedure);
  }

  updateProcedure(id: string, procedure: Partial<Procedure>): Observable<void> {
    return this.http.put<void>(`${this.baseUrl}/procedures/${id}`, procedure);
  }

  deleteProcedure(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/procedures/${id}`);
  }

  toggleProcedureFavorite(id: string): Observable<{ isFavorite: boolean }> {
    return this.http.post<{ isFavorite: boolean }>(`${this.baseUrl}/procedures/${id}/favorite`, {});
  }

  getProcedureAttachments(procedureId: string): Observable<ProcedureAttachment[]> {
    return this.http.get<ProcedureAttachment[]>(`${this.baseUrl}/procedures/${procedureId}/attachments`);
  }

  uploadProcedureAttachment(procedureId: string, file: File): Observable<ProcedureAttachment> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<ProcedureAttachment>(`${this.baseUrl}/procedures/${procedureId}/attachments`, formData);
  }

  deleteProcedureAttachment(attachmentId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/procedures/attachments/${attachmentId}`);
  }

  getFileUrl(filePath: string): string {
    return `${this.baseUrl}/storage/files/${filePath}`;
  }

  // Tickets
  getTickets(): Observable<Ticket[]> {
    return this.http.get<Ticket[]>(`${this.baseUrl}/tickets`);
  }

  getTicketById(id: string): Observable<Ticket> {
    return this.http.get<Ticket>(`${this.baseUrl}/tickets/${id}`);
  }

  getTicketByNumber(ticketNumber: string): Observable<Ticket> {
    return this.http.get<Ticket>(`${this.baseUrl}/tickets/by-number/${ticketNumber}`);
  }

  createTicket(ticket: Partial<Ticket>): Observable<Ticket> {
    return this.http.post<Ticket>(`${this.baseUrl}/tickets`, ticket);
  }

  updateTicket(id: string, ticket: Partial<Ticket>): Observable<void> {
    return this.http.put<void>(`${this.baseUrl}/tickets/${id}`, ticket);
  }

  deleteTicket(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/tickets/${id}`);
  }

  // Pesquisa Global
  search(query: string, projectId?: string, categoryId?: string, limit = 20): Observable<{ query: string; items: any[] }> {
    let params = new HttpParams().set('q', query).set('limit', limit.toString());
    if (projectId) params = params.set('projectId', projectId);
    if (categoryId) params = params.set('categoryId', categoryId);
    return this.http.get<{ query: string; items: any[] }>(`${this.baseUrl}/search`, { params });
  }

  // Importação de Arquivos & Retry
  importFile(file: File, title?: string, categoryId?: string, projectIds?: string[], tags?: string[]): Observable<TechDocument> {
    const formData = new FormData();
    formData.append('file', file);
    if (title) formData.append('title', title);
    if (categoryId) formData.append('categoryId', categoryId);
    if (projectIds && projectIds.length > 0) formData.append('projectIds', projectIds.join(','));
    if (tags && tags.length > 0) formData.append('tags', tags.join(','));
    return this.http.post<TechDocument>(`${this.baseUrl}/files/import`, formData);
  }

  retryDocument(documentId: string): Observable<{ message: string; documentId: string }> {
    return this.http.post<{ message: string; documentId: string }>(`${this.baseUrl}/documents/${documentId}/retry`, {});
  }

  // Assistente IA (RAG)
  getAssistantStatus(): Observable<{ groqConfigured: boolean; modelId: string; onnxModelLoaded: boolean }> {
    return this.http.get<{ groqConfigured: boolean; modelId: string; onnxModelLoaded: boolean }>(`${this.baseUrl}/assistant/status`);
  }

  askAssistant(
    question: string,
    projectId?: string,
    history: { role: string; content: string }[] = []
  ): Observable<{ answer: string; sources: any[]; modelUsed: string }> {
    return this.http.post<{ answer: string; sources: any[]; modelUsed: string }>(`${this.baseUrl}/assistant/ask`, {
      question,
      projectId: projectId || null,
      history
    });
  }
}
