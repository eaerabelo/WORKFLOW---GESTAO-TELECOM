// FRONTEND/src/utils/stores.js

export const STORES = [
  { id: 'DEFAULT', name: 'Administração Geral', code: 'DEV', sap: '0000', aliases: ['ADMIN', 'GERAL'] },
  { id: 'morumbi', name: 'LP MORUMBI', code: 'LB31', sap: '1119', aliases: ['MORUMBI', 'SHOPPING_MORUMBI'] },
  { id: 'shopping_butanta', name: 'LP BUTANTÃ', code: 'G5Z9', sap: '1170', aliases: ['BUTANTA', 'BUTANTÃ', 'SHOPPING_BUTANTA'] },
  { id: 'market_place', name: 'LP MARKET PLACE', code: 'LB39', sap: '1136', aliases: ['MARKETPLACE', 'MARKET_PLACE', 'MARKET PLACE'] },
  { id: 'campo_limpo', name: 'LP CAMPO LIMPO', code: 'MOV4', sap: '1153', aliases: ['CAMPOLIMPO', 'CAMPO_LIMPO', 'CAMPO LIMPO'] },
  { id: 'central_plaza', name: 'LP CENTRAL PLAZA', code: 'LB16', sap: '1109', aliases: ['CENTRALPLAZA', 'CENTRAL_PLAZA', 'CENTRAL PLAZA'] },
  { id: 'jardim_sul', name: 'LP JARDIM SUL', code: 'LB42', sap: '1134', aliases: ['JARDIMSUL', 'JARDIM_SUL', 'JARDIM SUL'] },
  { id: 'interlagos', name: 'LP INTERLAGOS', code: 'LB27', sap: '1115', aliases: ['INTERLAGOS', 'SHOPPING_INTERLAGOS'] },
  { id: 'eldorado', name: 'LP ELDORADO', code: 'LB23', sap: '1111', aliases: ['ELDORADO', 'SHOPPING_ELDORADO'] },
  { id: 'vila_olimpia', name: 'LP VILA OLÍMPIA', code: 'LB49', sap: '1144', aliases: ['VILAOLIMPIA', 'VILA_OLIMPIA', 'VILA OLIMPIA'] },
  { id: 'center_norte', name: 'LP CENTER NORTE', code: 'LB14', sap: '1108', aliases: ['CENTERNORTE', 'CENTER_NORTE', 'CENTER NORTE'] },
  { id: 'ibirapuera', name: 'LP IBIRAPUERA', code: 'LB25', sap: '1114', aliases: ['IBIRAPUERA', 'SHOPPING_IBIRAPUERA'] },
  { id: 'iguatemi_jk', name: 'LP IGUATEMI JK', code: '8QIY', sap: '11A2', aliases: ['IGUATEMIJK', 'IGUATEMI_JK', 'IGUATEMI JK', 'JK', 'JK IGUATEMI'] },
  { id: 'iguatemi_sp', name: 'LP IGUATEMI SÃO PAULO', code: 'LB28', sap: '1129', aliases: ['IGUATEMISP', 'IGUATEMI_SP', 'IGUATEMI SAO PAULO', 'IGUATEMI'] },
  { id: 'shopping_villa_lobos', name: 'LP VILLA LOBOS', code: 'LB43', sap: '1137', aliases: ['VILLALOBOS', 'VILLA_LOBOS', 'VILLA LOBOS', 'SHOPPING_VILLA_LOBOS'] },
  { id: 'tiete_plaza', name: 'LP TIETÊ PLAZA', code: 'FP41', sap: '11C1', aliases: ['TIETEPLAZA', 'TIETE_PLAZA', 'TIETE PLAZA', 'TIETE'] },
  { id: 'shopping_raposo', name: 'LP RAPOSO', code: 'K7W8', sap: '1146', aliases: ['RAPOSO', 'SHOPPING_RAPOSO'] },
  { id: 'cidade_jardim', name: 'LP CIDADE JARDIM', code: 'LB47', sap: '1143', aliases: ['CIDADEJARDIM', 'CIDADE_JARDIM', 'CIDADE JARDIM'] },
  { id: 'shopping_bourbon', name: 'LP BOURBON POMPÉIA', code: 'LB46', sap: '1142', aliases: ['BOURBON', 'BOURBON_POMPEIA', 'BOURBON POMPEIA', 'POMPEIA', 'SHOPPING_BOURBON'] },
  { id: 'shopping_west_plaza', name: 'LP WEST PLAZA', code: 'LB36', sap: '1123', aliases: ['WESTPLAZA', 'WEST_PLAZA', 'WEST PLAZA', 'SHOPPING_WEST_PLAZA'] },
  { id: 'lapa', name: 'LP LAPA', code: 'FKJ6', sap: '11B7', aliases: ['LAPA', 'SHOPPING_LAPA'] },
  { id: 'shopping_higienopolis', name: 'LP HIGIENÓPOLIS', code: 'LB24', sap: '1112', aliases: ['HIGIENOPOLIS', 'HIGIENÓPOLIS', 'PATIO HIGIENOPOLIS', 'SHOPPING_HIGIENOPOLIS'] },
  { id: 'cidade_sao_paulo', name: 'LP CIDADE SÃO PAULO', code: 'CSNJ', sap: '11C2', aliases: ['CIDADESPAULO', 'CIDADE_SAO_PAULO', 'CIDADE SAO PAULO'] },
  { id: 'light', name: 'LP LIGHT', code: 'KLU5', sap: '11B8', aliases: ['LIGHT', 'SHOPPING LIGHT'] },
  { id: 'frei_caneca', name: 'LP FREI CANECA', code: 'KP8I', sap: '1164', aliases: ['FREICANECA', 'FREI_CANECA', 'FREI CANECA'] },
  { id: 'patio_paulista', name: 'LP PÁTIO PAULISTA', code: '30XG', sap: '1165', aliases: ['PATIOPAULISTA', 'PATIO_PAULISTA', 'PATIO PAULISTA', 'PAULISTA'] },
  { id: 'metro_santa_cruz', name: 'LP METRÔ SANTA CRUZ', code: 'LB35', sap: '1122', aliases: ['SANTACRUZ', 'SANTA_CRUZ', 'METRO SANTA CRUZ', 'METRO_SANTA_CRUZ'] },
  { id: 'plaza_sul', name: 'LP PLAZA SUL', code: 'LB34', sap: '1121', aliases: ['PLAZASUL', 'PLAZA_SUL', 'PLAZA SUL'] },
  { id: 'tatuape_2', name: 'LP TATUAPÉ II', code: 'LB40', sap: '1140', aliases: ['TATUAPE2', 'TATUAPE_II', 'TATUAPE II', 'TATUAPÉ 2', 'TATUAPE 2', 'BOULEVARD TATUAPE'] },
  { id: 'analia_franco', name: 'LP ANÁLIA FRANCO', code: 'LB41', sap: '1131', aliases: ['ANALIAFRANCO', 'ANALIA_FRANCO', 'ANALIA FRANCO'] },
  { id: 'aricanduva', name: 'LP ARICANDUVA', code: 'LB13', sap: '1116', aliases: ['ARICANDUVA', 'SHOPPING ARICANDUVA'] },
  { id: 'metro_itaquera', name: 'LP METRÔ ITAQUERA', code: 'LB45', sap: '1139', aliases: ['ITAQUERA', 'METRO_ITAQUERA', 'METRO ITAQUERA'] },
  { id: 'mooca', name: 'LP MOOCA', code: 'ULH8', sap: '1158', aliases: ['MOOCA', 'MOOCA PLAZA'] },
  { id: 'metro_tatuape', name: 'LP METRÔ TATUAPÉ', code: 'LB29', sap: '1117', aliases: ['TATUAPE', 'METRO_TATUAPE', 'METRO TATUAPE'] },
  { id: 'abc_plaza', name: 'LP ABC PLAZA', code: 'LB01', sap: '1107', aliases: ['ABCPLAZA', 'ABC_PLAZA', 'ABC PLAZA', 'ABC'] },
  { id: 'maua', name: 'LP MAUÁ', code: 'LUWQ', sap: '1156', aliases: ['MAUA', 'MAUÁ', 'MAUA PLAZA'] },
  { id: 'metropole', name: 'LP METRÓPOLE', code: 'RU9F', sap: '1155', aliases: ['METROPOLE', 'METRÓPOLE', 'SHOPPING METROPOLE'] },
  { id: 'sao_caetano', name: 'LP SÃO CAETANO', code: 'FGQE', sap: '1157', aliases: ['SAOCAETANO', 'SAO_CAETANO', 'SAO CAETANO', 'PARK SHOPPING SAO CAETANO'] },
  { id: 'praca_da_moca', name: 'LP PRAÇA DA MOÇA', code: 'KN9L', sap: '1148', aliases: ['PRACADAMOCA', 'PRACA_DA_MOCA', 'PRACA DA MOCA', 'DIADEMA'] },
  { id: 'guarulhos', name: 'LP GUARULHOS', code: 'LB44', sap: '1132', aliases: ['GUARULHOS', 'INTERNACIONAL_GUARULHOS', 'INTERNACIONAL GUARULHOS'] },
  { id: 'guarulhos_2', name: 'LP GUARULHOS II', code: 'UTK5', sap: '1138', aliases: ['GUARULHOS2', 'GUARULHOS_II', 'GUARULHOS II', 'GUARULHOS 2', 'MAIA', 'PARQUE SHOPPING MAIA'] },
  { id: 'barueri', name: 'LP BARUERI', code: 'HOQL', sap: '1162', aliases: ['BARUERI', 'PARQUE BARUERI'] },
  { id: 'tambore', name: 'LP TAMBORÉ', code: 'P0HJ', sap: '1179', aliases: ['TAMBORE', 'TAMBORÉ', 'SHOPPING TAMBORE'] },
  { id: 'granja_vianna', name: 'LP GRANJA VIANNA', code: 'QGBU', sap: '1147', aliases: ['GRANJAVIANNA', 'GRANJA_VIANNA', 'GRANJA VIANNA', 'COTIA'] },
  { id: 'iguatemi_alphaville', name: 'LP IGUATEMI ALPHAVILLE', code: 'HIDH', sap: '1189', aliases: ['ALPHAVILLE', 'IGUATEMI_ALPHAVILLE', 'IGUATEMI ALPHAVILLE'] },
  { id: 'maxi_jundiai', name: 'LP MAXI SHOPPING JUNDIAI', code: 'LB48', sap: '11B6', aliases: ['MAXIJUNDIAI', 'MAXI_JUNDIAI', 'MAXI JUNDIAI', 'MAXI SHOPPING JUNDIAI'] },
  { id: 'plaza_itu', name: 'LP PLAZA ITU', code: 'UQJL', sap: '11B3', aliases: ['PLAZAITU', 'PLAZA_ITU', 'PLAZA ITU', 'ITU'] },
  { id: 'shopping_jundiai', name: 'LP SHOPPING JUNDIAÍ', code: 'HFHC', sap: '11A9', aliases: ['JUNDIAI', 'SHOPPING_JUNDIAI', 'SHOPPING JUNDIAI'] },
  { id: 'calcadao', name: 'LP CALÇADÃO OSASCO', code: 'LB32', sap: '1120', aliases: ['OSASCO', 'CALCADAO_OSASCO', 'CALCADAO OSASCO', 'CALCADAO'] },
  { id: 'uniao_osasco', name: 'LP UNIÃO OSASCO', code: 'AT1M', sap: '1150', aliases: ['UNIAO_OSASCO', 'UNIAOOSASCO', 'UNIAO OSASCO', 'UNIAO'] }
];

const normalizeText = (text) => {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();
};

export const findStore = (input) => {
  if (!input) return null;
  const raw = String(input).trim();
  if (!raw) return null;

  const clean = normalizeText(raw);
  const cleanNoLP = clean.replace(/^LP\s*[-_]?\s*/i, '').trim();
  const tokens = clean.split(/[\s\-_/\\,;:|]+/).filter(Boolean);

  // 1. Correspondência exata direta (ID interno, CODE ID, SAP, NOME ou ALIAS)
  let found = STORES.find(store => {
    const sId = normalizeText(store.id);
    const sCode = normalizeText(store.code);
    const sSap = normalizeText(store.sap);
    const sName = normalizeText(store.name);
    const sNameNoLP = sName.replace(/^LP\s*[-_]?\s*/i, '').trim();

    if (sId === clean || sId === cleanNoLP) return true;
    if (sCode === clean || sCode === cleanNoLP) return true;
    if (sSap && (sSap === clean || sSap === cleanNoLP)) return true;
    if (sName === clean || sNameNoLP === cleanNoLP) return true;

    if (Array.isArray(store.aliases)) {
      return store.aliases.some(alias => {
        const aNorm = normalizeText(alias);
        return aNorm === clean || aNorm === cleanNoLP;
      });
    }
    return false;
  });

  if (found) return found;

  // 2. Busca por tokens/palavras (ex: "K7W8 RAPOSO", "1146 RAPOSO", "RAPOSO 1146", "K7W8 1146", "LB31 MORUMBI")
  const matchedByTokens = STORES.filter(store => {
    const sCode = normalizeText(store.code);
    const sSap = normalizeText(store.sap);
    return tokens.some(token => token === sCode || (sSap && token === sSap));
  });

  if (matchedByTokens.length === 1) {
    return matchedByTokens[0];
  } else if (matchedByTokens.length > 1) {
    return null;
  }

  // 3. Busca por nome/alias exato sem prefixo LP
  found = STORES.find(store => {
    const sName = normalizeText(store.name);
    const sNameNoLP = sName.replace(/^LP\s*[-_]?\s*/i, '').trim();
    const sId = normalizeText(store.id);

    if (cleanNoLP.length >= 4 && (sNameNoLP === cleanNoLP || sId === cleanNoLP)) return true;

    if (Array.isArray(store.aliases)) {
      return store.aliases.some(alias => {
        const aNorm = normalizeText(alias);
        return aNorm.length >= 4 && aNorm === cleanNoLP;
      });
    }
    return false;
  });

  if (found) return found;

  // 4. Substring parcial segura (retorna quando identifica inequivocamente 1 loja)
  const partialMatches = STORES.filter(store => {
    if (store.id === 'DEFAULT') return false;
    const sNameNoLP = normalizeText(store.name).replace(/^LP\s*[-_]?\s*/i, '').trim();
    const sId = normalizeText(store.id);

    if (cleanNoLP.length >= 4 && (sNameNoLP.includes(cleanNoLP) || cleanNoLP.includes(sNameNoLP))) return true;
    if (cleanNoLP.length >= 4 && sId.includes(cleanNoLP)) return true;

    if (Array.isArray(store.aliases)) {
      return store.aliases.some(alias => {
        const aNorm = normalizeText(alias);
        return aNorm.length >= 4 && (cleanNoLP.includes(aNorm) || aNorm.includes(cleanNoLP));
      });
    }
    return false;
  });

  if (partialMatches.length === 1) {
    return partialMatches[0];
  }

  return null;
};

export const getCurrentStore = () => {
  let storeId = typeof window !== 'undefined' ? localStorage.getItem('storeId') : null;
  if (typeof window !== 'undefined') {
    try {
      const sess = JSON.parse(localStorage.getItem('sessionUser') || '{}');
      if (sess && sess.storeId && sess.storeId !== 'DEFAULT') {
        storeId = sess.storeId;
      } else if (!storeId && sess && sess.storeId) {
        storeId = sess.storeId;
      }
    } catch (e) {}
  }
  return findStore(storeId) || STORES[STORES.length - 1]; // fallback to uniao_osasco
};

export const getCurrentStoreName = () => {
  return getCurrentStore().name;
};

export const getCurrentStoreCode = () => {
  return getCurrentStore().code;
};

export const getCurrentStoreSap = () => {
  return getCurrentStore().sap || '';
};

/**
 * Busca loja EXCLUSIVAMENTE por Código ID exato (ex: AT1M, LB31, K7W8) ou Código SAP exato (ex: 1150, 1119).
 * Bloqueia descoberta por nome de shopping ou apelido no cadastro.
 */
export const findStoreByExactCode = (input) => {
  if (!input) return null;
  const clean = String(input).trim().toUpperCase();
  if (!clean || clean.length < 3 || clean === 'DEV' || clean === '0000' || clean === 'DEFAULT') return null;
  return STORES.find((store) => {
    if (store.id === 'DEFAULT') return false;
    const code = String(store.code || '').trim().toUpperCase();
    const sap = String(store.sap || '').trim().toUpperCase();
    return (code && code === clean) || (sap && sap === clean);
  }) || null;
};
