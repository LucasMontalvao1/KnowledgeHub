import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { KnowledgeApiService } from '../../../core/services/knowledge-api.service';
import { Project, Category, Procedure } from '../../../core/models/models';

@Component({
  selector: 'app-procedure-form',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="space-y-6 max-w-3xl animate-fade-in">
      <div class="border-b border-slate-800 pb-4 flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold text-slate-100">{{ isEditing ? 'Editar Procedimento' : 'Novo Procedimento' }}</h1>
          <p class="text-xs text-slate-400 mt-1">Cadastre instruções operacionais para consultas imediatas durante o trabalho.</p>
        </div>
        <a routerLink="/procedures" class="text-xs text-slate-400 hover:text-slate-200">
          Cancelar
        </a>
      </div>

      <form (submit)="saveProcedure()" class="space-y-5">
        <!-- Título -->
        <div>
          <label class="block text-xs font-semibold text-slate-300 uppercase mb-1">Título do Procedimento *</label>
          <input type="text" [(ngModel)]="title" name="title" required placeholder="Ex: Como debugar o Extrator" 
                 class="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-indigo-500" />
        </div>

        <!-- Descrição / Objetivo -->
        <div>
          <label class="block text-xs font-semibold text-slate-300 uppercase mb-1">Descrição ou Objetivo</label>
          <input type="text" [(ngModel)]="description" name="description" placeholder="Objetivo e quando utilizar este tutorial..." 
                 class="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-indigo-500" />
        </div>

        <!-- Projetos e Categoria -->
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
            <input type="text" [(ngModel)]="tagsInput" name="tags" placeholder="Ex: debug, extrator, local, fila" 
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

        <!-- Pré-requisitos -->
        <div>
          <label class="block text-xs font-semibold text-slate-300 uppercase mb-1">Pré-requisitos</label>
          <textarea [(ngModel)]="prerequisites" name="prerequisites" rows="2" placeholder="Ex: VPN conectada, banco local rodando na porta 1521..." 
                    class="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-indigo-500"></textarea>
        </div>

        <!-- Passo a Passo -->
        <div>
          <label class="block text-xs font-semibold text-slate-300 uppercase mb-1">Passo a Passo *</label>
          <textarea [(ngModel)]="stepsMarkdown" name="steps" rows="6" required placeholder="1. Abrir a solution no Visual Studio&#10;2. Configurar a variável de ambiente...&#10;3. Executar o worker em modo Debug..." 
                    class="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-indigo-500 font-mono"></textarea>
        </div>

        <!-- Comandos e Código -->
        <div>
          <label class="block text-xs font-semibold text-slate-300 uppercase mb-1">Comandos e Exemplos de Código</label>
          <textarea [(ngModel)]="codeExamples" name="code" rows="4" placeholder="Ex: dotnet run --project src/Worker --environment Development" 
                    class="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-indigo-200 font-mono focus:outline-none focus:border-indigo-500"></textarea>
        </div>

        <!-- Observações -->
        <div>
          <label class="block text-xs font-semibold text-slate-300 uppercase mb-1">Observações e Cuidados</label>
          <textarea [(ngModel)]="notes" name="notes" rows="2" placeholder="Ex: Não rodar simultaneamente em homologação..." 
                    class="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-indigo-500"></textarea>
        </div>

        <div class="flex justify-end gap-3 pt-4 border-t border-slate-800">
          <a routerLink="/procedures" class="px-4 py-2 text-xs text-slate-400 hover:text-slate-200">
            Cancelar
          </a>
          <button type="submit" class="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-lg transition shadow-lg shadow-indigo-600/20">
            {{ isEditing ? 'Salvar Alterações' : 'Criar Procedimento' }}
          </button>
        </div>
      </form>
    </div>
  `
})
export class ProcedureFormComponent implements OnInit {
  private readonly api = inject(KnowledgeApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  isEditing = false;
  procedureId: string | null = null;

  title = '';
  description = '';
  categoryId = '';
  tagsInput = '';
  prerequisites = '';
  stepsMarkdown = '';
  codeExamples = '';
  notes = '';
  selectedProjectIds: string[] = [];

  projects = signal<Project[]>([]);
  categories = signal<Category[]>([]);

  ngOnInit(): void {
    this.api.getProjects().subscribe(p => this.projects.set(p));
    this.api.getCategories('Procedure').subscribe(c => this.categories.set(c));

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.isEditing = true;
      this.procedureId = id;
      this.api.getProcedureById(id).subscribe(proc => {
        this.title = proc.title;
        this.description = proc.description || '';
        this.categoryId = proc.categoryId || '';
        this.tagsInput = proc.tagNames.join(', ');
        this.prerequisites = proc.prerequisites || '';
        this.stepsMarkdown = proc.stepsMarkdown;
        this.codeExamples = proc.codeExamples || '';
        this.notes = proc.notes || '';
        this.selectedProjectIds = [...proc.projectIds];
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

  saveProcedure(): void {
    if (!this.title.trim() || !this.stepsMarkdown.trim()) return;

    const tags = this.tagsInput
      .split(',')
      .map(t => t.trim())
      .filter(t => t.length > 0);

    const payload: Partial<Procedure> = {
      title: this.title.trim(),
      description: this.description.trim() || undefined,
      categoryId: this.categoryId || undefined,
      prerequisites: this.prerequisites.trim() || undefined,
      stepsMarkdown: this.stepsMarkdown.trim(),
      codeExamples: this.codeExamples.trim() || undefined,
      notes: this.notes.trim() || undefined,
      projectIds: this.selectedProjectIds,
      tagNames: tags
    };

    if (this.isEditing && this.procedureId) {
      this.api.updateProcedure(this.procedureId, payload).subscribe(() => {
        this.router.navigate(['/procedures', this.procedureId]);
      });
    } else {
      this.api.createProcedure(payload).subscribe(created => {
        this.router.navigate(['/procedures', created.id]);
      });
    }
  }
}
