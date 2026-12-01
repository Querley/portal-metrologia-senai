import * as DocumentPicker from 'expo-document-picker';

export interface AnexoSelecionadoMobile {
  name: string;
  size: number;
  type: string;
  uri?: string;
  file?: File;
}

export async function selecionarDocumentosMobile(): Promise<AnexoSelecionadoMobile[]> {
  const resultado = await DocumentPicker.getDocumentAsync({
    multiple: true,
    copyToCacheDirectory: true,
    type: [
      'application/pdf',
      'image/*',
      'application/octet-stream',
      '*/*',
    ],
  });
  if (resultado.canceled || !resultado.assets) return [];
  return resultado.assets.map((asset) => ({
    name: asset.name,
    size: asset.size ?? 0,
    type: asset.mimeType || 'application/octet-stream',
    uri: asset.uri,
  }));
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
