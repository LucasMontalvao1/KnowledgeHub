import {
  Component, inject, signal, computed, OnInit, OnDestroy,
  HostListener, ElementRef, ViewChild, AfterViewInit
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { KnowledgeApiService } from '../../core/services/knowledge-api.service';
import { Subject, debounceTime, distinctUntilChanged, switchMap, of } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

export interface SearchResultItem {
  id: string;
  type: 'Document' | 'Procedure' | 'Ticket' | 'Project';
  title: string;
  snippet: string;
  score: number;
  projectId?: string;
  projectName?: string;
  reference?: string;
  jiraUrl?: string;
}

interface GroupedResults {
  type: string;
  label: string;
  icon: string;
  items: SearchResultItem[];
}

@Component({
  selector: 'app-quick-search',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <!-- Overlay -->
    <div
      *ngIf="isOpen()"
      class="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4"
      (click)="close()"
    >
      <!-- Modal Container -->
      <div
        class="relative w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl shadow-black/60 overflow-hidden animate-fade-in"
        (click)="$event.stopPropagation()"
      >
        <!-- Input de Busca -->
        <div class="flex items-center gap-3 px-4 py-3 border-b border-slate-800">
          <svg class="w-5 h-5 text-slate-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
              d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z"/>
          </svg>
          <input
            #searchInput
            type="text"
            [(ngModel)]="query"
            (ngModelChange)="onQueryChange($event)"
            (keydown)="onKeyDown($event)"
            placeholder="Buscar documentações, procedimentos, tickets, projetos..."
            class="flex-1 bg-transparent text-slate-100 text-sm placeholder-slate-500 outline-none"
            autocomplete="off"
            spellcheck="false"
          />
          <div *ngIf="isLoading()" class="w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin flex-shrink-0"></div>
          <kbd class="hidden sm:block text-[10px] text-slate-500 border border-slate-700 rounded px-1.5 py-0.5 font-mono flex-shrink-0">ESC</kbd>
        </div>

        <!-- Resultados -->
        <div class="max-h-[60vh] overflow-y-auto" *ngIf="query.length > 0">

          <!-- Estado vazio -->
          <div *ngIf="!isLoading() && flatResults().length === 0 && query.length >= 2"
               class="p-8 text-center text-sm text-slate-500">
            Nenhum resultado para "<span class="text-slate-300">{{ query }}</span>"
          </div>

          <!-- Resultados agrupados -->
          <div *ngFor="let group of groupedResults()">
            <div class="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 bg-slate-950/40 border-b border-slate-800/60 flex items-center gap-2">
              <span>{{ group.icon }}</span>
              <span>{{ group.label }}</span>
              <span class="ml-auto font-normal normal-case text-slate-600">{{ group.items.length }} resultado{{ group.items.length !== 1 ? 's' : '' }}</span>
            </div>

            <button
              *ngFor="let item of group.items; let i = index"
              class="w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-slate-800/60 transition border-b border-slate-800/30 last:border-0"
              [class.bg-slate-800]="isSelected(item)"
              (click)="navigateTo(item)"
              (mouseenter)="hoveredId.set(item.id)"
            >
              <!-- Ícone do tipo -->
              <span class="mt-0.5 text-base flex-shrink-0">{{ getTypeIcon(item.type) }}</span>

              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-sm font-medium text-slate-100 truncate">{{ item.title }}</span>
                  <span *ngIf="item.reference"
                        class="text-[10px] px-1.5 py-0.5 bg-slate-700 text-slate-400 rounded font-mono flex-shrink-0">
                    {{ item.reference }}
                  </span>
                  <span *ngIf="item.projectName"
                        class="text-[10px] px-1.5 py-0.5 bg-indigo-950/60 text-indigo-400 rounded flex-shrink-0">
                    {{ item.projectName }}
                  </span>
                </div>
                <p *ngIf="item.snippet" class="text-xs text-slate-500 mt-0.5 line-clamp-1">{{ item.snippet }}</p>
              </div>

              <!-- Seta de navegação -->
              <svg *ngIf="isSelected(item)" class="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/>
              </svg>
            </button>
          </div>
        </div>

        <!-- Dica inicial (query vazia) -->
        <div *ngIf="query.length === 0" class="p-6 text-center space-y-3">
          <p class="text-xs text-slate-500">Digite para buscar em todos os seus conhecimentos</p>
          <div class="flex justify-center gap-4 text-xs text-slate-600">
            <span>📄 Documentações</span>
            <span>⚙️ Procedimentos</span>
            <span>🎫 Tickets</span>
            <span>📁 Projetos</span>
          </div>
        </div>

        <!-- Footer com dicas de teclado -->
        <div class="border-t border-slate-800 px-4 py-2 flex items-center gap-4 text-[10px] text-slate-600">
          <span><kbd class="border border-slate-700 rounded px-1 py-0.5 font-mono text-slate-500">↑↓</kbd> Navegar</span>
          <span><kbd class="border border-slate-700 rounded px-1 py-0.5 font-mono text-slate-500">Enter</kbd> Abrir</span>
          <span><kbd class="border border-slate-700 rounded px-1 py-0.5 font-mono text-slate-500">Esc</kbd> Fechar</span>
          <span class="ml-auto">{{ flatResults().length }} resultado{{ flatResults().length !== 1 ? 's' : '' }}</span>
        </div>
      </div>
    </div>
  `
})
export class QuickSearchComponent implements OnInit, OnDestroy, AfterViewInit {
  private readonly api = inject(KnowledgeApiService);
  private readonly router = inject(Router);

  @ViewChild('searchInput') searchInput!: ElementRef<HTMLInputElement>;

  isOpen = signal(false);
  query = '';
  isLoading = signal(false);
  results = signal<SearchResultItem[]>([]);
  hoveredId = signal<string | null>(null);
  selectedIndex = signal(-1);

  private readonly querySubject = new Subject<string>();
  private readonly destroy$ = new Subject<void>();

  flatResults = computed(() => this.results());

  groupedResults = computed<GroupedResults[]>(() => {
    const items = this.results();
    const groups: { [key: string]: GroupedResults } = {
      Ticket:    { type: 'Ticket',    label: 'Tickets',        icon: '🎫', items: [] },
      Document:  { type: 'Document',  label: 'Documentações',  icon: '📄', items: [] },
      Procedure: { type: 'Procedure', label: 'Procedimentos',  icon: '⚙️', items: [] },
      Project:   { type: 'Project',   label: 'Projetos',       icon: '📁', items: [] },
    };

    for (const item of items) {
      if (groups[item.type]) {
        groups[item.type].items.push(item);
      }
    }

    return Object.values(groups).filter(g => g.items.length > 0);
  });

  ngOnInit(): void {
    this.querySubject.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      switchMap(q => {
        if (q.length < 2) {
          this.results.set([]);
          this.isLoading.set(false);
          return of(null);
        }
        this.isLoading.set(true);
        return this.api.search(q);
      }),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (res) => {
        if (res) {
          this.results.set(res.items || []);
        }
        this.isLoading.set(false);
        this.selectedIndex.set(-1);
      },
      error: () => {
        this.isLoading.set(false);
        this.results.set([]);
      }
    });
  }

  ngAfterViewInit(): void {
    // Nada a fazer aqui — o foco é dado quando o modal abre
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  open(): void {
    this.isOpen.set(true);
    this.query = '';
    this.results.set([]);
    this.selectedIndex.set(-1);
    // Aguarda o DOM renderizar o input antes de focar
    setTimeout(() => this.searchInput?.nativeElement?.focus(), 50);
  }

  close(): void {
    this.isOpen.set(false);
    this.query = '';
    this.results.set([]);
  }

  onQueryChange(q: string): void {
    this.querySubject.next(q);
  }

  onKeyDown(event: KeyboardEvent): void {
    const total = this.flatResults().length;

    if (event.key === 'Escape') {
      this.close();
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.selectedIndex.update(i => Math.min(i + 1, total - 1));
      this.syncHoverToIndex();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.selectedIndex.update(i => Math.max(i - 1, 0));
      this.syncHoverToIndex();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const idx = this.selectedIndex();
      if (idx >= 0 && idx < total) {
        this.navigateTo(this.flatResults()[idx]);
      }
    }
  }

  private syncHoverToIndex(): void {
    const idx = this.selectedIndex();
    const item = this.flatResults()[idx];
    if (item) {
      this.hoveredId.set(item.id);
    }
  }

  isSelected(item: SearchResultItem): boolean {
    const idx = this.selectedIndex();
    if (idx >= 0) {
      return this.flatResults()[idx]?.id === item.id;
    }
    return this.hoveredId() === item.id;
  }

  getTypeIcon(type: string): string {
    switch (type) {
      case 'Document':  return '📄';
      case 'Procedure': return '⚙️';
      case 'Ticket':    return '🎫';
      case 'Project':   return '📁';
      default:          return '🔍';
    }
  }

  navigateTo(item: SearchResultItem): void {
    this.close();
    switch (item.type) {
      case 'Document':
        this.router.navigate(['/documents', item.id]);
        break;
      case 'Procedure':
        this.router.navigate(['/procedures', item.id]);
        break;
      case 'Ticket':
        this.router.navigate(['/tickets'], { queryParams: { highlight: item.id } });
        break;
      case 'Project':
        this.router.navigate(['/projects']);
        break;
    }
  }
}
