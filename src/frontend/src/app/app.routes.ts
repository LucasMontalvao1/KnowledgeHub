import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: 'home', pathMatch: 'full' },
  { 
    path: 'home', 
    loadComponent: () => import('./features/home/home.component').then(m => m.HomeComponent) 
  },
  { 
    path: 'projects', 
    loadComponent: () => import('./features/projects/projects.component').then(m => m.ProjectsComponent) 
  },
  { 
    path: 'procedures', 
    loadComponent: () => import('./features/procedures/procedures.component').then(m => m.ProceduresComponent) 
  },
  { 
    path: 'procedures/new', 
    loadComponent: () => import('./features/procedures/procedure-form/procedure-form.component').then(m => m.ProcedureFormComponent) 
  },
  { 
    path: 'procedures/:id', 
    loadComponent: () => import('./features/procedures/procedure-detail/procedure-detail.component').then(m => m.ProcedureDetailComponent) 
  },
  { 
    path: 'procedures/:id/edit', 
    loadComponent: () => import('./features/procedures/procedure-form/procedure-form.component').then(m => m.ProcedureFormComponent) 
  },
  { 
    path: 'documents', 
    loadComponent: () => import('./features/documents/documents.component').then(m => m.DocumentsComponent) 
  },
  { 
    path: 'documents/new', 
    loadComponent: () => import('./features/documents/document-form/document-form.component').then(m => m.DocumentFormComponent) 
  },
  { 
    path: 'documents/:id', 
    loadComponent: () => import('./features/documents/document-detail/document-detail.component').then(m => m.DocumentDetailComponent) 
  },
  { 
    path: 'documents/:id/edit', 
    loadComponent: () => import('./features/documents/document-form/document-form.component').then(m => m.DocumentFormComponent) 
  },
  { 
    path: 'tickets', 
    loadComponent: () => import('./features/tickets/tickets.component').then(m => m.TicketsComponent) 
  },
  { 
    path: 'assistant', 
    loadComponent: () => import('./features/assistant/assistant.component').then(m => m.AssistantComponent) 
  },
  { path: '**', redirectTo: 'home' }
];
