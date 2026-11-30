import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { KnowledgeApiService } from '../../../core/services/knowledge-api.service';
import { TechDocument, DocumentAttachment } from '../../../core/models/models';

@Component({
  selector: 'app-document-detail',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="space-y-6 max-w-4xl animate-fade-in" *ngIf="document(); else loading">
      <!-- Top Action Bar -->
      <div class="flex items-center justify-between border-b border-slate-800 pb-4">
        <a routerLink="/documents" class="text-xs text-indigo-400 hover:underline flex items-center gap-1">
          &larr; Voltar para Documentações
        </a>
        <div class="flex items-center gap-2">
          <button (click)="toggleFavorite()" class="p-2 text-slate-400 hover:text-amber-400 rounded-lg hover:bg-slate-900 transition" title="Favoritar">
            <span class="text-base" [ngClass]="document()?.isFavorite ? 'text-amber-400' : 'text-slate-500'">★</span>
          </button>
          <a [routerLink]="['/documents', document()?.id, 'edit']" 
             class="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg transition">
            Editar
          </a>
          <button (click)="deleteDocument()" 
                  class="px-3 py-1.5 bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 text-xs font-medium rounded-lg transition border border-rose-800/40">
            Excluir
          </button>
        </div>
      </div>

      <!-- Header Info -->
      <div class="space-y-3">
        <div class="flex flex-wrap items-center gap-2">
          <span *ngIf="document()?.categoryName" class="text-xs px-2.5 py-1 bg-slate-800 text-slate-300 rounded-md border border-slate-700 font-medium">
            {{ document()?.categoryName }}
          </span>
          <span class="text-xs px-2.5 py-1 rounded-md font-mono font-medium"
                [ngClass]="getSourceTypeBadgeClass(document()?.sourceType || '')">
            {{ getSourceTypeLabel(document()?.sourceType || '') }}
          </span>
          <span *ngFor="let tag of document()?.tagNames" class="text-xs px-2.5 py-1 bg-indigo-950/40 text-indigo-300 rounded-md border border-indigo-800/30">
            #{{ tag }}
          </span>
          <span class="text-xs text-slate-500 ml-auto font-mono">
            Atualizado: {{ document()?.updatedAt | date:'dd/MM/yyyy HH:mm' }}
          </span>
        </div>
        <h1 class="text-3xl font-extrabold text-slate-100 tracking-tight">{{ document()?.title }}</h1>
      </div>

      <!-- Status Banner (para arquivos importados) -->
      <div *ngIf="document()?.processingStatus === 'Pending'" class="p-4 bg-amber-950/30 border border-amber-800/40 rounded-xl flex items-center justify-between text-xs text-amber-300 animate-pulse">
        <div class="flex items-center gap-2">
          <span>⏳</span>
          <span>Documento na fila de extração de texto e indexação vetorial.</span>
        </div>
        <button (click)="loadDocument(document()!.id)" class="px-2.5 py-1 bg-amber-900/50 hover:bg-amber-900 text-amber-200 rounded font-medium transition">
          Atualizar status
        </button>
      </div>

      <div *ngIf="document()?.processingStatus === 'Processing'" class="p-4 bg-indigo-950/30 border border-indigo-800/40 rounded-xl flex items-center justify-between text-xs text-indigo-300">
        <div class="flex items-center gap-2.5">
          <span class="w-3.5 h-3.5 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin"></span>
          <span>Processando arquivo e gerando embeddings semânticos...</span>
        </div>
        <button (click)="loadDocument(document()!.id)" class="px-2.5 py-1 bg-indigo-900/50 hover:bg-indigo-900 text-indigo-200 rounded font-medium transition">
          Atualizar status
        </button>
      </div>

      <div *ngIf="document()?.processingStatus === 'Failed'" class="p-4 bg-rose-950/40 border border-rose-800/50 rounded-xl flex items-center justify-between text-xs text-rose-300">
        <div class="flex items-center gap-2">
          <span>⚠️</span>
          <div>
            <p class="font-semibold">Falha no processamento do arquivo:</p>
            <p class="text-rose-400 mt-0.5">{{ document()?.processingError || 'Erro desconhecido.' }}</p>
          </div>
        </div>
        <button (click)="retryProcessing()" [disabled]="isRetrying" 
                class="px-3 py-1.5 bg-rose-900/60 hover:bg-rose-900 text-rose-200 rounded-lg font-medium transition flex items-center gap-1.5 flex-shrink-0">
          <span *ngIf="isRetrying" class="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
          ↺ Tentar Novamente
        </button>
      </div>

      <!-- Arquivo Original Importado -->
      <div *ngIf="document()?.originalFileName" class="p-4 bg-slate-900/60 border border-slate-800 rounded-xl flex items-center justify-between text-xs">
        <div class="flex items-center gap-3">
          <svg class="w-5 h-5 text-indigo-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"></path>
          </svg>
          <div>
            <p class="font-medium text-slate-200">{{ document()?.originalFileName }}</p>
            <p class="text-[11px] text-slate-500 mt-0.5">
              Tamanho: {{ ((document()?.originalFileSize || 0) / 1024).toFixed(1) }} KB
              <span *ngIf="document()?.fileHashSha256" class="font-mono ml-2">SHA256: {{ document()?.fileHashSha256?.slice(0, 12) }}...</span>
            </p>
          </div>
        </div>
        <a *ngIf="document()?.originalFilePath" [href]="getFileUrl(document()!.originalFilePath!)" target="_blank"
           class="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg font-medium transition">
          Baixar Arquivo
        </a>
      </div>

      <!-- Document Content Body (Rendered Markdown) -->
      <article class="bg-slate-900/80 border border-slate-800 p-8 rounded-2xl shadow-xl leading-relaxed">
        <div *ngIf="document()?.contentMarkdown" [innerHTML]="renderMarkdown(document()?.contentMarkdown || '')"></div>
        <div *ngIf="!document()?.contentMarkdown" class="text-sm text-slate-500 italic text-center py-6">
          <span *ngIf="document()?.processingStatus === 'Completed'">Este arquivo foi indexado e vetorizado para pesquisa com sucesso.</span>
          <span *ngIf="document()?.processingStatus !== 'Completed'">Conteúdo em processamento.</span>
        </div>
      </article>

      <!-- Attachments Section -->
      <div class="space-y-3 pt-6 border-t border-slate-800">
        <div class="flex items-center justify-between">
          <h2 class="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
            Anexos e Diagramas ({{ attachments().length }})
          </h2>
          <label class="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs rounded-lg cursor-pointer transition font-medium">
            + Adicionar Arquivo / Print
            <input type="file" (change)="onFileSelected($event)" class="hidden" />
          </label>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3" *ngIf="attachments().length > 0; else noAttachments">
          <div *ngFor="let att of attachments()" 
               class="bg-slate-900 border border-slate-800 p-3 rounded-xl flex items-center justify-between text-xs">
            <div class="flex items-center gap-2.5 truncate">
              <svg class="w-4 h-4 text-slate-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"></path>
              </svg>
              <a [href]="getFileUrl(att.filePath)" target="_blank" class="truncate font-medium text-slate-200 hover:text-indigo-400 hover:underline">
                {{ att.fileName }}
              </a>
              <span class="text-[10px] text-slate-500">({{ (att.fileSize / 1024).toFixed(1) }} KB)</span>
            </div>
            <button (click)="deleteAttachment(att.id)" class="text-slate-400 hover:text-rose-400 p-1 transition" title="Excluir">
              &times;
            </button>
          </div>
        </div>
        <ng-template #noAttachments>
          <p class="text-xs text-slate-500 italic">Nenhum anexo inserido nesta documentação.</p>
        </ng-template>
      </div>
    </div>

    <ng-template #loading>
      <div class="p-12 text-center text-slate-400 text-sm">Carregando documentação...</div>
    </ng-template>
  `
})
export class DocumentDetailComponent implements OnInit {
  private readonly api = inject(KnowledgeApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  document = signal<TechDocument | null>(null);
  attachments = signal<DocumentAttachment[]>([]);
  isRetrying = false;

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadDocument(id);
    }
  }

  loadDocument(id: string): void {
    this.api.getDocumentById(id).subscribe(doc => {
      this.document.set(doc);
      this.loadAttachments(id);
    });
  }

  loadAttachments(docId: string): void {
    this.api.getDocumentAttachments(docId).subscribe(atts => {
      this.attachments.set(atts);
    });
  }

  toggleFavorite(): void {
    const doc = this.document();
    if (!doc) return;
    this.api.toggleDocumentFavorite(doc.id).subscribe(res => {
      this.document.set({ ...doc, isFavorite: res.isFavorite });
    });
  }

  retryProcessing(): void {
    const doc = this.document();
    if (!doc) return;
    this.isRetrying = true;
    this.api.retryDocument(doc.id).subscribe({
      next: () => {
        this.isRetrying = false;
        this.loadDocument(doc.id);
      },
      error: () => {
        this.isRetrying = false;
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

  onFileSelected(event: any): void {
    const file: File = event.target.files[0];
    const docId = this.document()?.id;
    if (file && docId) {
      this.api.uploadDocumentAttachment(docId, file).subscribe(() => {
        this.loadAttachments(docId);
      });
    }
  }

  deleteAttachment(attachmentId: string): void {
    if (confirm('Excluir este anexo?')) {
      this.api.deleteDocumentAttachment(attachmentId).subscribe(() => {
        const docId = this.document()?.id;
        if (docId) this.loadAttachments(docId);
      });
    }
  }

  getFileUrl(path: string): string {
    return this.api.getFileUrl(path);
  }

  deleteDocument(): void {
    const doc = this.document();
    if (!doc) return;
    if (confirm(`Tem certeza que deseja excluir a documentação "${doc.title}"?`)) {
      this.api.deleteDocument(doc.id).subscribe(() => {
        this.router.navigate(['/documents']);
      });
    }
  }

  renderMarkdown(md: string): string {
    if (!md) return '';

    let html = md
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    html = html.replace(/^### (.*$)/gim, '<h3 class="text-base font-bold text-slate-100 mt-5 mb-2">$1</h3>');
    html = html.replace(/^## (.*$)/gim, '<h2 class="text-xl font-bold text-slate-100 mt-6 mb-3 pb-1 border-b border-slate-800">$1</h2>');
    html = html.replace(/^# (.*$)/gim, '<h1 class="text-2xl font-bold text-slate-100 mt-7 mb-4 pb-2 border-b border-slate-800">$1</h1>');

    html = html.replace(/```([a-z0-9]*)\n([\s\S]*?)```/gim, '<pre class="bg-slate-950 p-4 rounded-xl border border-slate-800 font-mono text-xs text-indigo-200 overflow-x-auto my-4 leading-relaxed"><code>$2</code></pre>');
    html = html.replace(/`([^`]+)`/gim, '<code class="bg-slate-800 text-indigo-300 px-1.5 py-0.5 rounded text-xs font-mono">$1</code>');

    html = html.replace(/\*\*([^*]+)\*\*/gim, '<strong class="font-bold text-slate-100">$1</strong>');
    html = html.replace(/\*([^*]+)\*/gim, '<em class="italic text-slate-200">$1</em>');

    html = html.replace(/!\[([^\]]*)\]\(([^)]+)\)/gim, '<img src="$2" alt="$1" class="rounded-xl border border-slate-800 max-h-96 my-4 shadow-lg" />');
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/gim, '<a href="$2" target="_blank" class="text-indigo-400 underline hover:text-indigo-300">$1</a>');

    html = html.replace(/^\- (.*$)/gim, '<li class="ml-4 list-disc text-slate-300 text-sm mb-1">$1</li>');
    html = html.replace(/^[0-9]+\. (.*$)/gim, '<li class="ml-4 list-decimal text-slate-300 text-sm mb-1">$1</li>');

    html = html.replace(/\n\n/gim, '<div class="h-3"></div>');
    return html;
  }
}
