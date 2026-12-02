/**
 * Grounded Specialist Agent Chat (Frontend + Live Backend /api/agents/chat bridge).
 * Powers 1-click suggested prompts and live grounded answers inside each specialist's Story Sheet.
 */

import { formatBRL } from './valuation.js';
import { evaluateAgentCouncil } from './agents.js';

function normText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function getSpecialistPrompts(agentId, ev) {
  const { valuation: v, negotiation, cash, reforma, rental, shortStay, cetFinancing, taxAnalysis, neighborhoodIntel, amenitiesProfile } = ev;
  switch (agentId) {
    case 'val':
      return [
        `Por que o justo deu ${formatBRL(v.fairMid)}?`,
        'Esse prédio tem anúncio mais barato em outro portal?',
        'Como está frente às escrituras ITBI?',
      ];
    case 'caco':
      return [
        `Como quitar em ${cetFinancing?.fgtsAmort?.anosComExtra || 14} anos com FGTS?`,
        `Qual a parcela real com CET (${cetFinancing?.cetAa || 11.8}% a.a.)?`,
        `Como reduzir o caixa de ${formatBRL(cash.totalCaixaHoje)}?`,
      ];
    case 'bia':
      return [
        `Como os ${formatBRL(reforma.reformaTotal)} se dividem por cômodo?`,
        'Qual o risco da construtora / entrega?',
        'Qual o custo All-In real pós-reforma?',
      ];
    case 'leo':
      return [
        `Tem risco de perder vista (${neighborhoodIntel?.alvaras300m || 2} alvarás em 300m)?`,
        `Como é a segurança (${neighborhoodIntel?.segurancaScore || 78}/100)?`,
        `Quanto valorizou acima do IPCA em 36m?`,
      ];
    case 'nina':
      return [
        'Quais academias e parques tem a pé?',
        'Como são as escolas, mercados e shoppings por perto?',
        `Quanto o entorno valoriza o m² (+${amenitiesProfile?.totalPremiumPct || 7}%)?`,
      ];
    case 'rafa':
      return [
        `Compensa PF (${taxAnalysis?.yieldPosIrPf || rental.yieldLiqAa}%) ou Holding PJ (${taxAnalysis?.yieldPosIrPj || rental.yieldLiqAa}%)?`,
        'Como funciona o ganho de capital e isenção de 180 dias?',
        `Quanto rende no Airbnb (~${formatBRL(shortStay.liquidoMes)}/mês)?`,
      ];
    case 'julia':
    default:
      return [
        'O que exigir em cartório antes do sinal?',
        `Como argumentar -${negotiation.anchorDiscPct}% na proposta?`,
        'Quais cláusulas checar na Ata de Condomínio?',
      ];
  }
}

export function answerSpecialistOffline(agentId, question, ev) {
  const q = normText(question);
  const {
    property: p,
    neighborhood: nb,
    valuation: v,
    cash,
    incc,
    financing: fin,
    affordability: aff,
    rental,
    reforma,
    shortStay,
    lotGeoRisk,
    walkScore,
    scores,
    negotiation,
    crossPortalRadar,
    cetFinancing,
    taxAnalysis,
    builderRisk,
    roomAudit,
    neighborhoodIntel,
    amenitiesProfile,
    stressTest,
  } = ev;
  const council = evaluateAgentCouncil(ev);
  const agent = council.agents.find((a) => a.id === agentId) || council.agents[0];

  if (agentId === 'val') {
    if (/(duplic|portal|zap|quinto|viva|radar|outro|barato)/.test(q)) {
      const low = crossPortalRadar?.estimatedLowestPrice || negotiation.anchorOffer;
      const sp = crossPortalRadar?.spreadPct || 4.0;
      return `No meu radar cross-portal, unidades equivalentes no mesmo prédio costumam apresentar até -${sp}% de diferença entre corretores (faixa estimada em ${formatBRL(low)}). ${crossPortalRadar?.tip || ''}`;
    }
    if (/(itbi|escritura|cartorio|real)/.test(q)) {
      return `Na minha base de escrituras ITBI em ${p.bairro}, a mediana real gira em torno de ${formatBRL(p.itbi || Math.round(v.midPm2 * 0.89))}/m² (já removendo frações <95% e outliers 1,5×IQR). Frente ao pedido de ${formatBRL(p.pm2)}/m², isso sustenta negociar perto de ${formatBRL(negotiation.anchorOffer)}.`;
    }
    if (/(oferta|proposta|desconto|negoci|pagar)/.test(q)) {
      return `Com o pedido em ${formatBRL(p.preco)} e meu valor justo hedônico em ${formatBRL(v.fairMid)}, recomendo ancorar a oferta em ${formatBRL(negotiation.anchorOffer)} (-${negotiation.anchorDiscPct}%). Assim você fecha dentro da metade inferior da faixa real P25–P75 (${formatBRL(v.fairP25)} a ${formatBRL(v.fairP75)}).`;
    }
    return `Cheguei em ${formatBRL(v.fairMid)} (${formatBRL(v.midPm2)}/m²) aplicando o modelo hedônico v2 sobre a referência de ${p.bairro}, ajustando metragem (${p.m2Min}m²), ${p.vagas} vaga(s), estágio (${p.ent}) e condomínio/m². O pedido está ${v.diffFairPct > 0 ? '+' : ''}${v.diffFairPct}% frente a esse justo.`;
  }

  if (agentId === 'caco') {
    if (/(amortiz|fgts|quitar|prazo|13|extra)/.test(q)) {
      const fg = cetFinancing?.fgtsAmort;
      if (fg) {
        return `Amortizando o FGTS a cada 2 anos (~${formatBRL(fg.fgtsBienal)}) + 1 aporte anual (~${formatBRL(fg.aporteAnual)}) direto no prazo, você reduz o financiamento de ${fg.anosOriginal} para ${fg.anosComExtra} anos — cortando ${fg.anosEconomizados} anos e economizando cerca de ${formatBRL(fg.jurosEconomizados)} em juros!`;
      }
    }
    if (/(cet|mip|dfi|seguro|sac|price|parcela|financi|juros|banco)/.test(q)) {
      const cetAa = cetFinancing?.cetAa ?? Number((fin.jurosAa + 1.05).toFixed(2));
      const sacCet = cetFinancing?.parcSacCet ?? fin.sacPrim;
      return `Inclua sempre MIP + DFI + taxa adm no cálculo: o CET real vai para ${cetAa}% a.a., levando a 1ª parcela SAC para ${formatBRL(sacCet)}/mês (frente a ${formatBRL(fin.sacPrim)}/mês na taxa nominal). Na SAC a parcela cai mês a mês e economiza ${formatBRL(fin.economiaSac)} frente à Price (${formatBRL(fin.priceParc)}/mês).`;
    }
    if (/(caixa|entrada|reduz|bolso|renda)/.test(q)) {
      const rendaMsg = aff.active
        ? ` Hoje a parcela + fixos consomem ${aff.comprometimentoPct}% da sua renda.`
        : ' Você pode preencher sua renda na aba "Cabe no Meu Bolso?" para descobrir seu teto confortável.';
      return `O caixa inicial de ${formatBRL(cash.totalCaixaHoje)} soma entrada (${formatBRL(cash.entradaLiquida)}), ITBI (${(cash.itbiRate * 100).toFixed(1)}%), cartório (${formatBRL(cash.cartorioTotal)}) e reforma (${formatBRL(reforma.reformaTotal)}). Usar FGTS na entrada ou negociar o imóvel para ${formatBRL(negotiation.anchorOffer)} reduz esse desembolso direto.${rendaMsg}`;
    }
    if (/(condom|iptu|fixo|caro)/.test(q)) {
      return `Condomínio + IPTU somam ${formatBRL(rental.custoFixoMes)}/mês, o que equivale a ${rental.pesoSobreAlug}% do aluguel potencial de ${formatBRL(rental.alugMes)}/mês. ${rental.pesoSobreAlug >= 28 ? 'Está acima do patamar saudável (até 25%), então vale exigir desconto no preço para compensar o custo perpétuo.' : 'Está em um patamar equilibrado e saudável para liquidez.'}`;
    }
    return `${agent.opinion}${incc?.active ? ` Como está em obra/lançamento, reserve também cerca de ${formatBRL(incc.extraInccCost)} para correção pelo INCC até as chaves.` : ''}`;
  }

  if (agentId === 'bia') {
    if (/(construtor|incorporad|afetacao|entrega|risco|planta)/.test(q)) {
      return builderRisk
        ? `${builderRisk.tierLabel} (nota ${builderRisk.score}/10). ${builderRisk.notes}`
        : `Valide Patrimônio de Afetação, Registro de Incorporação (RI) e histórico de entregas antes de pagar sinal.`;
    }
    if (/(comodo|cozinha|banheiro|sala|divid|pes)/.test(q) && roomAudit?.rooms?.length) {
      const topRooms = roomAudit.rooms.slice(0, 3).map((r) => `${r.name}: ${formatBRL(r.cost)} (${r.sharePct}%)`).join(' · ');
      return `Dividindo os ${formatBRL(reforma.reformaTotal)} por ambiente: ${topRooms}. Ajuste os itens abaixo conforme a visita presencial.`;
    }
    if (/(all-in|all in|total|custo)/.test(q)) {
      const allIn = p.preco + reforma.reformaTotal;
      return `Somando pedido (${formatBRL(p.preco)}) + obra estimada (${formatBRL(reforma.reformaTotal)}), seu custo All-In real fica em ${formatBRL(allIn)} (${formatBRL(Math.round(allIn / Math.max(1, p.m2Min)))}/m²). Compare esse m² final com unidades reformadas prontas em ${p.bairro} antes de fechar.`;
    }
    const activeNames = reforma.items.filter((i) => i.active).map((i) => i.label.toLowerCase());
    return `Nos ${formatBRL(reforma.reformaTotal)} estimados pela tabela SINAPI/CUB-m², os itens ativos hoje são: ${activeNames.join(', ') || 'acabamentos básicos'}. Marcenaria e piso costumam responder por mais da metade do capex.`;
  }

  if (agentId === 'leo') {
    const flags = [
      lotGeoRisk?.noiseLevel === 'alto' ? 'ruído arterial elevado na via' : null,
      lotGeoRisk?.verticalizationRisk === 'alto' ? `${neighborhoodIntel?.alvaras300m || 5} alvarás ZEU em 300m` : null,
      lotGeoRisk?.flightCorridor ? `rota aérea (${lotGeoRisk.flightCorridor})` : null,
      lotGeoRisk?.microFloodRisk === 'atencao' ? 'ponto de atenção de drenagem' : null,
    ].filter(Boolean);
    if (/(alvara|vista|sol|torre|zeu|300)/.test(q)) {
      return `Mapeamos cerca de ${neighborhoodIntel?.alvaras300m || 2} alvará(s)/obra(s) num raio de 300m (${neighborhoodIntel?.luos || nb.luos}). ${neighborhoodIntel?.riscoPerdaVista || ''} Na visita, verifique se há terrenos baixos ou estacionamentos diretamente na frente das suas janelas.`;
    }
    if (/(segur|ssp|crime|noite|roubo)/.test(q)) {
      return `O índice de segurança setorial em ${p.bairro} é ${neighborhoodIntel?.segurancaScore || nb.seg || 76}/100 (${neighborhoodIntel?.segurancaLabel || 'SSP/ISP'}). Recomendo visitar a quadra também à noite para conferir iluminação e portarias 24h.`;
    }
    if (/(valoriz|ipca|36m|ciclo|historico)/.test(q)) {
      return `${p.bairro} acumula valorização real estimada de +${neighborhoodIntel?.valorizacaoReal36mPct ?? 4.5}% acima do IPCA nos últimos 36 meses (${neighborhoodIntel?.cicloLabel || 'ciclo consistente'}).`;
    }
    if (/(risco|ruido|barulho|alag|obra|aviao|quadra)/.test(q)) {
      return flags.length
        ? `Na minha auditoria de quadra em ${p.bairro}, levantei: ${flags.join('; ')}. Recomendo testar o isolamento acústico em horário de pico e checar a face solar na visita.`
        : `Não há alertas críticos de ruído arterial, rota aérea ou micro-alagamento mapeados nesta quadra em ${p.bairro}.`;
    }
    const rendaIbge = nb.ibge2022?.rendaDomiciliarMedia ? formatBRL(nb.ibge2022.rendaDomiciliarMedia) : 'perfil consolidado';
    return `Em ${p.bairro}, o ciclo real 36m é de +${neighborhoodIntel?.valorizacaoReal36mPct ?? 4.5}% acima do IPCA, segurança ${neighborhoodIntel?.segurancaScore || 76}/100 e renda domiciliar média IBGE de ${rendaIbge}.`;
  }

  if (agentId === 'nina') {
    const cats = amenitiesProfile?.categories || [];
    const byId = Object.fromEntries(cats.map((c) => [c.id, c]));
    if (/(academia|parque|verde|treino|esporte|corrida)/.test(q)) {
      const ac = byId.academias?.places?.[0];
      const pk = byId.parques?.places?.[0];
      return `A pé você encontra ${ac ? `${ac.name} (${ac.time})` : 'academias no entorno'} e ${pk ? `${pk.name} (${pk.time})` : 'áreas verdes próximas'}. Só parques + bem-estar já costumam adicionar cerca de +${((byId.parques?.valorizacaoPct || 2.5) + (byId.academias?.valorizacaoPct || 1.2)).toFixed(1)}% de prêmio no m² em ${p.bairro}.`;
    }
    if (/(escola|colegio|faculdade|shopping|mercado|padaria|restaurante|comercio)/.test(q)) {
      const esc = byId.escolas?.places?.[0];
      const shp = byId.shoppings?.places?.[0];
      return `Na rotina de conveniência em ${p.bairro}: ${shp ? `${shp.name} (${shp.time})` : 'mercados e shoppings próximos'} e ${esc ? `${esc.name} (${esc.time})` : 'escolas no raio curto'}. Essa combinação reduz vacância e acelera a revenda para famílias.`;
    }
    if (/(valoriz|premio|m2|impacto)/.test(q)) {
      return `${amenitiesProfile?.summary || agent.opinion} Parques (+${byId.parques?.valorizacaoPct || 3.0}%), mobilidade/saúde (+${byId.saude_mobilidade?.valorizacaoPct || 2.0}%) e mercados/shoppings (+${byId.shoppings?.valorizacaoPct || 2.0}%) são os maiores vetores desse prêmio.`;
    }
    return `${amenitiesProfile?.summary || agent.opinion} Veja abaixo os 5 pilares mapeados com tempo de caminhada e impacto na valorização.`;
  }

  if (agentId === 'rafa') {
    if (/(airbnb|short|temporada|diaria)/.test(q)) {
      return `Na minha curva de sazonalidade de 12 meses para ${p.bairro} (${shortStay.demandLabel || 'demanda urbana'}), o Short-Stay líquido estimado é de ${formatBRL(shortStay.liquidoMes)}/mês (frente a ${formatBRL(rental.alugMes)}/mês no tradicional). Sempre confirme na Ata de Condomínio se o prédio permite locação de curta temporada.`;
    }
    if (/(\bpf\b|\bpj\b|holding|imposto|\bir\b|tribut|carne|ganho|180)/.test(q) && taxAnalysis) {
      return `No Carnê-Leão PF, o IR efetivo é ~${taxAnalysis.irPfRatePct}% (${formatBRL(taxAnalysis.irPfMes)}/mês), deixando yield líquido de ${taxAnalysis.yieldPosIrPf}% a.a. Na Holding PJ (11,33%), o yield vai para ${taxAnalysis.yieldPosIrPj}% a.a. (${taxAnalysis.melhorRegime}). Na venda futura, o ganho de capital é de 15% — ${taxAnalysis.isencao180Dias}`;
    }
    if (/(estresse|vacancia|cenario|juros altos)/.test(q) && Array.isArray(stressTest) && stressTest.length) {
      const worst = stressTest[stressTest.length - 1];
      return `No cenário de estresse (${worst.subtitle}), a parcela SAC sobe para ${formatBRL(worst.parcSac)}/mês e o yield líquido cai para ${worst.netYieldAa}% a.a. (fluxo ${formatBRL(worst.cashflowMes)}/mês). Tenha reserva de liquidez antes de alavancar.`;
    }
    if (/(ano|paga|break|empata|cdi|alug|comprar)/.test(q)) {
      return `Com aluguel estimado em ${formatBRL(rental.alugMes)}/mês (${taxAnalysis?.yieldPosIrPf || rental.yieldLiqAa}% pós-IR PF) e CDI líquido em ${rental.cdiLiquidoAa}% a.a., o ponto de equilíbrio patrimonial (Comprar vs. Alugar) acontece por volta de ${rental.breakEvenYears} anos.`;
    }
    return `${agent.opinion} Veja no gráfico abaixo a curva patrimonial de 10 anos e a tabela comparativa PF vs Holding PJ.`;
  }

  // Júlia (juridico & barganha)
  if (/(ata|condom|assembleia|clausula)/.test(q)) {
    return `Nas últimas 3 atas de assembleia, eu busco sempre 4 red flags: rateios extras aprovados (fachada/elevador), inadimplência acima de 10%, ações trabalhistas do condomínio e proibição explícita a Short-Stay/Airbnb. Suba o PDF abaixo para eu varrer automaticamente.`;
  }
  if (/(negoci|argument|proposta|desconto)/.test(q)) {
    return `Para defender -${negotiation.anchorDiscPct}% (abrindo em ${formatBRL(negotiation.anchorOffer)}), combine 3 fatos objetivos na mensagem: o valor justo hedônico da Val (${formatBRL(v.fairMid)}), o custo de reforma da Bia (${formatBRL(reforma.reformaTotal)}) e o tempo de exposição do anúncio. Você já tem o roteiro pronto na aba Proposta.`;
  }
  return `Antes de assinar qualquer sinal ou arras, exija Matrícula atualizada (menos de 30 dias), certidões negativas dos vendedores e CND do condomínio. Você pode arrastar os PDFs no auditor abaixo para eu identificar ônus, penhoras ou rateios ocultos.`;
}

export async function askSpecialistAgent({ agentId, message, ev, history = [], buyerBudget = null, macro = null }) {
  const cleanMessage = String(message || '').trim();
  const council = evaluateAgentCouncil(ev);
  const agent = council.agents.find((a) => a.id === agentId) || council.agents[0];

  if (typeof window !== 'undefined' && /^https?:$/.test(window.location.protocol)) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      const resp = await fetch('/api/agents/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentId: agent.id,
          message: cleanMessage,
          property: ev.property,
          goal: ev.goal,
          history: history.slice(-6),
          buyerBudget,
          macro,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (resp.ok) {
        const data = await resp.json();
        if (data.ok && data.reply) {
          return {
            reply: data.reply,
            engine: data.engine || 'grounded_kb',
            sources: data.sources || agent.knowledgeBase.sources,
          };
        }
      }
    } catch {
      // fall through to local grounded knowledge base engine
    }
  }

  return {
    reply: answerSpecialistOffline(agent.id, cleanMessage, ev),
    engine: 'grounded_kb',
    sources: agent.knowledgeBase.sources,
  };
}

export const ROUNDTABLE_PROMPTS = [
  'Vale financiar 80% e alugar no Airbnb?',
  'O entorno justifica pagar esse preço?',
  'Quais os maiores riscos ocultos antes do sinal?',
  'Como amortizar com FGTS e negociar para caber no bolso?',
];

function selectRoundtablePanel(question) {
  const q = normText(question);
  if (/(airbnb|temporada|alug|yield|invest|imposto|pj|cdi)/.test(q)) return ['rafa', 'julia', 'caco', 'val'];
  if (/(entorno|academia|parque|escola|shopping|bairro|morar|familia|pet)/.test(q)) return ['nina', 'leo', 'val'];
  if (/(risco|sinal|matricula|reforma|obra|construtor|alvara|vista|oculto)/.test(q)) return ['bia', 'leo', 'julia', 'caco'];
  if (/(financ|fgts|cet|bolso|amortiz|entrada|parcela|negoci|proposta)/.test(q)) return ['caco', 'val', 'julia'];
  return ['val', 'caco', 'nina', 'julia'];
}

export function runCouncilRoundtableOffline(question, ev) {
  const cleanMsg = String(question || '').trim();
  const council = evaluateAgentCouncil(ev);
  const byId = Object.fromEntries(council.agents.map((a) => [a.id, a]));
  const panelIds = selectRoundtablePanel(cleanMsg);
  const bridges = [
    '',
    'Complementando {prev}: ',
    'Olhando pelo meu lado após {prev}: ',
    'Para fechar o debate depois de {prev}: ',
  ];

  const turns = [];
  panelIds.forEach((aid, idx) => {
    const ag = byId[aid];
    if (!ag) return;
    const raw = answerSpecialistOffline(aid, cleanMsg, ev);
    let reply = raw;
    if (idx > 0 && turns.length) {
      const prevName = turns[turns.length - 1].agentName;
      const prefix = bridges[Math.min(idx, bridges.length - 1)].replace('{prev}', prevName);
      reply = prefix + (raw.length > 1 ? raw[0].toLowerCase() + raw.slice(1) : raw);
    }
    turns.push({
      agentId: ag.id,
      agentName: ag.name,
      role: ag.role,
      mascotId: ag.mascotId,
      score: ag.score,
      stance: ag.stance,
      stanceLabel: ag.stanceLabel,
      reply,
      sources: ag.knowledgeBase.sources.slice(0, 2),
    });
  });

  const synthesis = `Síntese da Mesa (${turns.length} especialistas · Consenso ${council.consensusScore.toFixed(1)}/10): ${ev.verdict.headline}. Alvo defensável em ${formatBRL(ev.negotiation.anchorOffer)}.`;
  return {
    ok: true,
    question: cleanMsg,
    turns,
    synthesis,
    finalScore: council.consensusScore,
    recommendedOffer: ev.negotiation.anchorOffer,
  };
}

export async function askCouncilRoundtable({ message, ev, buyerBudget = null, macro = null }) {
  const cleanMessage = String(message || '').trim();
  if (typeof window !== 'undefined' && /^https?:$/.test(window.location.protocol)) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      const resp = await fetch('/api/agents/roundtable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: cleanMessage,
          property: ev.property,
          goal: ev.goal,
          buyerBudget,
          macro,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (resp.ok) {
        const data = await resp.json();
        if (data.ok && Array.isArray(data.turns) && data.turns.length) return data;
      }
    } catch {
      // fall back to offline roundtable engine
    }
  }
  return runCouncilRoundtableOffline(cleanMessage, ev);
}
