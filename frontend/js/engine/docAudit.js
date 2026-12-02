/**
 * Veredito — Auditor de Documentos Imobiliários (Matrícula, Atas de Condomínio e Memorial Descritivo)
 * 100% puro e determinístico no browser/Node.js (espelha backend/doc_audit.py) + 3 documentos reais de exemplo.
 */

export const SAMPLE_DOCUMENTS = [
  {
    id: 'ata_rateio_airbnb',
    label: 'Ata com Rateio Extra + Proibição Airbnb',
    docType: 'ata_condominio',
    text: `ATA DA ASSEMBLEIA GERAL EXTRAORDINÁRIA DO CONDOMÍNIO EDIFÍCIO SOLAR
Item 1: Aprovado rateio extra de R$ 650 em 12 parcelas (fundo de obras) para reforma de fachada e impermeabilização da laje de cobertura.
Item 2: Apresentado balancete com inadimplência atual de 13,5% das unidades e um processo trabalhista em fase de recurso.
Item 3: Por maioria qualificada, fica proibida a locação de curta temporada e vedado o Airbnb ou hospedagem temporária inferior a 90 dias.`,
  },
  {
    id: 'matricula_penhora',
    label: 'Matrícula com Alienação + Penhora',
    docType: 'matricula',
    text: `OFICIAL DE REGISTRO DE IMÓVEIS — CERTIDÃO DE MATRÍCULA Nº 148.920
IMÓVEL: Apartamento nº 82, 8º andar, área privativa 74m², com vaga rotativa indeterminada na garagem coletiva.
R.4 — ALIENAÇÃO FIDUCIÁRIA em favor do Banco Itaú Unibanco S/A.
AV.5 — PENHORA determinada nos autos da ação de execução civil nº 1029384-22.2024.8.26.0100.`,
  },
  {
    id: 'memorial_contrapiso',
    label: 'Memorial no Contrapiso + Patrimônio de Afetação',
    docType: 'memorial_descritivo',
    text: `MEMORIAL DESCRITIVO DE INCORPORAÇÃO IMOBILIÁRIA
Registro de Incorporação averbado sob R.2 com Patrimônio de Afetação constituído nos termos da Lei 4.591/64.
ESPECIFICAÇÕES: Sala e dormitórios entregues no contrapiso regularizado (sem revestimento de piso).
Empreendimento 100% elétrico, sem gás encanado nas unidades, e sem infraestrutura de ar-condicionado nos quartos.`,
  },
];

function parseBrl(raw) {
  const m = String(raw || '').match(/(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?/);
  if (!m) return null;
  const val = Number(m[1].replace(/\./g, '') + (m[2] ? `.${m[2]}` : ''));
  return Number.isFinite(val) && val > 0 ? Math.round(val) : null;
}

function makeExcerpt(text, idx, len) {
  const start = Math.max(0, idx - 65);
  const end = Math.min(text.length, idx + len + 65);
  return `…${text.slice(start, end).replace(/\s+/g, ' ').trim()}…`;
}

export function detectDocumentType(text = '', filename = '') {
  const sample = `${filename} ${String(text).slice(0, 3000)}`.toLowerCase();
  if (/(matr[íi]cula|registro\s+de\s+im[óo]veis|cart[óo]rio|oficial\s+de\s+registro|averba[çc][ãa]o)/.test(sample)) {
    return { docType: 'matricula', docLabel: 'Matrícula de Imóvel (Cartório)' };
  }
  if (/(assembleia|assembl[ée]ia|ata\s+da|s[íi]ndico|rateio|fundo\s+de\s+reserva|conven[çc][ãa]o\s+condominial)/.test(sample)) {
    return { docType: 'ata_condominio', docLabel: 'Ata / Convenção de Condomínio' };
  }
  if (/(memorial\s+descritivo|incorpora[çc][ãa]o|contrapiso|patrim[ôo]nio\s+de\s+afeta[çc][ãa]o)/.test(sample)) {
    return { docType: 'memorial_descritivo', docLabel: 'Memorial Descritivo / Incorporação' };
  }
  return { docType: 'outro', docLabel: 'Documento Imobiliário' };
}

export function auditDocumentText(rawText = '', docType = 'auto', filename = '') {
  const cleanText = String(rawText || '').replace(/\r\n?/g, '\n').trim();
  const detected = detectDocumentType(cleanText, filename);
  const finalType = (!docType || docType === 'auto') ? detected.docType : docType;
  const docLabel = finalType === 'matricula'
    ? 'Matrícula de Imóvel (Cartório)'
    : finalType === 'ata_condominio'
      ? 'Ata / Convenção de Condomínio'
      : finalType === 'memorial_descritivo'
        ? 'Memorial Descritivo / Incorporação'
        : detected.docLabel;

  const findings = [];
  let riskScoreDelta = 0;
  let extraCostEstimate = 0;
  let shortStayBlocked = false;
  const suggestedReforma = new Set();
  let hasGasOverride = null;

  const addFinding = (type, tag, detail, match, delta = 0) => {
    if (findings.some((f) => f.tag === tag)) return;
    findings.push({
      type,
      tag,
      detail,
      excerpt: match ? makeExcerpt(cleanText, match.index, match[0].length) : '',
    });
    riskScoreDelta += delta;
  };

  // MATRÍCULA
  const mPenhora = cleanText.match(/\b(penhora|arresto|sequestro|indisponibilidade\s+de\s+bens|bloqueio\s+judicial)\b/i);
  if (mPenhora) {
    addFinding('red', 'Ônus judicial / Penhora na matrícula', 'Consta constrição judicial (penhora/indisponibilidade). Exija baixa formal e certidões negativas antes de qualquer sinal.', mPenhora, -2.4);
  }

  const mHip = cleanText.match(/\b(hipoteca|aliena[çc][ãa]o\s+fiduci[áa]ria)\b/i);
  const mQuit = cleanText.match(/\b(cancelamento\s+da\s+(?:hipoteca|aliena[çc][ãa]o)|termo\s+de\s+quita[çc][ãa]o|baixada\s+a\s+aliena[çc][ãa]o)\b/i);
  if (mHip && !mQuit) {
    addFinding('warn', 'Alienação fiduciária / Hipoteca ativa', 'Imóvel com saldo devedor ou garantia bancária ativa — confira saldo de quitação para interveniente quitante.', mHip, -0.6);
  } else if (mQuit) {
    addFinding('green', 'Quitação / Baixa de ônus averbada', 'Documento registra quitação ou cancelamento de garantia bancária anterior.', mQuit, +0.4);
  }

  const mUsu = cleanText.match(/\b(usufruto\s+vital[íi]cio|cl[áa]usula\s+de\s+inalienabilidade|impenhorabilidade)\b/i);
  if (mUsu) {
    addFinding('red', 'Usufruto ou cláusula restritiva', 'Cláusula restringe venda ou posse imediata; exige anuência ou cancelamento em escritura.', mUsu, -1.8);
  }

  const mInv = cleanText.match(/\b(invent[áa]rio|esp[óo]lio|formal\s+de\s+partilha\s+pendente)\b/i);
  if (mInv) {
    addFinding('warn', 'Imóvel em inventário / espólio', 'Prazo de transferência pode alongar; confirme alvará judicial ou inventário concluído.', mInv, -0.7);
  }

  const mVagaNo = cleanText.match(/\b(vaga\s+(?:rotativa|indeterminada|n[ãa]o\s+vinculada|sem\s+matr[íi]cula)|sem\s+direito\s+a\s+vaga)\b/i);
  if (mVagaNo) {
    addFinding('warn', 'Vaga indeterminada / não individualizada', 'A vaga não possui demarcação exclusiva vinculada na matrícula — penaliza revenda.', mVagaNo, -0.4);
  } else {
    const mVagaOk = cleanText.match(/\b(vaga\s+(?:determinada|demarcada|vinculada|coberta)\s+n[º°]?|direito\s+ao\s+uso\s+de\s+\d\s+vagas?)\b/i);
    if (mVagaOk) addFinding('green', 'Vaga vinculada na matrícula', 'Direito à vaga consta descrito expressamente no documento.', mVagaOk, +0.3);
  }

  const mHab = cleanText.match(/\b(sem\s+habite-se|constru[çc][ãa]o\s+n[ãa]o\s+averbada|irregularidade\s+de\s+[áa]rea)\b/i);
  if (mHab) {
    addFinding('red', 'Área não averbada / sem Habite-se', 'Risco de bloqueio de financiamento bancário até regularização completa.', mHab, -1.9);
  }

  // ATAS DE CONDOMÍNIO
  const mRateio = cleanText.match(/\b(rateio\s+extra|chamada\s+de\s+capital|cota\s+extra|fundo\s+de\s+obras?)\b[^\n.]{0,110}/i);
  if (mRateio) {
    const valM = mRateio[0].match(/r\$\s*([\d.,]+)/i);
    const parcM = mRateio[0].match(/(\d{1,2})\s*(?:x|parcelas?|meses)/i);
    const unit = valM ? parseBrl(valM[1]) : null;
    const nParc = parcM ? Number(parcM[1]) : 1;
    const est = unit && nParc > 1 && unit < 8000 ? unit * nParc : (unit || 0);
    extraCostEstimate += est;
    const valTxt = est > 0 ? ` (~R$ ${est.toLocaleString('pt-BR')})` : '';
    addFinding('red', `Rateio extra / Chamada de capital${valTxt}`, 'Ata registra cobrança extraordinária de condomínio. Negocie desconto equivalente ou quitação pelo vendedor.', mRateio, -1.2);
  }

  const mObraCond = cleanText.match(/\b(reforma\s+de\s+fachada|retrofit\s+de\s+fachada|troca\s+dos?\s+elevadores?|impermeabiliza[çc][ãa]o\s+da\s+laje|infiltra[çc][ãa]o\s+estrutural)\b/i);
  if (mObraCond) {
    addFinding('red', 'Obra estrutural / fachada / elevador no prédio', 'Intervenção condominial pesada prevista ou em curso — gera ruído e risco de novos rateios.', mObraCond, -1.0);
  }

  const mInad = cleanText.match(/inadimpl[êe]ncia[^\n.]{0,40}(\d{1,2}(?:[.,]\d)?)\s*%/i);
  if (mInad) {
    const pct = Number(mInad[1].replace(',', '.'));
    if (pct >= 10) {
      addFinding('red', `Inadimplência condominial alta (${pct.toFixed(1)}%)`, 'Inadimplência acima de 10% pressiona o caixa do prédio e aumenta o risco de rateios.', mInad, -0.9);
    } else if (pct <= 5) {
      addFinding('green', `Inadimplência controlada (${pct.toFixed(1)}%)`, 'Saúde financeira condominial equilibrada.', mInad, +0.3);
    }
  }

  const mTrab = cleanText.match(/\b(processo\s+trabalhista|passivo\s+trabalhista|a[çc][ãa]o\s+judicial\s+contra\s+o\s+condom[íi]nio)\b/i);
  if (mTrab) {
    addFinding('warn', 'Passivo judicial / trabalhista no condomínio', 'Verifique o valor da causa e provisão no fundo de reserva.', mTrab, -0.7);
  }

  const mAbnbNo = cleanText.match(/\b(proibid[oa]\s+(?:a\s+|o\s+)?(?:loca[çc][ãa]o\s+(?:de\s+)?curta\s+temporada|airbnb|short[\s-]?stay|hospedagem\s+tempor[áa]ria)|pro[íi]b[ei]\s+(?:o\s+)?airbnb|vedad[oa]\s+(?:o\s+|a\s+)?(?:airbnb|hospedagem\s+tempor[áa]ria|curta\s+temporada))\b/i);
  if (mAbnbNo) {
    shortStayBlocked = true;
    addFinding('warn', 'Convenção proíbe Airbnb / Short-Stay', 'O prédio restringe locação de curta duração — trava a estratégia de temporada (Tópico 09).', mAbnbNo, -0.3);
  }

  const mResOk = cleanText.match(/\b(fundo\s+de\s+reserva\s+(?:saud[áa]vel|superavit[áa]rio)|contas\s+aprovadas\s+por\s+unanimidade|sem\s+rateios?\s+extras?)\b/i);
  if (mResOk) {
    addFinding('green', 'Contas aprovadas / Fundo de reserva ativo', 'Ata sinaliza boa governança condominial.', mResOk, +0.4);
  }

  // MEMORIAL DESCRITIVO
  const mContra = cleanText.match(/\b(entregue\s+no\s+contrapiso|piso\s+no\s+contrapiso|sem\s+revestimento\s+de\s+piso|contrapiso\s+regularizado)\b/i);
  if (mContra) {
    suggestedReforma.add('piso');
    addFinding('warn', 'Entrega no contrapiso (sem piso)', 'Memorial confirma entrega sem piso — item de Piso foi ativado no orçamento de reforma.', mContra, -0.3);
  }

  const mSemAc = cleanText.match(/\b(sem\s+infraestrutura\s+de\s+ar[\s-]?condicionado|n[ãa]o\s+prev[êe]\s+dreno\s+de\s+ar)\b/i);
  if (mSemAc) {
    suggestedReforma.add('sacada');
    addFinding('warn', 'Sem infraestrutura de ar-condicionado', 'Custo extra de obra/adequação caso deseje instalar ar-condicionado.', mSemAc, -0.3);
  }

  const mSemGas = cleanText.match(/\b(sem\s+g[áa]s\s+encanado|n[ãa]o\s+possui\s+g[áa]s\s+canalizado|100%\s+el[ée]trico)\b/i);
  if (mSemGas) {
    hasGasOverride = false;
    suggestedReforma.add('eletrica');
    addFinding('warn', 'Memorial indica ausência de gás encanado', 'Exige conferência da carga elétrica para cooktop por indução e chuveiro.', mSemGas, -0.3);
  }

  const mAfet = cleanText.match(/\b(patrim[ôo]nio\s+de\s+afeta[çc][ãa]o|registro\s+de\s+incorpora[çc][ãa]o\s+(?:r\.?\d+|averbado|registrado))\b/i);
  if (mAfet) {
    addFinding('green', 'Patrimônio de afetação / RI averbado', 'Incorporação protegida com separação patrimonial, reduzindo risco de obra.', mAfet, +0.6);
  }

  if (findings.length === 0) {
    findings.push({
      type: 'green',
      tag: 'Nenhum ônus crítico detectado no texto',
      detail: 'Sem penhora, rateio extra ou restrição grave nos trechos lidos. Valide certidões completas antes do sinal.',
      excerpt: '',
    });
  }

  riskScoreDelta = Math.max(-3.0, Math.min(1.0, Number(riskScoreDelta.toFixed(2))));
  const redCnt = findings.filter((f) => f.type === 'red').length;
  const warnCnt = findings.filter((f) => f.type === 'warn').length;
  const greenCnt = findings.filter((f) => f.type === 'green').length;
  const summary = redCnt > 0
    ? `${docLabel}: ${redCnt} alerta(s) crítico(s) e ${warnCnt} ponto(s) de atenção — ajuste a proposta ou exija regularização.`
    : warnCnt > 0
      ? `${docLabel}: ${warnCnt} ponto(s) de atenção encontrados (sem bloqueio jurídico grave).`
      : `${docLabel}: leitura limpa (${greenCnt} sinal(is) positivo(s), sem ônus críticos).`;

  return {
    docType: finalType,
    docLabel,
    filename,
    charCount: cleanText.length,
    findings: findings.slice(0, 10),
    riskScoreDelta,
    extraCostEstimate,
    shortStayBlocked,
    suggestedReformaItems: Array.from(suggestedReforma),
    hasGasOverride,
    summary,
    engine: 'veredito_due_diligence_local',
  };
}
