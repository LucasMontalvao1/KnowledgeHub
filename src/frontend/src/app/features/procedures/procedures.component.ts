import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, ActivatedRoute } from '@angular/router';
import { KnowledgeApiService } from '../../core/services/knowledge-api.service';
import { Procedure, Project } from '../../core/models/models';

@Component({
  selector: 'app-procedures',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="space-y-6 animate-fade-in">
      <!-- Header -->
      <div class="border-b border-slate-800 pb-6 flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold text-slate-100">Procedimentos</h1>
          <p class="text-sm text-slate-400 mt-1">Tutoriais, instruções operacionais e comandos para consulta rápida no dia a dia.</p>
        </div>
        <a routerLink="/procedures/new" 
           class="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium transition flex items-center gap-2 shadow-lg shadow-indigo-600/20">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path>
          </svg>
          Novo Procedimento
        </a>
      </div>

      <!-- Filters & Search -->
      <div class="flex flex-col md:flex-row gap-3">
        <div class="flex-1 relative">
          <svg class="w-4 h-4 absolute left-3 top-3 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
          </svg>
          <input type="text" [(ngModel)]="searchTerm" placeholder="Filtrar procedimentos (ex: debug extrator, mongodb)..."
                 class="w-full pl-9 pr-4 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-indigo-500" />
        </div>

        <select [(ngModel)]="selectedProjectId" (change)="loadProcedures()" 
                class="px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-slate-300 focus:outline-none focus:border-indigo-500">
          <option value="">Todos os Projetos</option>
          <option *ngFor="let proj of projects()" [value]="proj.id">{{ proj.name }}</option>
        </select>
      </div>

      <!-- Procedures List -->
      <div class="space-y-3" *ngIf="filteredProcedures().length > 0; else emptyState">
        <div *ngFor="let proc of filteredProcedures()" 
             class="bg-slate-900 border border-slate-800 hover:border-slate-700/80 p-5 rounded-xl transition flex items-start justify-between group">
          <div class="flex-1 pr-4">
            <div class="flex items-center gap-3 mb-1.5">
              <button (click)="toggleFavorite(proc, $event)" class="text-lg transition" 
                      [ngClass]="proc.isFavorite ? 'text-amber-400' : 'text-slate-600 hover:text-slate-400'">
                ★
              </button>
              <a [routerLink]="['/procedures', proc.id]" class="font-bold text-base text-slate-100 group-hover:text-indigo-400 transition">
                {{ proc.title }}
              </a>
              <span *ngIf="proc.categoryName" class="text-[11px] px-2 py-0.5 bg-slate-800 text-slate-400 rounded border border-slate-700/50">
                {{ proc.categoryName }}
              </span>
            </div>

            <p class="text-xs text-slate-400 line-clamp-2 mb-3 leading-relaxed">
              {{ proc.description || 'Instruções técnicas para execução e solução.' }}
            </p>

            <div class="flex flex-wrap items-center gap-2">
              <span *ngFor="let tag of proc.tagNames" class="text-[11px] px-2 py-0.5 bg-indigo-950/40 text-indigo-300 rounded border border-indigo-800/30">
                #{{ tag }}
              </span>
              <span class="text-[11px] text-slate-400 ml-auto">
                Atualizado em {{ proc.updatedAt | date:'dd/MM/yyyy HH:mm' }}
              </span>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <a [routerLink]="['/procedures', proc.id]" class="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs rounded-lg transition font-medium">
              Consultar
            </a>
          </div>
        </div>
      </div>

      <ng-template #emptyState>
        <div class="bg-slate-900/40 border border-dashed border-slate-800 rounded-xl p-12 text-center text-slate-400">
          <p class="font-medium text-slate-300">Nenhum procedimento encontrado.</p>
          <p class="text-xs mt-1">Crie tutoriais de debug, instruções operacionais e investigações técnicas.</p>
          <a routerLink="/procedures/new" class="inline-block mt-4 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-medium transition">
            Criar procedimento
          </a>
        </div>
      </ng-template>
    </div>
  `
})
export class ProceduresComponent implements OnInit {
  private readonly api = inject(KnowledgeApiService);
  private readonly route = inject(ActivatedRoute);

  procedures = signal<Procedure[]>([]);
  projects = signal<Project[]>([]);
  searchTerm = '';
  selectedProjectId = '';

  ngOnInit(): void {
    this.api.getProjects().subscribe(p => this.projects.set(p));
    this.route.queryParams.subscribe(params => {
      if (params['projectId']) {
        this.selectedProjectId = params['projectId'];
      }
      this.loadProcedures();
    });
  }

  loadProcedures(): void {
    this.api.getProcedures(this.selectedProjectId || undefined).subscribe(procs => {
      this.procedures.set(procs);
    });
  }

  filteredProcedures(): Procedure[] {
    const term = this.searchTerm.trim().toLowerCase();
    if (!term) return this.procedures();
    return this.procedures().filter(p => 
      p.title.toLowerCase().includes(term) ||
      (p.description && p.description.toLowerCase().includes(term)) ||
      p.tagNames.some(t => t.toLowerCase().includes(term))
    );
  }

  toggleFavorite(proc: Procedure, event: MouseEvent): void {
    event.stopPropagation();
    this.api.toggleProcedureFavorite(proc.id).subscribe(res => {
      proc.isFavorite = res.isFavorite;
    });
  }
}
