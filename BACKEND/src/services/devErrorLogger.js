// Ring buffer em memória para diagnóstico exclusivo do Desenvolvedor (Backend, Oracle DB e Frontend)
const MAX_LOGS = 120;
const errorBuffer = [];
let seqId = 1;

const trimStack = (stack) => {
  if (!stack) return '';
  return String(stack)
    .split('\n')
    .slice(0, 8)
    .join('\n')
    .slice(0, 1200);
};

export function classifyInfraError({ origin = 'BACKEND', message = '', stack = '', statusCode = null, route = '' }) {
  const text = `${message} ${stack}`.toUpperCase();
  const originUpper = String(origin || 'BACKEND').toUpperCase();

  // 1. Erros de Banco Oracle
  if (
    text.includes('ORA-') ||
    text.includes('NJS-') ||
    text.includes('DPI-') ||
    text.includes('ORACLE') ||
    text.includes('POOL') ||
    text.includes('WALLET')
  ) {
    let comoConsertar = 'Verifique a conexão com o Oracle Autonomous DB na VM e os logs do PM2.';
    if (text.includes('NJS-040') || text.includes('POOL')) {
      comoConsertar = 'Pool Oracle saturado ou conexão presa. Verifique se alguma consulta não fechou conn.close() no bloco finally e reinicie o PM2 se necessário.';
    } else if (text.includes('ORA-00904') || text.includes('ORA-00942')) {
      comoConsertar = 'Coluna ou tabela inexistente no Oracle. Confira o nome da tabela/coluna na query SQL do Backend.';
    } else if (text.includes('ORA-00001')) {
      comoConsertar = 'Chave duplicada (UNIQUE constraint) no Oracle. Use MERGE INTO em vez de INSERT direto.';
    } else if (text.includes('ORA-12') || text.includes('TNS') || text.includes('WALLET')) {
      comoConsertar = 'Falha de rede ou Wallet Oracle expirada/ausente na VM. Verifique a pasta wallet_painel e a conectividade da VM.';
    }
    return {
      categoria: 'BANCO ORACLE',
      onde: 'Servidor / Banco de Dados Oracle (VM Oracle)',
      comoConsertar
    };
  }

  // 2. Erros de Frontend (React / JS no navegador do usuário)
  if (originUpper === 'FRONTEND') {
    let comoConsertar = 'Erro no código do Frontend (React/JS). Verifique o arquivo/linha no Stack Trace abaixo e corrija no diretório FRONTEND/src.';
    if (text.includes('REFERENCEERROR') || text.includes('IS NOT DEFINED')) {
      comoConsertar = 'Variável ou função usada sem importação no Frontend. Confira os imports no componente indicado no Stack Trace.';
    } else if (text.includes('CANNOT READ PROPERTIES OF UNDEFINED') || text.includes('CANNOT READ PROPERTIES OF NULL') || text.includes('TYPEERROR')) {
      comoConsertar = 'Um campo chegou vazio/nulo no Frontend antes de renderizar. Adicione proteção opcional (?.) ou valor padrão no componente.';
    } else if (text.includes('LOADING CHUNK') || text.includes('DYNAMICALLY IMPORTED MODULE')) {
      comoConsertar = 'Navegador com cache de versão antiga após deploy. Recarregar a página resolve (o auto-reload já trata isso).';
    } else if (text.includes('FAILED TO FETCH') || text.includes('NETWORKERROR')) {
      comoConsertar = 'Falha de rede entre o navegador e a API. Verifique se o Backend PM2 está online (/api/status) ou se a internet da loja oscilou.';
    }
    return {
      categoria: 'FRONTEND',
      onde: 'Frontend (Navegador / React — Firebase Hosting)',
      comoConsertar
    };
  }

  // 3. Erros de Servidor Backend (Node.js / Express)
  let comoConsertar = 'Erro no código do Servidor Backend (Node.js). Verifique a rota e o Stack Trace abaixo dentro de BACKEND/src e suba a correção.';
  if (text.includes('JWT') || text.includes('TOKEN')) {
    comoConsertar = 'Problema de autenticação JWT. Confira JWT_SECRET no .env da VM ou sessão expirada do usuário.';
  } else if (text.includes('ECONNREFUSED') || text.includes('ETIMEDOUT')) {
    comoConsertar = 'Serviço externo/banco recusou conexão ou deu timeout a partir da VM Oracle. Verifique rede e status dos serviços.';
  } else if (text.includes('SYNTAXERROR') || text.includes('JSON')) {
    comoConsertar = 'JSON malformado recebido ou lido do banco. Verifique o payload da rota ' + (route || 'afetada') + '.';
  } else if (statusCode === 500) {
    comoConsertar = 'Exceção interna na rota ' + (route || '') + ' do Backend. Leia a mensagem/stack abaixo e corrija o controller correspondente em BACKEND/src/controllers.';
  }

  return {
    categoria: 'SERVIDOR',
    onde: 'Servidor Backend (Node.js / PM2 — VM Oracle)',
    comoConsertar
  };
}

export function recordInfraError({
  origin = 'BACKEND',
  level = 'ERROR',
  route = '',
  storeId = '',
  username = '',
  statusCode = null,
  message = 'Erro desconhecido',
  stack = ''
}) {
  const cleanMsg = String(message || 'Erro desconhecido').slice(0, 600);
  const cleanStack = trimStack(stack);
  const now = Date.now();

  // Deduplica erros idênticos dentro de 5 segundos para evitar poluição
  const recent = errorBuffer[0];
  if (
    recent &&
    recent.message === cleanMsg &&
    recent.route === route &&
    recent.origin === origin &&
    now - recent.timestampMs < 5000
  ) {
    recent.occurrences = (recent.occurrences || 1) + 1;
    recent.timestamp = new Date(now).toISOString();
    recent.timestampMs = now;
    return recent;
  }

  const diagnosis = classifyInfraError({ origin, message: cleanMsg, stack: cleanStack, statusCode, route });

  const entry = {
    id: `err-${now}-${seqId++}`,
    timestamp: new Date(now).toISOString(),
    timestampMs: now,
    origin: String(origin || 'BACKEND').toUpperCase(),
    level: String(level || 'ERROR').toUpperCase(),
    route: String(route || '').slice(0, 200),
    storeId: String(storeId || ''),
    username: String(username || ''),
    statusCode: statusCode || null,
    message: cleanMsg,
    stack: cleanStack,
    occurrences: 1,
    diagnosis
  };

  errorBuffer.unshift(entry);
  if (errorBuffer.length > MAX_LOGS) {
    errorBuffer.length = MAX_LOGS;
  }
  return entry;
}

export function getInfraErrors() {
  return errorBuffer.map(({ timestampMs, ...rest }) => rest);
}

export function clearInfraErrors() {
  const cleared = errorBuffer.length;
  errorBuffer.length = 0;
  return cleared;
}
