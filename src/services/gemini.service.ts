import { Injectable } from '@angular/core';
import { DocumentAnalysis } from '../models/document-analysis.model';
import { GoogleGenAI, Type } from '@google/genai';

@Injectable({
  providedIn: 'root',
})
export class GeminiService {
  private ai: GoogleGenAI;

  constructor() {
    if (!process.env.API_KEY) {
      throw new Error('API_KEY environment variable not set.');
    }
    this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  }

  private getStylingForClassification(classification: string): Omit<DocumentAnalysis, 'id' | 'title' | 'classification' | 'summary'> {
    switch (classification) {
      case 'Счет-фактура':
        return {
          icon: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"></path>',
          tagColor: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
          iconBgColor: 'bg-yellow-100 dark:bg-yellow-900',
          iconTextColor: 'text-yellow-600 dark:text-yellow-400'
        };
      case 'Документ о качестве':
        return {
          icon: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>',
          tagColor: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
          iconBgColor: 'bg-green-100 dark:bg-green-900',
          iconTextColor: 'text-green-600 dark:text-green-400'
        };
      case 'Товарная накладная':
        return {
          icon: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"></path>',
          tagColor: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300',
          iconBgColor: 'bg-blue-100 dark:bg-blue-900',
          iconTextColor: 'text-blue-600 dark:text-blue-400'
        };
      default:
        return {
          icon: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>',
          tagColor: 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300',
          iconBgColor: 'bg-gray-100 dark:bg-gray-900',
          iconTextColor: 'text-gray-600 dark:text-gray-400'
        };
    }
  }

  async analyzeDocuments(documents: { name: string, content: string }[]): Promise<DocumentAnalysis[]> {
    const analysisPromises = documents.map(async (doc, index) => {
      try {
        const response = await this.ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: `Проанализируй следующий текст документа и классифицируй его.
          Текст документа: "${doc.content}"`,
          config: {
            systemInstruction: `Ты — эксперт по классификации документов. Твоя задача — определить тип документа из трёх возможных: 'Счет-фактура', 'Товарная накладная' или 'Документ о качестве'. В ответе также предоставь краткое резюме документа на одно предложение.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                classification: {
                  type: Type.STRING,
                  description: "Тип документа ('Счет-фактура', 'Товарная накладная' или 'Документ о качестве')."
                },
                summary: {
                  type: Type.STRING,
                  description: "Краткое резюме документа на одно предложение."
                }
              },
              required: ['classification', 'summary']
            }
          }
        });

        const resultJson = JSON.parse(response.text);
        const classification = resultJson.classification || 'Неизвестный тип';
        const summary = resultJson.summary || 'Резюме недоступно.';

        const styling = this.getStylingForClassification(classification);

        return {
          id: index + 1,
          title: doc.name,
          classification,
          summary,
          ...styling
        };
      } catch (error) {
        console.error(`Ошибка при анализе документа ${doc.name}:`, error);
        const styling = this.getStylingForClassification('Error');
        return {
          id: index + 1,
          title: doc.name,
          classification: 'Ошибка анализа',
          summary: 'Не удалось классифицировать документ из-за ошибки. Пожалуйста, попробуйте еще раз или проверьте консоль для технических деталей.',
          ...styling
        };
      }
    });

    return Promise.all(analysisPromises);
  }
}