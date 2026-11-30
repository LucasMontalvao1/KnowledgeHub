import { Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-rich-editor',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="border border-slate-700/80 rounded-xl overflow-hidden bg-slate-950 focus-within:border-indigo-500 transition">
      <!-- Toolbar Visual -->
      <div class="bg-slate-900 border-b border-slate-800 p-2 flex flex-wrap items-center justify-between gap-1 select-none">
        <div class="flex flex-wrap items-center gap-1">
          <!-- Headers -->
          <button type="button" (click)="insertHeading(1)" class="px-2 py-1 text-xs font-bold text-slate-300 hover:bg-slate-800 hover:text-white rounded" title="Título 1">H1</button>
          <button type="button" (click)="insertHeading(2)" class="px-2 py-1 text-xs font-bold text-slate-300 hover:bg-slate-800 hover:text-white rounded" title="Título 2">H2</button>
          <button type="button" (click)="insertHeading(3)" class="px-2 py-1 text-xs font-bold text-slate-300 hover:bg-slate-800 hover:text-white rounded" title="Título 3">H3</button>

          <span class="w-px h-4 bg-slate-800 mx-1"></span>

          <!-- Inline Styles -->
          <button type="button" (click)="wrapText('**', '**')" class="px-2 py-1 text-xs font-bold text-slate-300 hover:bg-slate-800 hover:text-white rounded" title="Negrito">B</button>
          <button type="button" (click)="wrapText('*', '*')" class="px-2 py-1 text-xs italic text-slate-300 hover:bg-slate-800 hover:text-white rounded" title="Itálico">I</button>
          <button type="button" (click)="wrapInlineCode()" class="px-2 py-1 text-xs font-mono text-slate-300 hover:bg-slate-800 hover:text-white rounded" title="Código Inline">&lt;/&gt;</button>

          <span class="w-px h-4 bg-slate-800 mx-1"></span>

          <!-- Lists -->
          <button type="button" (click)="insertPrefix('- ')" class="px-2 py-1 text-xs text-slate-300 hover:bg-slate-800 hover:text-white rounded flex items-center gap-1" title="Lista com Marcadores">
            • Lista
          </button>
          <button type="button" (click)="insertPrefix('1. ')" class="px-2 py-1 text-xs text-slate-300 hover:bg-slate-800 hover:text-white rounded flex items-center gap-1" title="Lista Numerada">
            1. Lista
          </button>

          <span class="w-px h-4 bg-slate-800 mx-1"></span>

          <!-- Code Block -->
          <button type="button" (click)="insertCodeBlock()" class="px-2 py-1 text-xs text-indigo-400 bg-indigo-950/40 hover:bg-indigo-900/40 rounded border border-indigo-800/40 font-mono" title="Bloco de Código">
            Bloco Código
          </button>

          <!-- Links & Images -->
          <button type="button" (click)="insertLink()" class="px-2 py-1 text-xs text-slate-300 hover:bg-slate-800 hover:text-white rounded" title="Inserir Link">
            🔗 Link
          </button>
          <button type="button" (click)="insertImage()" class="px-2 py-1 text-xs text-slate-300 hover:bg-slate-800 hover:text-white rounded" title="Inserir Imagem">
            🖼 Imagem
          </button>
        </div>

        <!-- Mode Toggle (Editor / Preview / Split) -->
        <div class="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
          <button type="button" (click)="activeTab.set('edit')" 
                  class="px-2.5 py-0.5 text-xs rounded transition"
                  [ngClass]="activeTab() === 'edit' ? 'bg-indigo-600 text-white font-medium' : 'text-slate-400 hover:text-slate-200'">
            Editor
          </button>
          <button type="button" (click)="activeTab.set('split')" 
                  class="px-2.5 py-0.5 text-xs rounded transition hidden md:block"
                  [ngClass]="activeTab() === 'split' ? 'bg-indigo-600 text-white font-medium' : 'text-slate-400 hover:text-slate-200'">
            Lado a Lado
          </button>
          <button type="button" (click)="activeTab.set('preview')" 
                  class="px-2.5 py-0.5 text-xs rounded transition"
                  [ngClass]="activeTab() === 'preview' ? 'bg-indigo-600 text-white font-medium' : 'text-slate-400 hover:text-slate-200'">
            Visualizar
          </button>
        </div>
      </div>

      <!-- Editor Body Area -->
      <div class="grid" [ngClass]="activeTab() === 'split' ? 'grid-cols-2 divide-x divide-slate-800' : 'grid-cols-1'">
        <!-- Textarea -->
        <div *ngIf="activeTab() === 'edit' || activeTab() === 'split'" class="p-3">
          <textarea #editorTextarea [(ngModel)]="content" (ngModelChange)="onContentChange($event)"
                    rows="16" placeholder="Escreva sua documentação técnica aqui..."
                    class="w-full h-full min-h-[350px] bg-transparent text-sm text-slate-100 placeholder-slate-600 focus:outline-none font-mono resize-y leading-relaxed"></textarea>
        </div>

        <!-- Live Preview -->
        <div *ngIf="activeTab() === 'preview' || activeTab() === 'split'" 
             class="p-5 max-h-[500px] overflow-y-auto prose prose-invert prose-sm max-w-none bg-slate-900/30">
          <div *ngIf="!content" class="text-xs text-slate-600 italic">O preview da sua documentação aparecerá aqui...</div>
          <div [innerHTML]="renderMarkdown(content)"></div>
        </div>
      </div>
    </div>
  `
})
export class RichEditorComponent {
  @Input() content = '';
  @Output() contentChange = new EventEmitter<string>();

  activeTab = signal<'edit' | 'split' | 'preview'>('split');

  onContentChange(value: string): void {
    this.content = value;
    this.contentChange.emit(value);
  }

  insertHeading(level: number): void {
    const prefix = '#'.repeat(level) + ' ';
    this.insertPrefix(prefix);
  }

  insertPrefix(prefix: string): void {
    this.content = (this.content ? this.content + '\n' : '') + prefix;
    this.contentChange.emit(this.content);
  }

  wrapText(before: string, after: string): void {
    this.content = (this.content || '') + `${before}texto${after}`;
    this.contentChange.emit(this.content);
  }

  wrapInlineCode(): void {
    const codeTick = String.fromCharCode(96); // backtick
    this.content = (this.content || '') + `${codeTick}codigo${codeTick}`;
    this.contentChange.emit(this.content);
  }

  insertCodeBlock(): void {
    const snippet = '\n```csharp\n// Digite seu código ou comando aqui\n```\n';
    this.content = (this.content || '') + snippet;
    this.contentChange.emit(this.content);
  }

  insertLink(): void {
    const link = '[Nome do Link](https://exemplo.com)';
    this.content = (this.content || '') + ' ' + link;
    this.contentChange.emit(this.content);
  }

  insertImage(): void {
    const img = '\n![Descrição da Imagem](url_da_imagem_ou_anexo)\n';
    this.content = (this.content || '') + img;
    this.contentChange.emit(this.content);
  }

  // Renderizador leve de Markdown para preview visual limpo
  renderMarkdown(md: string): string {
    if (!md) return '';

    let html = md
      // Escape básico
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // Headers
    html = html.replace(/^### (.*$)/gim, '<h3 class="text-base font-bold text-slate-100 mt-4 mb-2">$1</h3>');
    html = html.replace(/^## (.*$)/gim, '<h2 class="text-lg font-bold text-slate-100 mt-5 mb-2 pb-1 border-b border-slate-800">$1</h2>');
    html = html.replace(/^# (.*$)/gim, '<h1 class="text-xl font-bold text-slate-100 mt-6 mb-3 pb-2 border-b border-slate-800">$1</h1>');

    // Code blocks
    html = html.replace(/```([a-z0-9]*)\n([\s\S]*?)```/gim, '<pre class="bg-slate-950 p-4 rounded-xl border border-slate-800 font-mono text-xs text-indigo-200 overflow-x-auto my-3 leading-relaxed"><code>$2</code></pre>');

    // Inline code
    html = html.replace(/`([^`]+)`/gim, '<code class="bg-slate-800 text-indigo-300 px-1.5 py-0.5 rounded text-xs font-mono">$1</code>');

    // Bold / Italic
    html = html.replace(/\*\*([^*]+)\*\*/gim, '<strong class="font-bold text-slate-100">$1</strong>');
    html = html.replace(/\*([^*]+)\*/gim, '<em class="italic text-slate-200">$1</em>');

    // Links & Images
    html = html.replace(/!\[([^\]]*)\]\(([^)]+)\)/gim, '<img src="$2" alt="$1" class="rounded-xl border border-slate-800 max-h-80 my-3" />');
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/gim, '<a href="$2" target="_blank" class="text-indigo-400 underline hover:text-indigo-300">$1</a>');

    // Lists
    html = html.replace(/^\- (.*$)/gim, '<li class="ml-4 list-disc text-slate-300 text-sm">$1</li>');
    html = html.replace(/^[0-9]+\. (.*$)/gim, '<li class="ml-4 list-decimal text-slate-300 text-sm">$1</li>');

    // Line breaks
    html = html.replace(/\n\n/gim, '<div class="h-3"></div>');

    return html;
  }
}
