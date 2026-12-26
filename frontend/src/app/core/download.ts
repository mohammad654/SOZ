import { DOCUMENT } from '@angular/common';
import { inject } from '@angular/core';

/**
 * Hands a file the server sent over to the browser's own download. It is made in an injection
 * context, because on the server there is no window to hand anything to.
 */
export function fileSaver(): (blob: Blob, fileName: string) => void {
  const document = inject(DOCUMENT);
  return (blob, fileName) => {
    const view = document.defaultView;
    if (!view) {
      return;
    }
    const url = view.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    view.URL.revokeObjectURL(url);
  };
}
