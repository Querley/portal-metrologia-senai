import * as DocumentPicker from 'expo-document-picker';
import type { AnexoSelecionadoMobile } from './selecionarDocumentos';

export async function selecionarMidiaCmsMobile(): Promise<AnexoSelecionadoMobile | null> {
  const resultado = await DocumentPicker.getDocumentAsync({
    multiple: false,
    copyToCacheDirectory: true,
    type: ['image/*', 'video/*'],
  });
  if (resultado.canceled || !resultado.assets || resultado.assets.length === 0) return null;
  const asset = resultado.assets[0];
  return {
    name: asset.name,
    size: asset.size ?? 0,
    type: asset.mimeType || 'application/octet-stream',
    uri: asset.uri,
  };
}
