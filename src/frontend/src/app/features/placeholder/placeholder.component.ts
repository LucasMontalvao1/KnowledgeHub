import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-documents-placeholder',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center max-w-xl mx-auto space-y-4 animate-fade-in mt-12">
      <div class="w-12 h-12 bg-indigo-600/10 text-indigo-400 rounded-xl flex items-center justify-center mx-auto text-xl font-bold">
        Doc
      </div>
      <h2 class="text-xl font-bold text-slate-100">Documentações Técnicas</h2>
      <p class="text-xs text-slate-400 leading-relaxed">
        Este módulo será implementado na <strong>Sprint 3</strong>, trazendo o Editor Visual (Tiptap) com exportação nativa em Markdown, categorização de manuais e topologias.
      </p>
      <a routerLink="/procedures" class="inline-block px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-medium transition">
        Ver Procedimentos Operacionais
      </a>
    </div>
  `
})
export class DocumentsPlaceholderComponent {}

@Component({
  selector: 'app-assistant-placeholder',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center max-w-xl mx-auto space-y-4 animate-fade-in mt-12">
      <div class="w-12 h-12 bg-indigo-600/10 text-indigo-400 rounded-xl flex items-center justify-center mx-auto text-xl font-bold">
        AI
      </div>
      <h2 class="text-xl font-bold text-slate-100">Assistente IA (RAG)</h2>
      <p class="text-xs text-slate-400 leading-relaxed">
        O assistente de inteligência artificial será ativado na <strong>Sprint 6</strong>, conectando os embeddings locais com a síntese de respostas da Groq e citação de fontes com links diretos.
      </p>
      <a routerLink="/home" class="inline-block px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-medium transition">
        Voltar ao Início
      </a>
    </div>
  `
})
export class AssistantPlaceholderComponent {}
