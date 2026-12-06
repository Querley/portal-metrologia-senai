export type DadosPdfPreProposta = {
  protocolo: string;
  versao: number;
  empresa: string;
  destinatario: string;
  servico: string;
  descricao: string;
  valor: string;
  prazoPagamentoDias: number;
  entregaEstimada?: string | null;
  emitidaEm: Date;
};

const mapaWinAnsi: Record<string, number> = {
  '€': 128,
  '‚': 130,
  'ƒ': 131,
  '„': 132,
  '…': 133,
  '†': 134,
  '‡': 135,
  'ˆ': 136,
  '‰': 137,
  'Š': 138,
  '‹': 139,
  'Œ': 140,
  'Ž': 142,
  '‘': 145,
  '’': 146,
  '“': 147,
  '”': 148,
  '•': 149,
  '–': 150,
  '—': 151,
  '˜': 152,
  '™': 153,
  'š': 154,
  '›': 155,
  'œ': 156,
  'ž': 158,
  'Ÿ': 159,
};

function normalizarTexto(valor: string): string {
  return valor
    .replace(/[\u2010-\u2015]/g, '-')
    .replace(/[\u00a0\t\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function bytesWinAnsi(valor: string): Uint8Array {
  const bytes: number[] = [];
  for (const caractere of valor) {
    const codigo = caractere.codePointAt(0) ?? 63;
    if (codigo <= 255) bytes.push(codigo);
    else bytes.push(mapaWinAnsi[caractere] ?? 63);
  }
  return Uint8Array.from(bytes);
}

function concatenar(partes: Uint8Array[]): Uint8Array {
  const total = partes.reduce((soma, parte) => soma + parte.length, 0);
  const resultado = new Uint8Array(total);
  let deslocamento = 0;
  for (const parte of partes) {
    resultado.set(parte, deslocamento);
    deslocamento += parte.length;
  }
  return resultado;
}

function escaparTextoPdf(valor: string): string {
  return normalizarTexto(valor).replace(/([\\()])/g, '\\$1');
}

function quebrarTexto(valor: string, limite = 82): string[] {
  const palavras = normalizarTexto(valor).split(' ').filter(Boolean);
  const linhas: string[] = [];
  let atual = '';
  for (const palavra of palavras) {
    if (!atual) atual = palavra;
    else if (`${atual} ${palavra}`.length <= limite) atual += ` ${palavra}`;
    else {
      linhas.push(atual);
      atual = palavra;
    }
  }
  if (atual) linhas.push(atual);
  return linhas.length ? linhas : ['-'];
}

function comandoTexto(texto: string, x: number, y: number, tamanho: number, negrito = false, cor = '0.08 0.20 0.28'): string {
  return `BT /${negrito ? 'F2' : 'F1'} ${tamanho} Tf ${cor} rg 1 0 0 1 ${x} ${y} Tm (${escaparTextoPdf(texto)}) Tj ET`;
}

export function gerarPdfPreProposta(dados: DadosPdfPreProposta): Uint8Array {
  const linhasEmpresa = quebrarTexto(`Empresa: ${dados.empresa}`, 74).slice(0, 2);
  const linhasDestinatario = quebrarTexto(`Destinatario: ${dados.destinatario}`, 74).slice(0, 2);
  const servicoNorm = normalizarTexto(dados.servico);
  const descricaoNorm = normalizarTexto(dados.descricao);
  const textoServicoFinal =
    !descricaoNorm || servicoNorm === descricaoNorm
      ? dados.descricao || dados.servico
      : `${dados.servico} - ${dados.descricao}`;
  const linhasDescricao = quebrarTexto(textoServicoFinal, 82).slice(0, 7);

  const comandos = [
    'q 0.02 0.35 0.63 rg 0 760 595 82 re f Q',
    comandoTexto('CENTRO DE EXCELENCIA EM METROLOGIA - SENAI ZEISS', 42, 810, 10, true, '1 1 1'),
    comandoTexto('PRE-PROPOSTA DO LABORATORIO', 42, 786, 19, true, '1 1 1'),
    comandoTexto('Documento demonstrativo de homologacao', 42, 769, 8, false, '0.82 0.92 1'),
    'q 0.92 0.97 0.99 rg 42 704 511 38 re f Q',
    comandoTexto('Esta pre-proposta e informal. A proposta oficial do SENAI e produzida no Nectar.', 54, 726, 9, true),
    comandoTexto('O Nectar nao possui integracao com este portal.', 54, 712, 8),
    comandoTexto('IDENTIFICACAO', 42, 677, 9, true, '0.02 0.35 0.63'),
    comandoTexto(`Protocolo: ${dados.protocolo}`, 42, 657, 10, true),
    comandoTexto(`Versao: ${dados.versao}`, 350, 657, 10),
  ];

  let yAtual = 637;
  for (const linha of linhasEmpresa) {
    comandos.push(comandoTexto(linha, 42, yAtual, 10));
    yAtual -= 15;
  }
  for (const linha of linhasDestinatario) {
    comandos.push(comandoTexto(linha, 42, yAtual, 10));
    yAtual -= 15;
  }

  yAtual -= 14;
  comandos.push(comandoTexto('SERVICO', 42, yAtual, 9, true, '0.02 0.35 0.63'));
  yAtual -= 18;
  for (const linha of linhasDescricao) {
    comandos.push(comandoTexto(linha, 42, yAtual, 10));
    yAtual -= 15;
  }

  const topoCaixa = Math.min(480, yAtual - 12);
  const baseCaixa = topoCaixa - 104;

  comandos.push(
    `q 0.97 0.98 0.99 rg 42 ${baseCaixa} 511 104 re f Q`,
    comandoTexto('CONDICOES DA PRE-PROPOSTA', 56, topoCaixa - 22, 9, true, '0.02 0.35 0.63'),
    comandoTexto('Valor estimado', 56, topoCaixa - 48, 9),
    comandoTexto(dados.valor, 56, topoCaixa - 74, 19, true, '0.02 0.35 0.63'),
    comandoTexto('Prazo de pagamento', 330, topoCaixa - 48, 9),
    comandoTexto(`${dados.prazoPagamentoDias} dias`, 330, topoCaixa - 74, 15, true),
    ...(dados.entregaEstimada
      ? [
          comandoTexto(
            `Entrega estimada: ${new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' }).format(new Date(`${dados.entregaEstimada}T00:00:00Z`))}`,
            42,
            baseCaixa - 20,
            9,
            true,
          ),
        ]
      : []),
    comandoTexto(
      `Emitida em: ${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(dados.emitidaEm)}`,
      42,
      baseCaixa - 42,
      9,
    ),
    'q 0.84 0.89 0.92 rg 42 98 511 1 re f Q',
    comandoTexto('Portal de Metrologia SENAI - Ambiente de homologacao - Dados sinteticos', 42, 78, 8),
    comandoTexto('Este PDF e protegido por hash e nao substitui o documento comercial oficial.', 42, 63, 8),
    comandoTexto('Pagina 1 de 1', 483, 45, 8),
  );

  const conteudo = bytesWinAnsi(comandos.join('\n'));
  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  ].map(bytesWinAnsi);
  objetos.push(concatenar([
    bytesWinAnsi(`<< /Length ${conteudo.length} >>\nstream\n`),
    conteudo,
    bytesWinAnsi('\nendstream'),
  ]));
  objetos.push(bytesWinAnsi(`<< /Title (${escaparTextoPdf(`Pre-proposta ${dados.protocolo}`)}) /Author (Portal de Metrologia SENAI) /Creator (Portal de Metrologia SENAI) >>`));

  const partes: Uint8Array[] = [bytesWinAnsi('%PDF-1.4\n%âãÏÓ\n')];
  const offsets = [0];
  let posicao = partes[0].length;
  objetos.forEach((objeto, indice) => {
    offsets.push(posicao);
    const bloco = concatenar([bytesWinAnsi(`${indice + 1} 0 obj\n`), objeto, bytesWinAnsi('\nendobj\n')]);
    partes.push(bloco);
    posicao += bloco.length;
  });

  const inicioXref = posicao;
  const linhasXref = ['xref', `0 ${objetos.length + 1}`, '0000000000 65535 f '];
  for (let indice = 1; indice <= objetos.length; indice += 1) {
    linhasXref.push(`${String(offsets[indice]).padStart(10, '0')} 00000 n `);
  }
  partes.push(bytesWinAnsi(`${linhasXref.join('\n')}\ntrailer\n<< /Size ${objetos.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${inicioXref}\n%%EOF\n`));
  return concatenar(partes);
}

function sha256Puro(dados: Uint8Array): string {
  const k = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const len = dados.length;
  const totalBytes = Math.ceil((len + 9) / 64) * 64;
  const padded = new Uint8Array(totalBytes);
  padded.set(dados);
  padded[len] = 0x80;
  const bitLenHi = Math.floor((len * 8) / 0x100000000);
  const bitLenLo = (len * 8) >>> 0;
  const view = new DataView(padded.buffer);
  view.setUint32(totalBytes - 8, bitLenHi, false);
  view.setUint32(totalBytes - 4, bitLenLo, false);

  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < totalBytes; offset += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (hh + S1 + ch + k[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0;
    h[5] = (h[5] + f) >>> 0;
    h[6] = (h[6] + g) >>> 0;
    h[7] = (h[7] + hh) >>> 0;
  }
  return Array.from(h, (v) => v.toString(16).padStart(8, '0')).join('');
}

export async function calcularSha256Hex(bytes: Uint8Array): Promise<string> {
  const copia = new Uint8Array(bytes);
  if (typeof globalThis.crypto?.subtle?.digest === 'function') {
    const resumo = await globalThis.crypto.subtle.digest('SHA-256', copia.buffer);
    return Array.from(new Uint8Array(resumo), (byte) => byte.toString(16).padStart(2, '0')).join('');
  }
  return sha256Puro(copia);
}
