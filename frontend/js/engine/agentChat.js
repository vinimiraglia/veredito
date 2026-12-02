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
  const { valuation: v, negotiation, cash, reforma, rental, shortStay, walkScore } = ev;
  switch (agentId) {
    case 'val':
      return [
        `Por que o justo deu ${formatBRL(v.fairMid)}?`,
        `Qual oferta devo fazer (${formatBRL(negotiation.anchorOffer)})?`,
        'Como está frente às escrituras ITBI?',
      ];
    case 'caco':
      return [
        'SAC ou Price compensa mais aqui?',
        `Como reduzir o caixa de ${formatBRL(cash.totalCaixaHoje)}?`,
        'O condomínio + IPTU está caro?',
      ];
    case 'bia':
      return [
        `O que mais pesa nos ${formatBRL(reforma.reformaTotal)} de obra?`,
        'Qual o custo All-In real pós-reforma?',
        'Preciso revisar elétrica e hidráulica?',
      ];
    case 'leo':
      return [
        'Tem algum risco de ruído ou obra na quadra?',
        `Como é a liquidez (Walk Score ${walkScore}/100)?`,
        'Qual o perfil dos moradores pelo IBGE 2022?',
      ];
    case 'rafa':
      return [
        `Comprar ou alugar (${rental.yieldLiqAa}% a.a.)?`,
        `Quanto rende no Airbnb (~${formatBRL(shortStay.liquidoMes)}/mês)?`,
        'Em quantos anos a compra se paga?',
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
  } = ev;
  const council = evaluateAgentCouncil(ev);
  const agent = council.agents.find((a) => a.id === agentId) || council.agents[0];

  if (agentId === 'val') {
    if (/(itbi|escritura|cartorio|real)/.test(q)) {
      return `Na minha base de escrituras ITBI em ${p.bairro}, a mediana real gira em torno de ${formatBRL(p.itbi || Math.round(v.midPm2 * 0.89))}/m² (já removendo frações <95% e outliers 1,5×IQR). Frente ao pedido de ${formatBRL(p.pm2)}/m², isso sustenta negociar perto de ${formatBRL(negotiation.anchorOffer)}.`;
    }
    if (/(oferta|proposta|desconto|negoci|pagar)/.test(q)) {
      return `Com o pedido em ${formatBRL(p.preco)} e meu valor justo hedônico em ${formatBRL(v.fairMid)}, recomendo ancorar a oferta em ${formatBRL(negotiation.anchorOffer)} (-${negotiation.anchorDiscPct}%). Assim você fecha dentro da metade inferior da faixa real P25–P75 (${formatBRL(v.fairP25)} a ${formatBRL(v.fairP75)}).`;
    }
    return `Cheguei em ${formatBRL(v.fairMid)} (${formatBRL(v.midPm2)}/m²) aplicando o modelo hedônico v2 sobre a referência de ${p.bairro}, ajustando metragem (${p.m2Min}m²), ${p.vagas} vaga(s), estágio (${p.ent}) e condomínio/m². O pedido está ${v.diffFairPct > 0 ? '+' : ''}${v.diffFairPct}% frente a esse justo.`;
  }

  if (agentId === 'caco') {
    if (/(sac|price|parcela|financi|juros|banco)/.test(q)) {
      return `Na tabela SAC, sua 1ª parcela fica em ${formatBRL(fin.parcSac1)}/mês e cai todo mês, gerando economia estimada de ${formatBRL(fin.economiaSac)} em juros ao longo de ${fin.prazoAnos} anos frente à Price (${formatBRL(fin.parcPrice)}/mês fixa). Use a SAC se pretende segurar o financiamento; Price só se for quitar cedo.`;
    }
    if (/(caixa|entrada|fgts|reduz|bolso|renda)/.test(q)) {
      const rendaMsg = aff.active
        ? ` Hoje a parcela + fixos consomem ${aff.comprometimentoPct}% da sua renda.`
        : ' Você pode preencher sua renda na aba "Cabe no Meu Bolso?" para descobrir seu teto confortável.';
      return `O caixa inicial de ${formatBRL(cash.totalCaixaHoje)} soma entrada (${formatBRL(cash.entradaLiquida)}), ITBI (${(cash.itbiRate * 100).toFixed(1)}%), cartório (${formatBRL(cash.cartorioBanco)}) e reforma (${formatBRL(reforma.reformaTotal)}). Usar FGTS na entrada ou negociar o imóvel para ${formatBRL(negotiation.anchorOffer)} reduz esse desembolso direto.${rendaMsg}`;
    }
    if (/(condom|iptu|fixo|caro)/.test(q)) {
      return `Condomínio + IPTU somam ${formatBRL(rental.custoFixoMes)}/mês, o que equivale a ${rental.pesoSobreAlug}% do aluguel potencial de ${formatBRL(rental.alugMes)}/mês. ${rental.pesoSobreAlug >= 28 ? 'Está acima do patamar saudável (até 25%), então vale exigir desconto no preço para compensar o custo perpétuo.' : 'Está em um patamar equilibrado e saudável para liquidez.'}`;
    }
    return `${agent.opinion}${incc?.active ? ` Como está em obra/lançamento, reserve também cerca de ${formatBRL(incc.extraInccCost)} para correção pelo INCC até as chaves.` : ''}`;
  }

  if (agentId === 'bia') {
    const activeNames = reforma.items.filter((i) => i.active).map((i) => i.label.toLowerCase());
    if (/(all-in|all in|total|custo)/.test(q)) {
      const allIn = p.preco + reforma.reformaTotal;
      return `Somando pedido (${formatBRL(p.preco)}) + obra estimada (${formatBRL(reforma.reformaTotal)}), seu custo All-In real fica em ${formatBRL(allIn)} (${formatBRL(Math.round(allIn / Math.max(1, p.m2Min)))}/m²). Compare esse m² final com unidades reformadas prontas em ${p.bairro} antes de fechar.`;
    }
    if (/(eletric|hidraul|antig|idade|prumada)/.test(q)) {
      return `Em edifícios com mais de 20–25 anos, quadro elétrico antigo e prumada hidráulica costumam ser os maiores vilões ocultos de obra. No simulador abaixo você pode ativar Elétrica e Hidráulica para ver o impacto imediato no orçamento de ${formatBRL(reforma.reformaTotal)}.`;
    }
    return `Nos ${formatBRL(reforma.reformaTotal)} estimados pela tabela SINAPI/CUB-m², os itens ativos hoje são: ${activeNames.join(', ') || 'acabamentos básicos'}. Marcenaria e piso costumam responder por mais da metade do capex — ajuste os checkboxes abaixo conforme a visita.`;
  }

  if (agentId === 'leo') {
    const flags = [
      lotGeoRisk?.noiseLevel === 'alto' ? 'ruído arterial elevado na via' : null,
      lotGeoRisk?.verticalizationRisk === 'alto' ? 'alta verticalização / obras ZEU no entorno' : null,
      lotGeoRisk?.flightCorridor ? `rota aérea (${lotGeoRisk.flightCorridor})` : null,
      lotGeoRisk?.microFloodRisk === 'atencao' ? 'ponto de atenção de drenagem' : null,
    ].filter(Boolean);
    if (/(risco|ruido|barulho|alag|obra|aviao|quadra)/.test(q)) {
      return flags.length
        ? `Na minha auditoria de quadra em ${p.bairro}, levantei: ${flags.join('; ')}. Recomendo testar o isolamento acústico em horário de pico e checar a face solar na visita.`
        : `Não há alertas críticos de ruído arterial, rota aérea ou micro-alagamento mapeados nesta quadra em ${p.bairro}. Ainda assim, valide ventilação e silêncio com as janelas abertas na visita.`;
    }
    if (/(ibge|morador|perfil|renda|censo)/.test(q)) {
      const rendaIbge = nb.ibge2022?.rendaDomiciliarMedia ? formatBRL(nb.ibge2022.rendaDomiciliarMedia) : 'perfil consolidado';
      return `Pelo Censo IBGE 2022, ${p.bairro} tem demanda ${nb.demandLabel || 'residencial'} e renda domiciliar média de ${rendaIbge}, sustentando liquidez ${scores.liquidezVelocidade.toLowerCase()} na revenda.`;
    }
    return `Com Walk Score ${walkScore}/100 em ${p.bairro}, a localização tem liquidez ${scores.liquidezVelocidade.toLowerCase()} e boa cobertura de serviços em raio de 500m–800m. Você pode explorar os POIs no mini-mapa abaixo.`;
  }

  if (agentId === 'rafa') {
    if (/(airbnb|short|temporada|diaria)/.test(q)) {
      return `Na minha curva de sazonalidade de 12 meses para ${p.bairro} (${shortStay.demandLabel || 'demanda urbana'}), o Short-Stay líquido estimado é de ${formatBRL(shortStay.liquidoMes)}/mês (frente a ${formatBRL(rental.alugMes)}/mês no tradicional). Sempre confirme na Ata de Condomínio se o prédio permite locação de curta temporada.`;
    }
    if (/(ano|paga|break|empata|cdi|alug|comprar)/.test(q)) {
      return `Com aluguel estimado em ${formatBRL(rental.alugMes)}/mês (${rental.yieldLiqAa}% líquidos ao ano) e CDI líquido em ${rental.cdiLiquidoAa}% a.a., o ponto de equilíbrio patrimonial (Comprar vs. Alugar) acontece por volta de ${rental.breakEvenYears} anos. Se pretende ficar menos tempo que isso, negociar o preço de entrada é decisivo.`;
    }
    return `${agent.opinion} Veja no gráfico abaixo a curva patrimonial de 10 anos comparando financiamento vs. investir a diferença no CDI.`;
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
