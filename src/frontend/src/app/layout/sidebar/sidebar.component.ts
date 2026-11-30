import { Component, inject, OnInit, signal, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { KnowledgeApiService } from '../../core/services/knowledge-api.service';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <aside class="w-64 bg-slate-900 border-r border-slate-800 flex flex-col h-screen fixed left-0 top-0 select-none z-20">
      <!-- Logo / Header -->
      <div class="h-16 flex items-center px-6 border-b border-slate-800 gap-3">
        <div class="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center font-bold text-white shadow-md shadow-indigo-500/20">
          K
        </div>
        <div>
          <h1 class="text-sm font-semibold tracking-wide text-slate-100">Knowledge Hub</h1>
          <p class="text-[11px] text-slate-400">Organizador Pessoal</p>
        </div>
      </div>

      <!-- Quick Search Trigger -->
      <div class="p-4">
        <button
          (click)="openSearch.emit()"
          class="w-full flex items-center justify-between px-3 py-2 text-xs text-slate-400 bg-slate-800/80 hover:bg-slate-800 hover:text-slate-200 rounded-lg border border-slate-700/60 transition"
        >
          <span class="flex items-center gap-2">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
            </svg>
            Pesquisar...
          </span>
          <kbd class="px-1.5 py-0.5 text-[10px] font-mono bg-slate-900 border border-slate-700 rounded text-slate-400">Ctrl K</kbd>
        </button>
      </div>

      <!-- Navigation Links -->
      <nav class="flex-1 px-3 space-y-1 overflow-y-auto">
        <a routerLink="/home" routerLinkActive="bg-indigo-600/10 text-indigo-400 font-medium border-l-2 border-indigo-500"
           class="flex items-center gap-3 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800/60 hover:text-white rounded-lg transition">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"></path>
          </svg>
          Início
        </a>

        <a routerLink="/projects" routerLinkActive="bg-indigo-600/10 text-indigo-400 font-medium border-l-2 border-indigo-500"
           class="flex items-center gap-3 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800/60 hover:text-white rounded-lg transition">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path>
          </svg>
          Projetos
        </a>

        <a routerLink="/procedures" routerLinkActive="bg-indigo-600/10 text-indigo-400 font-medium border-l-2 border-indigo-500"
           class="flex items-center gap-3 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800/60 hover:text-white rounded-lg transition">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4"></path>
          </svg>
          Procedimentos
        </a>

        <a routerLink="/documents" routerLinkActive="bg-indigo-600/10 text-indigo-400 font-medium border-l-2 border-indigo-500"
           class="flex items-center gap-3 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800/60 hover:text-white rounded-lg transition">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
          </svg>
          Documentações
        </a>

        <a routerLink="/tickets" routerLinkActive="bg-indigo-600/10 text-indigo-400 font-medium border-l-2 border-indigo-500"
           class="flex items-center gap-3 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800/60 hover:text-white rounded-lg transition">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"></path>
          </svg>
          Tickets Jira
        </a>

        <div class="pt-4 pb-2 px-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
          Inteligência
        </div>

        <a routerLink="/assistant" routerLinkActive="bg-indigo-600/10 text-indigo-400 font-medium border-l-2 border-indigo-500"
           class="flex items-center gap-3 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800/60 hover:text-white rounded-lg transition">
          <svg class="w-4 h-4 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
          </svg>
          Assistente IA
        </a>
      </nav>

      <!-- Status Footer -->
      <div class="p-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
        <div class="flex items-center gap-2">
          <span class="w-2 h-2 rounded-full" [ngClass]="isApiOnline() ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'"></span>
          <span>{{ isApiOnline() ? 'Backend Conectado' : 'API Desconectada' }}</span>
        </div>
      </div>
    </aside>
  `
})
export class SidebarComponent implements OnInit {
  private readonly api = inject(KnowledgeApiService);
  isApiOnline = signal<boolean>(false);

  @Output() openSearch = new EventEmitter<void>();

  ngOnInit(): void {
    this.api.getHealth().subscribe({
      next: (res) => this.isApiOnline.set(res?.status === 'Healthy'),
      error: () => this.isApiOnline.set(false)
    });
  }
}
