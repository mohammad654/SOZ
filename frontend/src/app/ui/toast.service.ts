import { Injectable, signal } from '@angular/core';

export interface Toast {
  readonly id: number;
  readonly message: string;
  readonly tone: 'info' | 'done' | 'problem';
}

let toastCounter = 0;

/** Short confirmations. A toast never carries information that is needed later. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly items = signal<readonly Toast[]>([]);
  readonly toasts = this.items.asReadonly();

  show(message: string, tone: 'info' | 'done' | 'problem' = 'info'): void {
    const toast: Toast = { id: ++toastCounter, message, tone };
    this.items.update((current) => [...current, toast]);
    setTimeout(() => this.dismiss(toast.id), tone === 'problem' ? 8000 : 5000);
  }

  dismiss(id: number): void {
    this.items.update((current) => current.filter((toast) => toast.id !== id));
  }
}
