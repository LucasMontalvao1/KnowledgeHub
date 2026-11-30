import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { KnowledgeApiService } from '../../core/services/knowledge-api.service';
import { Ticket, Project } from '../../core/models/models';

@Component({
  selector: 'app-tickets',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-6 animate-fade-in">
      <!-- Header -->
      <div class="border-b border-slate-800 pb-6 flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold text-slate-100">Tickets Jira</h1>
          <p class="text-sm text-slate-400 mt-1">Referências de chamados técnicos e seus sistemas envolvidos.</p>
        </div>
        <button (click)="openCreateModal()" 
                class="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium transition flex items-center gap-2 shadow-lg shadow-indigo-600/20">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path>
          </svg>
          Novo Ticket
        </button>
      </div>

      <!-- Tickets List -->
      <div class="space-y-3" *ngIf="tickets().length > 0; else emptyState">
        <div *ngFor="let ticket of tickets()" 
             class="bg-slate-900 border border-slate-800 hover:border-slate-700/80 p-5 rounded-xl transition flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div class="space-y-1.5 flex-1">
            <div class="flex items-center gap-3">
              <span class="font-mono font-bold text-base text-indigo-400">
                {{ ticket.ticketNumber }}
              </span>
              <a *ngIf="ticket.jiraUrl" [href]="ticket.jiraUrl" target="_blank" 
                 class="text-xs text-slate-400 hover:text-indigo-300 flex items-center gap-1 underline transition" title="Abrir no Jira">
                Abrir Jira
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path>
                </svg>
              </a>
            </div>

            <p *ngIf="ticket.notes" class="text-xs text-slate-300 leading-relaxed">{{ ticket.notes }}</p>

            <!-- Projetos Relacionados ao Ticket -->
            <div class="flex flex-wrap items-center gap-2 pt-1">
              <span class="text-[11px] text-slate-400">Projetos envolvidos:</span>
              <ng-container *ngFor="let proj of getProjectsForTicket(ticket)">
                <span class="text-[11px] px-2 py-0.5 rounded-md border flex items-center gap-1.5"
                      [style.border-color]="proj.colorHex + '40'" [style.background-color]="proj.colorHex + '15'" [style.color]="proj.colorHex">
                  <span class="w-2 h-2 rounded-full" [style.background-color]="proj.colorHex"></span>
                  {{ proj.name }}
                </span>
              </ng-container>
              <span *ngIf="ticket.projectIds.length === 0" class="text-[11px] text-slate-400 italic">Nenhum projeto vinculado.</span>
            </div>
          </div>

          <div class="flex items-center gap-2 self-end md:self-center">
            <button (click)="openEditModal(ticket)" class="px-3 py-1.5 text-xs text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition">
              Editar
            </button>
            <button (click)="deleteTicket(ticket.id)" class="px-3 py-1.5 text-xs text-rose-400 hover:text-rose-300 bg-rose-950/30 hover:bg-rose-900/40 rounded-lg transition border border-rose-900/30">
              Excluir
            </button>
          </div>
        </div>
      </div>

      <ng-template #emptyState>
        <div class="bg-slate-900/40 border border-dashed border-slate-800 rounded-xl p-12 text-center text-slate-400">
          <p class="font-medium text-slate-300">Nenhum ticket cadastrado.</p>
          <p class="text-xs mt-1">Vincule números de chamados do Jira (ex: MXPEDDV-128144) a múltiplos projetos.</p>
          <button (click)="openCreateModal()" class="mt-4 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-medium transition">
            Cadastrar primeiro ticket
          </button>
        </div>
      </ng-template>

      <!-- Modal Criar / Editar -->
      <div *ngIf="showModal()" class="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div class="bg-slate-900 border border-slate-800 w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-5 animate-scale-up">
          <div class="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 class="font-bold text-slate-100 text-base">{{ editingId ? 'Editar Ticket' : 'Novo Ticket Jira' }}</h3>
            <button (click)="closeModal()" class="text-slate-400 hover:text-white">&times;</button>
          </div>

          <form (submit)="saveTicket()" class="space-y-4">
            <div>
              <label class="block text-xs font-semibold text-slate-300 uppercase mb-1">Número do Chamado *</label>
              <input type="text" [(ngModel)]="formTicketNumber" name="ticketNumber" required placeholder="Ex: MXPEDDV-128144" 
                     class="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-100 font-mono focus:outline-none focus:border-indigo-500 uppercase" />
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-300 uppercase mb-1">Link do Jira (URL)</label>
              <input type="url" [(ngModel)]="formJiraUrl" name="jiraUrl" placeholder="https://jira.empresa.com/browse/MXPEDDV-128144" 
                     class="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-indigo-500" />
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-300 uppercase mb-1.5">Projetos Relacionados (Multi-Projeto)</label>
              <div class="space-y-1.5 max-h-40 overflow-y-auto p-2.5 bg-slate-950 border border-slate-800 rounded-lg">
                <label *ngFor="let proj of projects()" class="flex items-center gap-2 text-xs text-slate-300 cursor-pointer hover:text-white">
                  <input type="checkbox" [checked]="formSelectedProjectIds.includes(proj.id)" (change)="toggleProject(proj.id)" />
                  <span class="w-2 h-2 rounded-full" [style.background-color]="proj.colorHex"></span>
                  {{ proj.name }}
                </label>
              </div>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-300 uppercase mb-1">Observações do Chamado</label>
              <textarea [(ngModel)]="formNotes" name="notes" rows="3" placeholder="Contexto do chamado, sintomas e solução aplicada..."
                        class="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-indigo-500"></textarea>
            </div>

            <div class="flex justify-end gap-3 pt-3 border-t border-slate-800">
              <button type="button" (click)="closeModal()" class="px-4 py-2 text-xs text-slate-400 hover:text-slate-200">
                Cancelar
              </button>
              <button type="submit" class="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-lg transition">
                Salvar Ticket
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `
})
export class TicketsComponent implements OnInit {
  private readonly api = inject(KnowledgeApiService);
  tickets = signal<Ticket[]>([]);
  projects = signal<Project[]>([]);
  showModal = signal<boolean>(false);
  editingId: string | null = null;

  formTicketNumber = '';
  formJiraUrl = '';
  formNotes = '';
  formSelectedProjectIds: string[] = [];

  ngOnInit(): void {
    this.loadTickets();
    this.api.getProjects().subscribe(p => this.projects.set(p));
  }

  loadTickets(): void {
    this.api.getTickets().subscribe(t => this.tickets.set(t));
  }

  getProjectsForTicket(ticket: Ticket): Project[] {
    return this.projects().filter(p => ticket.projectIds.includes(p.id));
  }

  openCreateModal(): void {
    this.editingId = null;
    this.formTicketNumber = '';
    this.formJiraUrl = '';
    this.formNotes = '';
    this.formSelectedProjectIds = [];
    this.showModal.set(true);
  }

  openEditModal(ticket: Ticket): void {
    this.editingId = ticket.id;
    this.formTicketNumber = ticket.ticketNumber;
    this.formJiraUrl = ticket.jiraUrl || '';
    this.formNotes = ticket.notes || '';
    this.formSelectedProjectIds = [...ticket.projectIds];
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
  }

  toggleProject(projectId: string): void {
    const idx = this.formSelectedProjectIds.indexOf(projectId);
    if (idx >= 0) {
      this.formSelectedProjectIds.splice(idx, 1);
    } else {
      this.formSelectedProjectIds.push(projectId);
    }
  }

  saveTicket(): void {
    if (!this.formTicketNumber.trim()) return;

    const payload: Partial<Ticket> = {
      ticketNumber: this.formTicketNumber.trim().toUpperCase(),
      jiraUrl: this.formJiraUrl.trim() || undefined,
      notes: this.formNotes.trim() || undefined,
      projectIds: this.formSelectedProjectIds
    };

    if (this.editingId) {
      this.api.updateTicket(this.editingId, payload).subscribe(() => {
        this.closeModal();
        this.loadTickets();
      });
    } else {
      this.api.createTicket(payload).subscribe(() => {
        this.closeModal();
        this.loadTickets();
      });
    }
  }

  deleteTicket(id: string): void {
    if (confirm('Excluir este ticket?')) {
      this.api.deleteTicket(id).subscribe(() => this.loadTickets());
    }
  }
}
