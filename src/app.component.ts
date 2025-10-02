import { Component, ChangeDetectionStrategy, signal, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GeminiService } from './services/gemini.service';
import { DocumentAnalysis } from './models/document-analysis.model';
import { SafeHtmlPipe } from './safe-html.pipe';

declare const pdfjsLib: any;

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, SafeHtmlPipe],
})
export class AppComponent implements OnInit {
  private geminiService = inject(GeminiService);

  documents = signal<DocumentAnalysis[]>([]);
  loading = signal<boolean>(false);
  error = signal<string | null>(null);

  ngOnInit() {
    // Set worker source for pdf.js
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.5.136/pdf.worker.min.mjs`;
  }

  async onFileSelect(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) {
      return;
    }

    this.loading.set(true);
    this.error.set(null);
    this.documents.set([]); // Clear previous results

    try {
      const fileContentsPromises = Array.from(input.files).map(async file => {
        let content = '';
        if (file.type === 'application/pdf') {
          content = await this.extractTextFromPdf(file);
        } else if (file.type === 'text/plain') {
          content = await this.extractTextFromTxt(file);
        } else {
          console.warn(`Unsupported file type: ${file.type}. Skipping file: ${file.name}`);
          return null; // Skip unsupported files
        }
        return { name: file.name, content };
      });

      const fileContents = (await Promise.all(fileContentsPromises))
        .filter((c): c is { name: string; content: string } => c !== null && c.content.trim() !== '');
      
      if (fileContents.length > 0) {
        const result = await this.geminiService.analyzeDocuments(fileContents);
        this.documents.set(result);
      } else {
        // Handle case where no valid files were selected or files were empty
        this.error.set('Не выбрано подходящих файлов для анализа или файлы пусты.');
      }

    } catch (e) {
      this.error.set('Не удалось проанализировать документы. Пожалуйста, попробуйте еще раз.');
      console.error(e);
    } finally {
      this.loading.set(false);
      // Reset file input to allow selecting the same file again
      input.value = '';
    }
  }

  private extractTextFromTxt(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsText(file);
    });
  }

  private async extractTextFromPdf(file: File): Promise<string> {
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;
    const numPages = pdf.numPages;
    let fullText = '';
    for (let i = 1; i <= numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items.map((item: any) => item.str).join(' ');
      fullText += pageText + '\n';
    }
    return fullText;
  }
}