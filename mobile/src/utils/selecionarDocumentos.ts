export interface AnexoSelecionadoMobile {
  name: string;
  size: number;
  type: string;
  uri?: string;
  file?: File;
}

export async function selecionarDocumentosMobile(): Promise<AnexoSelecionadoMobile[]> {
  if (typeof document === 'undefined') return [];
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = '.pdf,.step,.stp,.iges,.igs,.png,.jpg,.jpeg';
    let finalizado = false;
    const concluir = (lista: AnexoSelecionadoMobile[]) => {
      if (finalizado) return;
      finalizado = true;
      resolve(lista);
    };
    input.onchange = () => {
      const lista = Array.from(input.files ?? []).map((f) => ({
        name: f.name,
        size: f.size,
        type: f.type || 'application/octet-stream',
        file: f,
      }));
      concluir(lista);
    };
    input.oncancel = () => concluir([]);
    input.click();
  });
}

export async function obterCorpoUploadAnexo(
  anexo: AnexoSelecionadoMobile,
): Promise<File | ArrayBuffer> {
  if (anexo.file) return anexo.file;
  if (anexo.uri) {
    const resposta = await fetch(anexo.uri);
    return await resposta.arrayBuffer();
  }
  throw new Error(`Arquivo inválido para envio: ${anexo.name}`);
}
