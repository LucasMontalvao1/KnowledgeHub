import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { KnowledgeApiService } from '../../core/services/knowledge-api.service';
import { Project } from '../../core/models/models';

@Component({
  selector: 'app-projects',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="space-y-6 animate-fade-in">
      <!-- Header -->
      <div class="border-b border-slate-800 pb-6 flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold text-slate-100">Projetos</h1>
          <p class="text-sm text-slate-400 mt-1">Gerencie os sistemas e módulos técnicos da sua rotina.</p>
        </div>
        <button (click)="openCreateModal()" 
                class="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium transition flex items-center gap-2 shadow-lg shadow-indigo-600/20">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path>
          </svg>
          Novo Projeto
        </button>
      </div>

      <!-- Projects Grid -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-5" *ngIf="projects().length > 0; else emptyState">
        <div *ngFor="let proj of projects()" 
             class="bg-slate-900 border border-slate-800 hover:border-slate-700 p-6 rounded-xl transition flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-3">
              <div class="flex items-center gap-3">
                <span class="w-4 h-4 rounded-full ring-2 ring-slate-800" [style.background-color]="proj.colorHex"></span>
                <h3 class="font-bold text-lg text-slate-100">{{ proj.name }}</h3>
              </div>
              <div class="flex items-center gap-1">
                <button (click)="openEditModal(proj)" class="p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded transition" title="Editar">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path>
                  </svg>
                </button>
                <button (click)="deleteProject(proj.id)" class="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded transition" title="Excluir">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                  </svg>
                </button>
              </div>
            </div>
            <p class="text-xs text-slate-400 mb-6 leading-relaxed">{{ proj.description || 'Sem descrição cadastrada.' }}</p>
          </div>

          <div class="border-t border-slate-800/80 pt-4 flex items-center justify-between text-xs text-slate-400">
            <span>{{ proj.proceduresCount || 0 }} procedimentos</span>
            <a [routerLink]="['/procedures']" [queryParams]="{ projectId: proj.id }" class="text-indigo-400 hover:underline">
              Ver itens &rarr;
            </a>
          </div>
        </div>
      </div>

      <ng-template #emptyState>
        <div class="bg-slate-900/40 border border-dashed border-slate-800 rounded-xl p-12 text-center text-slate-400">
          <p class="font-medium text-slate-300">Nenhum projeto cadastrado.</p>
          <p class="text-xs mt-1">Exemplos: Extrator, Winthor, API Vendas, INT-EXT, MaxGestão.</p>
          <button (click)="openCreateModal()" class="mt-4 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-medium transition">
            Cadastrar primeiro projeto
          </button>
        </div>
      </ng-template>

      <!-- Modal Criar / Editar -->
      <div *ngIf="showModal()" class="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div class="bg-slate-900 border border-slate-800 w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-5 animate-scale-up">
          <div class="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 class="font-bold text-slate-100 text-base">{{ editingId ? 'Editar Projeto' : 'Novo Projeto' }}</h3>
            <button (click)="closeModal()" class="text-slate-400 hover:text-white">&times;</button>
          </div>

          <form (submit)="saveProject()" class="space-y-4">
            <div>
              <label class="block text-xs font-semibold text-slate-300 uppercase mb-1">Nome do Projeto *</label>
              <input type="text" [(ngModel)]="formName" name="name" required placeholder="Ex: Extrator" 
                     class="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-indigo-500" />
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-300 uppercase mb-1">Cor de Identificação</label>
              <div class="flex items-center gap-3">
                <input type="color" [(ngModel)]="formColor" name="color" 
                       class="w-10 h-10 rounded border border-slate-700 bg-slate-950 cursor-pointer p-0.5" />
                <span class="text-xs font-mono text-slate-400">{{ formColor }}</span>
              </div>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-300 uppercase mb-1">Descrição</label>
              <textarea [(ngModel)]="formDescription" name="description" rows="3" placeholder="Objetivo e escopo deste sistema..."
                        class="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-indigo-500"></textarea>
            </div>

            <div class="flex justify-end gap-3 pt-3 border-t border-slate-800">
              <button type="button" (click)="closeModal()" class="px-4 py-2 text-xs text-slate-400 hover:text-slate-200">
                Cancelar
              </button>
              <button type="submit" class="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-lg transition">
                Salvar Projeto
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `
})
export class ProjectsComponent implements OnInit {
  private readonly api = inject(KnowledgeApiService);
  projects = signal<Project[]>([]);
  showModal = signal<boolean>(false);
  editingId: string | null = null;

  formName = '';
  formColor = '#6366F1';
  formDescription = '';

  ngOnInit(): void {
    this.loadProjects();
  }

  loadProjects(): void {
    this.api.getProjects().subscribe(p => this.projects.set(p));
  }

  openCreateModal(): void {
    this.editingId = null;
    this.formName = '';
    this.formColor = '#6366F1';
    this.formDescription = '';
    this.showModal.set(true);
  }

  openEditModal(project: Project): void {
    this.editingId = project.id;
    this.formName = project.name;
    this.formColor = project.colorHex;
    this.formDescription = project.description || '';
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
  }

  saveProject(): void {
    if (!this.formName.trim()) return;

    if (this.editingId) {
      this.api.updateProject(this.editingId, {
        name: this.formName.trim(),
        colorHex: this.formColor,
        description: this.formDescription.trim()
      }).subscribe(() => {
        this.closeModal();
        this.loadProjects();
      });
    } else {
      this.api.createProject({
        name: this.formName.trim(),
        colorHex: this.formColor,
        description: this.formDescription.trim()
      }).subscribe(() => {
        this.closeModal();
        this.loadProjects();
      });
    }
  }

  deleteProject(id: string): void {
    if (confirm('Tem certeza que deseja excluir este projeto?')) {
      this.api.deleteProject(id).subscribe(() => this.loadProjects());
    }
  }
}
