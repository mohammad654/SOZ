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

  /**
   * The same message twice is still one message: pressing a button again does not stack a
   * second copy under the first. The one already standing makes way for the new one, so it
   * shows itself again and its clock starts over.
   */
  show(message: string, tone: 'info' | 'done' | 'problem' = 'info'): void {
    const toast: Toast = { id: ++toastCounter, message, tone };
    this.items.update((current) => [
      ...current.filter((shown) => shown.message !== message || shown.tone !== tone),
      toast,
    ]);
    setTimeout(() => this.dismiss(toast.id), tone === 'problem' ? 8000 : 5000);
  }

  dismiss(id: number): void {
    this.items.update((current) => current.filter((toast) => toast.id !== id));
  }
}
