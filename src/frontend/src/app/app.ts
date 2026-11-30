import { Component, ViewChild, HostListener } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SidebarComponent } from './layout/sidebar/sidebar.component';
import { QuickSearchComponent } from './shared/quick-search/quick-search.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, SidebarComponent, QuickSearchComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  @ViewChild(QuickSearchComponent) quickSearch!: QuickSearchComponent;

  @HostListener('window:keydown', ['$event'])
  onGlobalKeyDown(event: KeyboardEvent): void {
    // Ctrl+K ou Cmd+K para abrir a pesquisa
    if ((event.ctrlKey || event.metaKey) && event.key === 'k') {
      event.preventDefault();
      if (this.quickSearch) {
        if (this.quickSearch.isOpen()) {
          this.quickSearch.close();
        } else {
          this.quickSearch.open();
        }
      }
    }
  }

  openSearch(): void {
    this.quickSearch?.open();
  }
}
