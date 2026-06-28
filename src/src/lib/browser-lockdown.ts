'use client';

// ============================================================
// Browser Lockdown — Prevents cheating behavior during exams
// ============================================================

export type LockdownViolationCallback = (type: string) => void;

export class BrowserLockdown {
  private onViolation: LockdownViolationCallback;
  private handlers: { event: string; handler: EventListener; target: EventTarget }[] = [];
  private active = false;

  constructor(onViolation: LockdownViolationCallback) {
    this.onViolation = onViolation;
  }

  activate(): void {
    if (this.active) return;
    this.active = true;

    // --- Tab switch / window blur ---
    this.addHandler(window, 'blur', () => {
      this.onViolation('TAB_SWITCH');
    });

    this.addHandler(document, 'visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.onViolation('TAB_SWITCH');
      }
    });

    // --- Disable right-click ---
    this.addHandler(document, 'contextmenu', (e: Event) => {
      e.preventDefault();
      this.onViolation('RIGHT_CLICK');
    });

    // --- Block keyboard shortcuts ---
    this.addHandler(document, 'keydown', (e: Event) => {
      const ke = e as KeyboardEvent;
      const blocked = this.isBlockedShortcut(ke);
      if (blocked) {
        e.preventDefault();
        e.stopPropagation();
        this.onViolation('BLOCKED_KEY');
      }
    });

    // --- Prevent text selection on exam content ---
    this.addHandler(document, 'selectstart', (e: Event) => {
      const target = e.target as HTMLElement;
      if (target.closest('.exam-content')) {
        e.preventDefault();
      }
    });

    // --- Prevent copy ---
    this.addHandler(document, 'copy', (e: Event) => {
      const target = e.target as HTMLElement;
      if (target.closest('.exam-content')) {
        e.preventDefault();
        this.onViolation('BLOCKED_KEY');
      }
    });
  }

  deactivate(): void {
    for (const { event, handler, target } of this.handlers) {
      target.removeEventListener(event, handler);
    }
    this.handlers = [];
    this.active = false;
  }

  private addHandler(target: EventTarget, event: string, handler: EventListener): void {
    target.addEventListener(event, handler, true); // capture phase
    this.handlers.push({ event, handler, target });
  }

  private isBlockedShortcut(e: KeyboardEvent): boolean {
    // F12
    if (e.key === 'F12') return true;

    // Ctrl+C, Ctrl+V, Ctrl+U, Ctrl+A
    if (e.ctrlKey && !e.shiftKey) {
      if (['c', 'v', 'u', 'a'].includes(e.key.toLowerCase())) return true;
    }

    // Ctrl+Shift+I (DevTools)
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'i') return true;

    return false;
  }
}
