import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { KnowledgeApiService } from '../../../core/services/knowledge-api.service';
import { Procedure, ProcedureAttachment } from '../../../core/models/models';

@Component({
  selector: 'app-procedure-detail',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="space-y-6 max-w-4xl animate-fade-in" *ngIf="procedure(); else loading">
      <!-- Breadcrumb & Actions Header -->
      <div class="flex items-center justify-between border-b border-slate-800 pb-4">
        <a routerLink="/procedures" class="text-xs text-indigo-400 hover:underline flex items-center gap-1">
          &larr; Voltar para Procedimentos
        </a>
        <div class="flex items-center gap-2">
          <button (click)="toggleFavorite()" class="p-2 text-slate-400 hover:text-amber-400 rounded-lg hover:bg-slate-900 transition" title="Favoritar">
            <span class="text-base" [ngClass]="procedure()?.isFavorite ? 'text-amber-400' : 'text-slate-500'">★</span>
          </button>
          <a [routerLink]="['/procedures', procedure()?.id, 'edit']" 
             class="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg transition">
            Editar
          </a>
          <button (click)="deleteProcedure()" 
                  class="px-3 py-1.5 bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 text-xs font-medium rounded-lg transition border border-rose-800/40">
            Excluir
          </button>
        </div>
      </div>

      <!-- Title & Badges -->
      <div class="space-y-3">
        <h1 class="text-2xl font-bold text-slate-100">{{ procedure()?.title }}</h1>
        <div class="flex flex-wrap items-center gap-2">
          <span *ngIf="procedure()?.categoryName" class="text-xs px-2.5 py-1 bg-slate-800 text-slate-300 rounded-md border border-slate-700">
            {{ procedure()?.categoryName }}
          </span>
          <span *ngFor="let tag of procedure()?.tagNames" class="text-xs px-2.5 py-1 bg-indigo-950/40 text-indigo-300 rounded-md border border-indigo-800/30">
            #{{ tag }}
          </span>
          <span class="text-xs text-slate-400 ml-auto font-mono">
            Atualizado: {{ procedure()?.updatedAt | date:'dd/MM/yyyy HH:mm' }}
          </span>
        </div>
        <p *ngIf="procedure()?.description" class="text-sm text-slate-300 bg-slate-900/70 border border-slate-800/80 p-4 rounded-xl leading-relaxed">
          {{ procedure()?.description }}
        </p>
      </div>

      <!-- Pré-requisitos -->
      <div *ngIf="procedure()?.prerequisites" class="space-y-2">
        <h2 class="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
          <span class="w-1.5 h-1.5 bg-indigo-500 rounded-full"></span>
          Pré-requisitos
        </h2>
        <div class="bg-slate-900 border border-slate-800 p-4 rounded-xl text-xs text-slate-300 leading-relaxed whitespace-pre-line">
          {{ procedure()?.prerequisites }}
        </div>
      </div>

      <!-- Passo a Passo -->
      <div class="space-y-2">
        <h2 class="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
          <span class="w-1.5 h-1.5 bg-emerald-500 rounded-full"></span>
          Instruções e Passo a Passo
        </h2>
        <div class="bg-slate-900 border border-slate-800 p-5 rounded-xl text-sm text-slate-200 leading-relaxed whitespace-pre-line">
          {{ procedure()?.stepsMarkdown }}
        </div>
      </div>

      <!-- Comandos e Código -->
      <div *ngIf="procedure()?.codeExamples" class="space-y-2">
        <div class="flex items-center justify-between">
          <h2 class="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
            <span class="w-1.5 h-1.5 bg-amber-500 rounded-full"></span>
            Comandos & Exemplos de Código
          </h2>
          <button (click)="copyCode()" class="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition">
            {{ copied() ? '✓ Copiado!' : 'Copiar comandos' }}
          </button>
        </div>
        <div class="relative bg-slate-950 border border-slate-800 rounded-xl p-4 overflow-x-auto">
          <pre class="text-xs text-indigo-200 font-mono leading-relaxed whitespace-pre">{{ procedure()?.codeExamples }}</pre>
        </div>
      </div>

      <!-- Observações -->
      <div *ngIf="procedure()?.notes" class="space-y-2">
        <h2 class="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
          <span class="w-1.5 h-1.5 bg-sky-500 rounded-full"></span>
          Observações & Cuidados
        </h2>
        <div class="bg-amber-950/20 border border-amber-900/40 p-4 rounded-xl text-xs text-amber-200/90 leading-relaxed whitespace-pre-line">
          {{ procedure()?.notes }}
        </div>
      </div>

      <!-- Anexos e Imagens -->
      <div class="space-y-3 pt-4 border-t border-slate-800">
        <div class="flex items-center justify-between">
          <h2 class="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
            Anexos e Capturas de Tela ({{ attachments().length }})
          </h2>
          <label class="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs rounded-lg cursor-pointer transition font-medium">
            + Adicionar Arquivo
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
              <span class="text-[10px] text-slate-400">({{ (att.fileSize / 1024).toFixed(1) }} KB)</span>
            </div>
            <button (click)="deleteAttachment(att.id)" class="text-slate-400 hover:text-rose-400 p-1 transition" title="Excluir">
              &times;
            </button>
          </div>
        </div>
        <ng-template #noAttachments>
          <p class="text-xs text-slate-400 italic">Nenhum print ou arquivo de apoio anexado a este procedimento.</p>
        </ng-template>
      </div>
    </div>

    <ng-template #loading>
      <div class="p-12 text-center text-slate-400 text-sm">Carregando procedimento...</div>
    </ng-template>
  `
})
export class ProcedureDetailComponent implements OnInit {
  private readonly api = inject(KnowledgeApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  procedure = signal<Procedure | null>(null);
  attachments = signal<ProcedureAttachment[]>([]);
  copied = signal<boolean>(false);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadProcedure(id);
    }
  }

  loadProcedure(id: string): void {
    this.api.getProcedureById(id).subscribe(proc => {
      this.procedure.set(proc);
      this.loadAttachments(id);
    });
  }

  loadAttachments(procedureId: string): void {
    this.api.getProcedureAttachments(procedureId).subscribe(atts => {
      this.attachments.set(atts);
    });
  }

  toggleFavorite(): void {
    const proc = this.procedure();
    if (!proc) return;
    this.api.toggleProcedureFavorite(proc.id).subscribe(res => {
      this.procedure.set({ ...proc, isFavorite: res.isFavorite });
    });
  }

  copyCode(): void {
    const code = this.procedure()?.codeExamples;
    if (!code) return;
    navigator.clipboard.writeText(code).then(() => {
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    });
  }

  onFileSelected(event: any): void {
    const file: File = event.target.files[0];
    const procId = this.procedure()?.id;
    if (file && procId) {
      this.api.uploadProcedureAttachment(procId, file).subscribe(() => {
        this.loadAttachments(procId);
      });
    }
  }

  deleteAttachment(attachmentId: string): void {
    if (confirm('Excluir este anexo?')) {
      this.api.deleteProcedureAttachment(attachmentId).subscribe(() => {
        const procId = this.procedure()?.id;
        if (procId) this.loadAttachments(procId);
      });
    }
  }

  getFileUrl(path: string): string {
    return this.api.getFileUrl(path);
  }

  deleteProcedure(): void {
    const proc = this.procedure();
    if (!proc) return;
    if (confirm(`Tem certeza que deseja excluir o procedimento "${proc.title}"?`)) {
      this.api.deleteProcedure(proc.id).subscribe(() => {
        this.router.navigate(['/procedures']);
      });
    }
  }
}
