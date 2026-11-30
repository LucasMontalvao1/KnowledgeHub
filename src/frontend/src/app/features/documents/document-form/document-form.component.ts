import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { KnowledgeApiService } from '../../../core/services/knowledge-api.service';
import { Project, Category, TechDocument } from '../../../core/models/models';
import { RichEditorComponent } from '../../../shared/rich-editor/rich-editor.component';

@Component({
  selector: 'app-document-form',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, RichEditorComponent],
  template: `
    <div class="space-y-6 max-w-4xl animate-fade-in">
      <div class="border-b border-slate-800 pb-4 flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold text-slate-100">{{ isEditing ? 'Editar Documentação' : 'Nova Documentação Técnica' }}</h1>
          <p class="text-xs text-slate-400 mt-1">Registre conhecimentos, arquiteturas, topologias e notas de engenharia.</p>
        </div>
        <a routerLink="/documents" class="text-xs text-slate-400 hover:text-slate-200">
          Cancelar
        </a>
      </div>

      <form (submit)="saveDocument()" class="space-y-5">
        <!-- Título -->
        <div>
          <label class="block text-xs font-semibold text-slate-300 uppercase mb-1">Título da Documentação *</label>
          <input type="text" [(ngModel)]="title" name="title" required placeholder="Ex: Topologia de Integração de Pedidos" 
                 class="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-indigo-500 font-semibold" />
        </div>

        <!-- Categoria e Tags -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-300 uppercase mb-1">Categoria</label>
            <select [(ngModel)]="categoryId" name="categoryId" 
                    class="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-slate-300 focus:outline-none focus:border-indigo-500">
              <option value="">Selecione uma categoria...</option>
              <option *ngFor="let cat of categories()" [value]="cat.id">{{ cat.name }}</option>
            </select>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-300 uppercase mb-1">Tags (separadas por vírgula)</label>
            <input type="text" [(ngModel)]="tagsInput" name="tags" placeholder="Ex: topologia, winthor, api, extrator" 
                   class="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-indigo-500" />
          </div>
        </div>

        <!-- Projetos Associados -->
        <div>
          <label class="block text-xs font-semibold text-slate-300 uppercase mb-1.5">Projetos Relacionados</label>
          <div class="flex flex-wrap gap-2 p-3 bg-slate-900/60 border border-slate-800 rounded-xl">
            <label *ngFor="let proj of projects()" 
                   class="flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs cursor-pointer transition select-none"
                   [ngClass]="selectedProjectIds.includes(proj.id) ? 'bg-indigo-950/60 border-indigo-500 text-indigo-200' : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'">
              <input type="checkbox" [checked]="selectedProjectIds.includes(proj.id)" (change)="toggleProject(proj.id)" class="hidden" />
              <span class="w-2.5 h-2.5 rounded-full" [style.background-color]="proj.colorHex"></span>
              {{ proj.name }}
            </label>
            <span *ngIf="projects().length === 0" class="text-xs text-slate-500 italic">Nenhum projeto cadastrado.</span>
          </div>
        </div>

        <!-- Editor Visual / Markdown -->
        <div>
          <label class="block text-xs font-semibold text-slate-300 uppercase mb-1.5">Conteúdo da Documentação</label>
          <app-rich-editor [content]="contentMarkdown" (contentChange)="contentMarkdown = $event"></app-rich-editor>
        </div>

        <!-- Botões de Ação -->
        <div class="flex justify-end gap-3 pt-4 border-t border-slate-800">
          <a routerLink="/documents" class="px-4 py-2 text-xs text-slate-400 hover:text-slate-200">
            Cancelar
          </a>
          <button type="submit" class="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-lg transition shadow-lg shadow-indigo-600/20">
            {{ isEditing ? 'Salvar Alterações' : 'Criar Documentação' }}
          </button>
        </div>
      </form>
    </div>
  `
})
export class DocumentFormComponent implements OnInit {
  private readonly api = inject(KnowledgeApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  isEditing = false;
  documentId: string | null = null;

  title = '';
  contentMarkdown = '';
  categoryId = '';
  tagsInput = '';
  selectedProjectIds: string[] = [];

  projects = signal<Project[]>([]);
  categories = signal<Category[]>([]);

  ngOnInit(): void {
    this.api.getProjects().subscribe(p => this.projects.set(p));
    this.api.getCategories('Document').subscribe(c => this.categories.set(c));

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.isEditing = true;
      this.documentId = id;
      this.api.getDocumentById(id).subscribe(doc => {
        this.title = doc.title;
        this.contentMarkdown = doc.contentMarkdown;
        this.categoryId = doc.categoryId || '';
        this.tagsInput = doc.tagNames.join(', ');
        this.selectedProjectIds = [...doc.projectIds];
      });
    }
  }

  toggleProject(projectId: string): void {
    const idx = this.selectedProjectIds.indexOf(projectId);
    if (idx >= 0) {
      this.selectedProjectIds.splice(idx, 1);
    } else {
      this.selectedProjectIds.push(projectId);
    }
  }

  saveDocument(): void {
    if (!this.title.trim()) return;

    const tags = this.tagsInput
      .split(',')
      .map(t => t.trim())
      .filter(t => t.length > 0);

    const payload: Partial<TechDocument> = {
      title: this.title.trim(),
      contentMarkdown: this.contentMarkdown || '',
      categoryId: this.categoryId || undefined,
      projectIds: this.selectedProjectIds,
      tagNames: tags
    };

    if (this.isEditing && this.documentId) {
      this.api.updateDocument(this.documentId, payload).subscribe(() => {
        this.router.navigate(['/documents', this.documentId]);
      });
    } else {
      this.api.createDocument(payload).subscribe(created => {
        this.router.navigate(['/documents', created.id]);
      });
    }
  }
}
