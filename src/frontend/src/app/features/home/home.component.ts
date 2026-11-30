import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { KnowledgeApiService } from '../../core/services/knowledge-api.service';
import { Project, Procedure, TechDocument } from '../../core/models/models';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="space-y-8 animate-fade-in">
      <!-- Welcome Header -->
      <div class="border-b border-slate-800 pb-6 flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold text-slate-100">Visão Geral</h1>
          <p class="text-sm text-slate-400 mt-1">Sua base técnica local para consulta rápida e produtividade.</p>
        </div>
        <div class="flex gap-3">
          <a routerLink="/procedures/new" 
             class="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium transition flex items-center gap-2 shadow-lg shadow-indigo-600/20">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path>
            </svg>
            Novo Procedimento
          </a>
        </div>
      </div>

      <!-- Quick Stats / Projects Grid -->
      <div>
        <div class="flex items-center justify-between mb-4">
          <h2 class="text-sm font-semibold tracking-wider uppercase text-slate-400">Projetos Ativos</h2>
          <a routerLink="/projects" class="text-xs text-indigo-400 hover:underline">Ver todos &rarr;</a>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-4" *ngIf="projects().length > 0; else noProjects">
          <div *ngFor="let proj of projects().slice(0, 6)" 
               class="bg-slate-900 border border-slate-800 hover:border-slate-700 p-5 rounded-xl transition group">
            <div class="flex items-center justify-between mb-3">
              <div class="flex items-center gap-2.5">
                <span class="w-3.5 h-3.5 rounded-full" [style.background-color]="proj.colorHex"></span>
                <h3 class="font-semibold text-slate-200 group-hover:text-indigo-400 transition">{{ proj.name }}</h3>
              </div>
              <span class="text-xs text-slate-400 font-mono">{{ proj.proceduresCount || 0 }} procs</span>
            </div>
            <p class="text-xs text-slate-400 line-clamp-2 mb-4">{{ proj.description || 'Sem descrição cadastrada.' }}</p>
            <a [routerLink]="['/procedures']" [queryParams]="{ projectId: proj.id }" 
               class="text-xs font-medium text-slate-400 hover:text-slate-200 flex items-center gap-1 transition">
              Consultar procedimentos &rarr;
            </a>
          </div>
        </div>
        <ng-template #noProjects>
          <div class="bg-slate-900/40 border border-dashed border-slate-800 rounded-xl p-8 text-center text-slate-400 text-sm">
            Nenhum projeto cadastrado ainda. <a routerLink="/projects" class="text-indigo-400 underline ml-1">Criar primeiro projeto</a>.
          </div>
        </ng-template>
      </div>

      <!-- Documentos Recentes -->
      <div>
        <div class="flex items-center justify-between mb-4">
          <h2 class="text-sm font-semibold tracking-wider uppercase text-slate-400 flex items-center gap-2">
            <span class="text-sky-400">📄</span> Documentos Recentes
          </h2>
          <a routerLink="/documents" class="text-xs text-indigo-400 hover:underline">Ver todos &rarr;</a>
        </div>

        <div class="space-y-2" *ngIf="recentDocs().length > 0; else noDocs">
          <div *ngFor="let doc of recentDocs()"
               class="bg-slate-900 border border-slate-800 hover:border-slate-700 p-3 rounded-xl flex items-center justify-between gap-4 transition group">
            <div class="flex items-center gap-3 min-w-0">
              <span class="text-lg flex-shrink-0">
                {{ doc.sourceType === 'PDF' ? '📕' : doc.sourceType === 'DOCX' ? '📘' : doc.sourceType === 'PPTX' ? '📙' : '📄' }}
              </span>
              <div class="min-w-0">
                <a [routerLink]="['/documents', doc.id]" class="font-medium text-sm text-slate-200 hover:text-indigo-400 transition truncate block">
                  {{ doc.title }}
                </a>
                <p class="text-[11px] text-slate-400 mt-0.5">{{ doc.updatedAt | date:'dd/MM/yyyy' }}</p>
              </div>
            </div>
            <div class="flex items-center gap-2 flex-shrink-0">
              <span class="text-[10px] px-2 py-0.5 rounded font-mono border"
                    [ngClass]="{
                      'bg-emerald-950/40 border-emerald-800/40 text-emerald-300': doc.processingStatus === 'Indexed',
                      'bg-amber-950/40 border-amber-800/40 text-amber-300': doc.processingStatus === 'Pending' || doc.processingStatus === 'Processing',
                      'bg-rose-950/40 border-rose-800/40 text-rose-300': doc.processingStatus === 'Failed',
                      'bg-slate-900 border-slate-700 text-slate-400': doc.processingStatus === 'Manual'
                    }">
                {{ doc.processingStatus }}
              </span>
              <span class="text-[10px] px-2 py-0.5 bg-slate-800 text-slate-400 rounded font-mono border border-slate-700">
                {{ doc.sourceType }}
              </span>
            </div>
          </div>
        </div>
        <ng-template #noDocs>
          <div class="bg-slate-900/40 border border-dashed border-slate-800 rounded-xl p-8 text-center text-slate-400 text-sm">
            Nenhum documento importado ainda. <a routerLink="/documents" class="text-indigo-400 underline ml-1">Importar primeiro documento</a>.
          </div>
        </ng-template>
      </div>

      <!-- Favorite Procedures -->
      <div>
        <div class="flex items-center justify-between mb-4">
          <h2 class="text-sm font-semibold tracking-wider uppercase text-slate-400 flex items-center gap-2">
            <span class="text-amber-400">★</span> Procedimentos Favoritos
          </h2>
          <a routerLink="/procedures" class="text-xs text-indigo-400 hover:underline">Ver todos &rarr;</a>
        </div>

        <div class="space-y-3" *ngIf="favorites().length > 0; else noFavorites">
          <div *ngFor="let proc of favorites()" 
               class="bg-slate-900 border border-slate-800 hover:border-slate-700 p-4 rounded-xl flex items-center justify-between transition">
            <div class="flex items-center gap-3">
              <span class="text-amber-400 text-lg">★</span>
              <div>
                <a [routerLink]="['/procedures', proc.id]" class="font-medium text-slate-200 hover:text-indigo-400 transition">
                  {{ proc.title }}
                </a>
                <p class="text-xs text-slate-400 mt-0.5 line-clamp-1">{{ proc.description || 'Instruções operacionais e debug' }}</p>
              </div>
            </div>
            <div class="flex items-center gap-2">
              <span *ngFor="let tag of proc.tagNames.slice(0, 3)" 
                    class="px-2 py-0.5 text-[11px] bg-slate-800 text-slate-400 rounded-md border border-slate-700/50">
                #{{ tag }}
              </span>
              <a [routerLink]="['/procedures', proc.id]" class="px-3 py-1 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md transition ml-2">
                Abrir
              </a>
            </div>
          </div>
        </div>
        <ng-template #noFavorites>
          <div class="bg-slate-900/40 border border-dashed border-slate-800 rounded-xl p-8 text-center text-slate-400 text-sm">
            Nenhum procedimento marcado como favorito. Marque com a estrela para acesso imediato.
          </div>
        </ng-template>
      </div>
    </div>
  `
})
export class HomeComponent implements OnInit {
  private readonly api = inject(KnowledgeApiService);
  projects = signal<Project[]>([]);
  favorites = signal<Procedure[]>([]);
  recentDocs = signal<TechDocument[]>([]);

  ngOnInit(): void {
    this.api.getProjects().subscribe(p => this.projects.set(p));
    this.api.getProcedures().subscribe(procs => {
      this.favorites.set(procs.filter(p => p.isFavorite));
    });
    this.api.getDocuments().subscribe(docs => {
      // Ordena por updatedAt desc e pega os 5 mais recentes
      const sorted = [...docs].sort((a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
      this.recentDocs.set(sorted.slice(0, 5));
    });
  }
}
