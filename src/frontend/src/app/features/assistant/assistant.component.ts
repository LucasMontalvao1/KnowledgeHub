import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { KnowledgeApiService } from '../../core/services/knowledge-api.service';
import { Project } from '../../core/models/models';

export interface AssistantSourceCitation {
  sourceId: string;
  sourceType: 'Document' | 'Procedure';
  sourceTitle: string;
  sourceReference?: string;
  excerpt: string;
  score: number;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  sources?: AssistantSourceCitation[];
  modelUsed?: string;
  timestamp: Date;
}

@Component({
  selector: 'app-assistant',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="flex flex-col h-[calc(100vh-4rem)] max-w-4xl mx-auto animate-fade-in">
      <!-- Header -->
      <div class="border-b border-slate-800 pb-4 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 class="text-2xl font-bold text-slate-100 flex items-center gap-2">
            <svg class="w-6 h-6 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
            </svg>
            Assistente IA
          </h1>
          <p class="text-xs text-slate-400 mt-1">
            Consulte suas documentações, manuais e procedimentos com busca híbrida (RRF) + Groq.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <!-- Filtro por Projeto -->
          <select [(ngModel)]="selectedProjectId"
                  class="px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-indigo-500">
            <option value="">Todos os Projetos</option>
            <option *ngFor="let proj of projects()" [value]="proj.id">{{ proj.name }}</option>
          </select>

          <button *ngIf="messages().length > 0" (click)="clearChat()"
                  class="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs rounded-lg transition">
            Limpar
          </button>
        </div>
      </div>

      <!-- Status Bar -->
      <div *ngIf="status()" class="mb-4 flex flex-wrap items-center gap-2 text-[11px]">
        <span class="px-2.5 py-1 rounded-md border flex items-center gap-1.5"
              [ngClass]="status()!.groqConfigured ? 'bg-emerald-950/30 border-emerald-800/40 text-emerald-300' : 'bg-amber-950/40 border-amber-800/50 text-amber-300'">
          <span class="w-1.5 h-1.5 rounded-full" [ngClass]="status()!.groqConfigured ? 'bg-emerald-400' : 'bg-amber-400'"></span>
          {{ status()!.groqConfigured ? 'Groq API Conectada (' + status()!.modelId + ')' : 'GROQ_API_KEY não configurada no ambiente' }}
        </span>

        <span class="px-2.5 py-1 rounded-md border flex items-center gap-1.5"
              [ngClass]="status()!.onnxModelLoaded ? 'bg-indigo-950/30 border-indigo-800/40 text-indigo-300' : 'bg-slate-900 border-slate-700 text-slate-400'">
          <span>{{ status()!.onnxModelLoaded ? 'Embeddings ONNX Locais Ativos' : 'Modo Fallback (ONNX não baixado)' }}</span>
        </span>
      </div>

      <!-- Aviso de Privacidade no Primeiro Uso -->
      <div *ngIf="!privacyAccepted()" class="bg-slate-900 border border-indigo-800/50 rounded-2xl p-6 my-auto shadow-xl space-y-4">
        <div class="flex items-start gap-3">
          <div class="p-2 bg-indigo-950/60 rounded-xl text-indigo-400 flex-shrink-0">
            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path>
            </svg>
          </div>
          <div class="space-y-2">
            <h2 class="text-base font-bold text-slate-100">Aviso de Privacidade e Funcionamento</h2>
            <p class="text-xs text-slate-300 leading-relaxed">
              A indexação e a pesquisa híbrida rodam <strong>100% localmente</strong> no seu PostgreSQL.
              Quando você faz uma pergunta aqui, apenas a sua pergunta e os <strong>trechos mais relevantes recuperados</strong> da sua base são enviados para a API externa da <strong>Groq</strong> para gerar a resposta.
            </p>
            <p class="text-xs text-slate-400 leading-relaxed">
              O Assistente é instruído a responder <strong>exclusivamente</strong> com base nas suas documentações e procedimentos, citando sempre as fontes utilizadas.
            </p>
          </div>
        </div>
        <div class="flex justify-end pt-2">
          <button (click)="acceptPrivacy()"
                  class="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg transition shadow-lg shadow-indigo-600/20">
            Entendi e desejo continuar
          </button>
        </div>
      </div>

      <!-- Área de Chat -->
      <ng-container *ngIf="privacyAccepted()">
        <div class="flex-1 overflow-y-auto space-y-4 pr-2 pb-4">
          <!-- Estado Inicial -->
          <div *ngIf="messages().length === 0" class="h-full flex flex-col items-center justify-center text-center space-y-5 py-10">
            <div class="w-12 h-12 rounded-2xl bg-indigo-950/60 border border-indigo-800/40 flex items-center justify-center text-indigo-400">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"></path>
              </svg>
            </div>
            <div class="max-w-md space-y-1">
              <h2 class="text-base font-semibold text-slate-200">Pergunte sobre sua base técnica</h2>
              <p class="text-xs text-slate-400">
                Busque soluções antigas, arquiteturas, comandos e passos registrados nos seus documentos e procedimentos.
              </p>
            </div>
            <div class="flex flex-wrap justify-center gap-2 max-w-lg">
              <button *ngFor="let suggestion of suggestions" (click)="askSuggestion(suggestion)"
                      class="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-xs text-slate-300 rounded-lg transition">
                {{ suggestion }}
              </button>
            </div>
          </div>

          <!-- Mensagens -->
          <div *ngFor="let msg of messages()" class="flex flex-col"
               [ngClass]="msg.role === 'user' ? 'items-end' : 'items-start'">
            <div class="max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed"
                 [ngClass]="msg.role === 'user'
                   ? 'bg-indigo-600 text-white rounded-br-sm'
                   : 'bg-slate-900 border border-slate-800 text-slate-200 rounded-bl-sm'">
              <div class="prose prose-invert prose-sm max-w-none" [innerHTML]="renderMarkdown(msg.content)"></div>

              <!-- Fontes Citadas -->
              <div *ngIf="msg.sources && msg.sources.length > 0" class="mt-4 pt-3 border-t border-slate-800 space-y-2">
                <p class="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Fontes consultadas ({{ msg.sources.length }})
                </p>
                <div class="grid grid-cols-1 gap-2">
                  <a *ngFor="let src of msg.sources"
                     [routerLink]="src.sourceType === 'Procedure' ? ['/procedures', src.sourceId] : ['/documents', src.sourceId]"
                     class="block p-2.5 bg-slate-950/60 hover:bg-slate-950 border border-slate-800 hover:border-indigo-700/60 rounded-xl transition text-xs">
                    <div class="flex items-center justify-between gap-2 mb-1">
                      <span class="font-semibold text-indigo-300 truncate">
                        {{ src.sourceType === 'Procedure' ? '⚙️' : '📄' }} {{ src.sourceTitle }}
                      </span>
                      <span *ngIf="src.sourceReference" class="text-[10px] px-1.5 py-0.5 bg-slate-800 text-slate-400 rounded font-mono flex-shrink-0">
                        {{ src.sourceReference }}
                      </span>
                    </div>
                    <p class="text-[11px] text-slate-400 line-clamp-2">{{ src.excerpt }}</p>
                  </a>
                </div>
              </div>
            </div>
          </div>

          <!-- Loading indicator -->
          <div *ngIf="isLoading()" class="flex items-start">
            <div class="bg-slate-900 border border-slate-800 rounded-2xl rounded-bl-sm px-4 py-3 text-xs text-slate-400 flex items-center gap-2.5">
              <span class="w-3.5 h-3.5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></span>
              <span>Buscando na base de conhecimento e formulando resposta...</span>
            </div>
          </div>
        </div>

        <!-- Input Form -->
        <form (submit)="sendMessage()" class="pt-3 border-t border-slate-800 flex items-center gap-3">
          <input type="text" [(ngModel)]="questionInput" name="questionInput"
                 [disabled]="isLoading()"
                 placeholder="Faça uma pergunta sobre sua documentação..."
                 class="flex-1 px-4 py-3 bg-slate-900 border border-slate-700 rounded-xl text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500" />
          <button type="submit" [disabled]="!questionInput.trim() || isLoading()"
                  class="px-5 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium rounded-xl transition flex items-center gap-2 shadow-lg shadow-indigo-600/20">
            <span>Enviar</span>
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"></path>
            </svg>
          </button>
        </form>
      </ng-container>
    </div>
  `
})
export class AssistantComponent implements OnInit {
  private readonly api = inject(KnowledgeApiService);
  private readonly privacyStorageKey = 'knowledgehub_ai_privacy_accepted';

  projects = signal<Project[]>([]);
  messages = signal<ChatMessage[]>([]);
  isLoading = signal(false);
  privacyAccepted = signal(false);
  status = signal<{ groqConfigured: boolean; modelId: string; onnxModelLoaded: boolean } | null>(null);

  selectedProjectId = '';
  questionInput = '';

  suggestions = [
    'Como funciona a integração do Extrator?',
    'Quais passos para reiniciar o serviço?',
    'Qual a topologia de conexão com o banco?'
  ];

  ngOnInit(): void {
    this.privacyAccepted.set(localStorage.getItem(this.privacyStorageKey) === 'true');
    this.api.getProjects().subscribe(p => this.projects.set(p));
    this.api.getAssistantStatus().subscribe({
      next: s => this.status.set(s),
      error: () => {}
    });
  }

  acceptPrivacy(): void {
    localStorage.setItem(this.privacyStorageKey, 'true');
    this.privacyAccepted.set(true);
  }

  askSuggestion(text: string): void {
    this.questionInput = text;
    this.sendMessage();
  }

  clearChat(): void {
    this.messages.set([]);
  }

  renderMarkdown(text: string): string {
    if (!text) return '';
    let html = text
      // Escape HTML entities first
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // Code blocks (``` ... ```)
    html = html.replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) =>
      `<pre class="bg-slate-950 border border-slate-800 rounded-lg p-3 my-2 overflow-x-auto"><code class="text-xs text-indigo-200 font-mono">${code.trim()}</code></pre>`
    );

    // Inline code
    html = html.replace(/`([^`]+)`/g, '<code class="bg-slate-800 text-indigo-300 px-1.5 py-0.5 rounded text-xs font-mono">$1</code>');

    // Headers
    html = html.replace(/^### (.+)$/gm, '<h3 class="text-sm font-bold text-slate-200 mt-3 mb-1">$1</h3>');
    html = html.replace(/^## (.+)$/gm, '<h2 class="text-base font-bold text-slate-100 mt-4 mb-2">$1</h2>');
    html = html.replace(/^# (.+)$/gm, '<h1 class="text-lg font-bold text-slate-100 mt-4 mb-2">$1</h1>');

    // Bold and italic
    html = html.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong class="text-slate-100 font-semibold">$1</strong>');
    html = html.replace(/\*(.+?)\*/g, '<em class="text-slate-300">$1</em>');

    // Unordered lists
    html = html.replace(/^(\s*[-*+] .+)(\n\s*[-*+] .+)*/gm, (match) => {
      const items = match.trim().split('\n').map(line =>
        `<li class="ml-4">${line.replace(/^\s*[-*+] /, '')}</li>`
      ).join('');
      return `<ul class="list-disc list-inside space-y-1 my-2 text-slate-200">${items}</ul>`;
    });

    // Ordered lists
    html = html.replace(/^(\s*\d+\. .+)(\n\s*\d+\. .+)*/gm, (match) => {
      const items = match.trim().split('\n').map(line =>
        `<li class="ml-4">${line.replace(/^\s*\d+\. /, '')}</li>`
      ).join('');
      return `<ol class="list-decimal list-inside space-y-1 my-2 text-slate-200">${items}</ol>`;
    });

    // Horizontal rules
    html = html.replace(/^---+$/gm, '<hr class="border-slate-700 my-3" />');

    // Paragraphs: wrap lines separated by blank lines
    html = html.replace(/\n{2,}/g, '</p><p class="mt-2">');
    html = html.replace(/\n/g, '<br/>');
    html = `<p>${html}</p>`;

    // Clean up empty paragraphs
    html = html.replace(/<p[^>]*>\s*<\/p>/g, '');

    return html;
  }

  sendMessage(): void {
    const q = this.questionInput.trim();
    if (!q || this.isLoading()) return;

    const history = this.messages().map(m => ({ role: m.role, content: m.content }));

    this.messages.update(msgs => [...msgs, { role: 'user', content: q, timestamp: new Date() }]);
    this.questionInput = '';
    this.isLoading.set(true);

    this.api.askAssistant(q, this.selectedProjectId || undefined, history).subscribe({
      next: res => {
        this.messages.update(msgs => [
          ...msgs,
          {
            role: 'assistant',
            content: res.answer,
            sources: res.sources,
            modelUsed: res.modelUsed,
            timestamp: new Date()
          }
        ]);
        this.isLoading.set(false);
      },
      error: err => {
        const msg = err.error?.message || 'Erro ao consultar o Assistente IA. Verifique se o backend está rodando.';
        this.messages.update(msgs => [
          ...msgs,
          { role: 'assistant', content: `⚠️ ${msg}`, timestamp: new Date() }
        ]);
        this.isLoading.set(false);
      }
    });
  }
}
