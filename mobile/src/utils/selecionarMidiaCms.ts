import type { AnexoSelecionadoMobile } from './selecionarDocumentos';

export async function selecionarMidiaCmsMobile(): Promise<AnexoSelecionadoMobile | null> {
  if (typeof document === 'undefined') return null;
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = false;
    input.accept = 'image/*,video/mp4,video/webm';
    let finalizado = false;
    const concluir = (item: AnexoSelecionadoMobile | null) => {
      if (finalizado) return;
      finalizado = true;
      resolve(item);
    };
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) {
        concluir(null);
        return;
      }
      concluir({
        name: f.name,
        size: f.size,
        type: f.type || 'application/octet-stream',
        file: f,
      });
    };
    input.oncancel = () => concluir(null);
    input.click();
  });
}
