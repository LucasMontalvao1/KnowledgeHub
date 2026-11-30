import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, ActivatedRoute } from '@angular/router';
import { KnowledgeApiService } from '../../core/services/knowledge-api.service';
import { TechDocument, Project, Category } from '../../core/models/models';

@Component({
  selector: 'app-documents',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="space-y-6 animate-fade-in">
      <!-- Header -->
      <div class="border-b border-slate-800 pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold text-slate-100">Documentações Técnicas</h1>
          <p class="text-sm text-slate-400 mt-1">Armazene manuais, arquiteturas, topologias e notas de engenharia.</p>
        </div>
        <div class="flex items-center gap-3">
          <button (click)="openImportModal()" 
                  class="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-sm font-medium transition flex items-center gap-2">
            <svg class="w-4 h-4 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"></path>
            </svg>
            Importar Arquivo
          </button>
          <a routerLink="/documents/new" 
             class="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium transition flex items-center gap-2 shadow-lg shadow-indigo-600/20">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path>
            </svg>
            Nova Documentação
          </a>
        </div>
      </div>

      <!-- Categories Filter Tabs -->
      <div class="flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-800/80">
        <button (click)="selectCategory('')" 
                class="px-3.5 py-1.5 text-xs rounded-lg font-medium transition whitespace-nowrap"
                [ngClass]="selectedCategoryId === '' ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'">
          Todas as Categorias
        </button>
        <button *ngFor="let cat of categories()" (click)="selectCategory(cat.id)" 
                class="px-3.5 py-1.5 text-xs rounded-lg font-medium transition whitespace-nowrap"
                [ngClass]="selectedCategoryId === cat.id ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'">
          {{ cat.name }}
        </button>
      </div>

      <!-- Filters & Search Bar -->
      <div class="flex flex-col md:flex-row gap-3">
        <div class="flex-1 relative">
          <svg class="w-4 h-4 absolute left-3 top-3 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
          </svg>
          <input type="text" [(ngModel)]="searchTerm" placeholder="Buscar no título ou tags..."
                 class="w-full pl-9 pr-4 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-indigo-500" />
        </div>

        <select [(ngModel)]="selectedProjectId" (change)="loadDocuments()" 
                class="px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-slate-300 focus:outline-none focus:border-indigo-500">
          <option value="">Todos os Projetos</option>
          <option *ngFor="let proj of projects()" [value]="proj.id">{{ proj.name }}</option>
        </select>
      </div>

      <!-- Documents Grid / List -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4" *ngIf="filteredDocuments().length > 0; else emptyState">
        <div *ngFor="let doc of filteredDocuments()" 
             class="bg-slate-900 border border-slate-800 hover:border-slate-700/80 p-5 rounded-xl transition flex flex-col justify-between group">
          <div>
            <div class="flex items-start justify-between gap-3 mb-2">
              <div class="flex items-center gap-2">
                <button (click)="toggleFavorite(doc, $event)" class="text-base transition" 
                        [ngClass]="doc.isFavorite ? 'text-amber-400' : 'text-slate-600 hover:text-slate-400'">
                  ★
                </button>
                <a [routerLink]="['/documents', doc.id]" class="font-bold text-base text-slate-100 group-hover:text-indigo-400 transition line-clamp-1">
                  {{ doc.title }}
                </a>
              </div>
              <span *ngIf="doc.categoryName" class="text-[11px] px-2 py-0.5 bg-slate-800 text-slate-300 rounded border border-slate-700 flex-shrink-0">
                {{ doc.categoryName }}
              </span>
            </div>

            <!-- Status de Processamento & Tipo de Origem -->
            <div class="flex items-center gap-2 mb-3">
              <span class="text-[10px] px-2 py-0.5 rounded font-mono font-medium flex items-center gap-1"
                    [ngClass]="getSourceTypeBadgeClass(doc.sourceType)">
                {{ getSourceTypeLabel(doc.sourceType) }}
              </span>

              <!-- Badge de Status -->
              <span *ngIf="doc.processingStatus === 'Pending'" class="text-[10px] px-2 py-0.5 rounded bg-amber-950/40 text-amber-300 border border-amber-800/40 flex items-center gap-1 animate-pulse">
                ⏳ Pendente
              </span>
              <span *ngIf="doc.processingStatus === 'Processing'" class="text-[10px] px-2 py-0.5 rounded bg-indigo-950/40 text-indigo-300 border border-indigo-800/40 flex items-center gap-1">
                <span class="w-2 h-2 rounded-full border border-indigo-300 border-t-transparent animate-spin"></span>
                Processando...
              </span>
              <span *ngIf="doc.processingStatus === 'Completed'" class="text-[10px] px-2 py-0.5 rounded bg-emerald-950/40 text-emerald-300 border border-emerald-800/40 flex items-center gap-1">
                ✓ Vetorizado
              </span>
              <span *ngIf="doc.processingStatus === 'Failed'" class="text-[10px] px-2 py-0.5 rounded bg-rose-950/40 text-rose-300 border border-rose-800/40 flex items-center gap-1">
                ⚠️ Falha
              </span>

              <button *ngIf="doc.processingStatus === 'Failed'" (click)="retry(doc, $event)" 
                      class="text-[10px] px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded border border-slate-700 transition"
                      title="Reprocessar arquivo">
                ↺ Reprocessar
              </button>
            </div>

            <p class="text-xs text-slate-400 line-clamp-3 mb-4 leading-relaxed font-mono">
              {{ doc.contentMarkdown ? doc.contentMarkdown.slice(0, 200) + '...' : (doc.originalFileName ? 'Arquivo: ' + doc.originalFileName : 'Sem conteúdo textual.') }}
            </p>
          </div>

          <div class="border-t border-slate-800/80 pt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex flex-wrap gap-1.5">
              <span *ngFor="let tag of doc.tagNames.slice(0, 3)" class="text-[10px] px-2 py-0.5 bg-indigo-950/40 text-indigo-300 rounded border border-indigo-800/30">
                #{{ tag }}
              </span>
            </div>
            <a [routerLink]="['/documents', doc.id]" class="text-indigo-400 hover:underline font-medium text-xs ml-auto">
              Ver detalhes &rarr;
            </a>
          </div>
        </div>
      </div>

      <ng-template #emptyState>
        <div class="bg-slate-900/40 border border-dashed border-slate-800 rounded-xl p-12 text-center text-slate-400">
          <p class="font-medium text-slate-300">Nenhuma documentação cadastrada nesta categoria.</p>
          <p class="text-xs mt-1">Organize manuais, diagramas de arquitetura e arquivos importados.</p>
          <div class="flex justify-center gap-3 mt-4">
            <button (click)="openImportModal()" class="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-xs font-medium transition">
              Importar PDF/DOCX
            </button>
            <a routerLink="/documents/new" class="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-medium transition">
              Criar primeira documentação
            </a>
          </div>
        </div>
      </ng-template>

      <!-- Modal de Importação de Arquivos -->
      <div *ngIf="showImportModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
        <div class="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl">
          <div class="flex items-center justify-between p-5 border-b border-slate-800">
            <div class="flex items-center gap-2">
              <svg class="w-5 h-5 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"></path>
              </svg>
              <h2 class="text-base font-bold text-slate-100">Importar Arquivo Técnico</h2>
            </div>
            <button (click)="closeImportModal()" class="text-slate-400 hover:text-slate-200 text-lg leading-none">&times;</button>
          </div>

          <form (submit)="submitImport()" class="p-5 space-y-4">
            <!-- File Input Area -->
            <div>
              <label class="block text-xs font-semibold text-slate-300 uppercase mb-1.5">Arquivo (PDF, DOCX ou PPTX) *</label>
              <div class="border-2 border-dashed border-slate-700 hover:border-indigo-500 rounded-xl p-6 text-center cursor-pointer transition bg-slate-950/40 relative">
                <input type="file" (change)="onFileSelected($event)" accept=".pdf,.docx,.pptx" required 
                       class="absolute inset-0 opacity-0 cursor-pointer w-full h-full" />
                <div *ngIf="!selectedFile" class="space-y-1">
                  <p class="text-sm font-medium text-slate-300">Arraste ou clique para selecionar</p>
                  <p class="text-xs text-slate-500">PDF, Word (.docx) ou PowerPoint (.pptx)</p>
                </div>
                <div *ngIf="selectedFile" class="text-sm font-semibold text-indigo-300 flex items-center justify-center gap-2">
                  <span>📄 {{ selectedFile.name }}</span>
                  <span class="text-xs text-slate-500 font-normal">({{ (selectedFile.size / 1024).toFixed(1) }} KB)</span>
                </div>
              </div>
            </div>

            <!-- Título Opcional -->
            <div>
              <label class="block text-xs font-semibold text-slate-300 uppercase mb-1">Título da Documentação (Opcional)</label>
              <input type="text" [(ngModel)]="importTitle" name="importTitle" placeholder="Ex: Manual de Integração Oracle"
                     class="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-indigo-500" />
            </div>

            <!-- Categoria -->
            <div>
              <label class="block text-xs font-semibold text-slate-300 uppercase mb-1">Categoria</label>
              <select [(ngModel)]="importCategoryId" name="importCategoryId"
                      class="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-300 focus:outline-none focus:border-indigo-500">
                <option value="">Selecione uma categoria...</option>
                <option *ngFor="let cat of categories()" [value]="cat.id">{{ cat.name }}</option>
              </select>
            </div>

            <!-- Tags -->
            <div>
              <label class="block text-xs font-semibold text-slate-300 uppercase mb-1">Tags (separadas por vírgula)</label>
              <input type="text" [(ngModel)]="importTags" name="importTags" placeholder="Ex: oracle, manual, extrator"
                     class="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-indigo-500" />
            </div>

            <!-- Projetos Relacionados -->
            <div>
              <label class="block text-xs font-semibold text-slate-300 uppercase mb-1.5">Projetos Relacionados</label>
              <div class="flex flex-wrap gap-2 max-h-32 overflow-y-auto p-2 bg-slate-950/60 border border-slate-800 rounded-xl">
                <label *ngFor="let proj of projects()" 
                       class="flex items-center gap-2 px-2.5 py-1 rounded-lg border text-xs cursor-pointer transition select-none"
                       [ngClass]="importSelectedProjectIds.includes(proj.id) ? 'bg-indigo-950/60 border-indigo-500 text-indigo-200' : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'">
                  <input type="checkbox" [checked]="importSelectedProjectIds.includes(proj.id)" (change)="toggleImportProject(proj.id)" class="hidden" />
                  <span class="w-2 h-2 rounded-full" [style.background-color]="proj.colorHex"></span>
                  {{ proj.name }}
                </label>
                <span *ngIf="projects().length === 0" class="text-xs text-slate-500 italic">Nenhum projeto cadastrado.</span>
              </div>
            </div>

            <!-- Erro de Envio -->
            <div *ngIf="importError" class="p-3 bg-rose-950/50 border border-rose-800/60 rounded-xl text-xs text-rose-300">
              {{ importError }}
            </div>

            <!-- Ações -->
            <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
              <button type="button" (click)="closeImportModal()" [disabled]="isImporting" 
                      class="px-4 py-2 text-xs text-slate-400 hover:text-slate-200">
                Cancelar
              </button>
              <button type="submit" [disabled]="!selectedFile || isImporting"
                      class="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-medium rounded-lg transition flex items-center gap-2 shadow-lg shadow-indigo-600/20">
                <span *ngIf="isImporting" class="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                {{ isImporting ? 'Enviando...' : 'Iniciar Importação' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `
})
export class DocumentsComponent implements OnInit {
  private readonly api = inject(KnowledgeApiService);
  private readonly route = inject(ActivatedRoute);

  documents = signal<TechDocument[]>([]);
  projects = signal<Project[]>([]);
  categories = signal<Category[]>([]);

  searchTerm = '';
  selectedProjectId = '';
  selectedCategoryId = '';

  // Modal de Importação
  showImportModal = false;
  selectedFile: File | null = null;
  importTitle = '';
  importCategoryId = '';
  importTags = '';
  importSelectedProjectIds: string[] = [];
  isImporting = false;
  importError: string | null = null;

  ngOnInit(): void {
    this.api.getProjects().subscribe(p => this.projects.set(p));
    this.api.getCategories('Document').subscribe(c => this.categories.set(c));

    this.route.queryParams.subscribe(params => {
      if (params['projectId']) this.selectedProjectId = params['projectId'];
      if (params['categoryId']) this.selectedCategoryId = params['categoryId'];
      this.loadDocuments();
    });
  }

  loadDocuments(): void {
    this.api.getDocuments(this.selectedProjectId || undefined, this.selectedCategoryId || undefined).subscribe(docs => {
      this.documents.set(docs);
    });
  }

  selectCategory(categoryId: string): void {
    this.selectedCategoryId = categoryId;
    this.loadDocuments();
  }

  filteredDocuments(): TechDocument[] {
    const term = this.searchTerm.trim().toLowerCase();
    if (!term) return this.documents();
    return this.documents().filter(d => 
      d.title.toLowerCase().includes(term) ||
      d.contentMarkdown.toLowerCase().includes(term) ||
      (d.originalFileName && d.originalFileName.toLowerCase().includes(term)) ||
      d.tagNames.some(t => t.toLowerCase().includes(term))
    );
  }

  toggleFavorite(doc: TechDocument, event: MouseEvent): void {
    event.stopPropagation();
    this.api.toggleDocumentFavorite(doc.id).subscribe(res => {
      doc.isFavorite = res.isFavorite;
    });
  }

  retry(doc: TechDocument, event: MouseEvent): void {
    event.stopPropagation();
    doc.processingStatus = 'Pending';
    this.api.retryDocument(doc.id).subscribe({
      next: () => this.loadDocuments(),
      error: () => {
        doc.processingStatus = 'Failed';
      }
    });
  }

  getSourceTypeLabel(type: string): string {
    switch (type) {
      case 'Imported_PDF':  return 'PDF';
      case 'Imported_DOCX': return 'DOCX';
      case 'Imported_PPTX': return 'PPTX';
      default:              return 'Manual';
    }
  }

  getSourceTypeBadgeClass(type: string): string {
    switch (type) {
      case 'Imported_PDF':  return 'bg-rose-950/40 text-rose-300 border border-rose-800/40';
      case 'Imported_DOCX': return 'bg-blue-950/40 text-blue-300 border border-blue-800/40';
      case 'Imported_PPTX': return 'bg-amber-950/40 text-amber-300 border border-amber-800/40';
      default:              return 'bg-slate-800 text-slate-300 border border-slate-700';
    }
  }

  openImportModal(): void {
    this.showImportModal = true;
    this.selectedFile = null;
    this.importTitle = '';
    this.importCategoryId = '';
    this.importTags = '';
    this.importSelectedProjectIds = [];
    this.importError = null;
    this.isImporting = false;
  }

  closeImportModal(): void {
    this.showImportModal = false;
  }

  onFileSelected(event: any): void {
    const file = event.target.files?.[0];
    if (file) {
      this.selectedFile = file;
      if (!this.importTitle) {
        this.importTitle = file.name.replace(/\.[^/.]+$/, '');
      }
    }
  }

  toggleImportProject(projectId: string): void {
    const idx = this.importSelectedProjectIds.indexOf(projectId);
    if (idx >= 0) {
      this.importSelectedProjectIds.splice(idx, 1);
    } else {
      this.importSelectedProjectIds.push(projectId);
    }
  }

  submitImport(): void {
    if (!this.selectedFile) return;

    this.isImporting = true;
    this.importError = null;

    const tags = this.importTags
      .split(',')
      .map(t => t.trim())
      .filter(t => t.length > 0);

    this.api.importFile(
      this.selectedFile,
      this.importTitle || undefined,
      this.importCategoryId || undefined,
      this.importSelectedProjectIds,
      tags
    ).subscribe({
      next: () => {
        this.isImporting = false;
        this.closeImportModal();
        this.loadDocuments();
      },
      error: (err) => {
        this.isImporting = false;
        if (err.status === 409) {
          this.importError = err.error?.message || 'Este arquivo já foi importado anteriormente.';
        } else {
          this.importError = err.error?.message || 'Falha ao importar o arquivo. Tente novamente.';
        }
      }
    });
  }
}
