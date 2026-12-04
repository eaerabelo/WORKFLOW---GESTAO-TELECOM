import React, { useEffect, useMemo, useState } from 'react';
import {
  X, Search, RefreshCw, Database, CheckCircle2, AlertTriangle,
  ArrowRightCircle, Building2, Users, ShoppingBag, Smartphone, ShieldAlert,
  Bug, Server, Monitor, Trash2, Copy, Wrench
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  fetchDevStoresHealthAPI,
  fetchDevInfraErrorsAPI,
  clearDevInfraErrorsAPI
} from '../services/api.js';
import { STORES } from '../utils/stores.js';

export function DevStoreModal({ isOpen, onClose, currentStoreId }) {
  const [activeDevTab, setActiveDevTab] = useState('LOJAS'); // LOJAS | ERROS
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);
  const [infraData, setInfraData] = useState(null);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState('ALL'); // ALL | ACTIVE | EMPTY | ALERT
  const [errorFilter, setErrorFilter] = useState('ALL'); // ALL | SERVIDOR | BANCO ORACLE | FRONTEND

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [storesRes, infraRes] = await Promise.all([
        fetchDevStoresHealthAPI(),
        fetchDevInfraErrorsAPI().catch(() => null)
      ]);
      setData(storesRes);
      if (infraRes) setInfraData(infraRes);
    } catch (err) {
      setError(err?.message || 'Erro ao consultar diagnóstico Oracle.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadAll();
    }
  }, [isOpen]);

  const fallbackStores = useMemo(
    () =>
      STORES.filter((s) => s.id !== 'DEFAULT').map((s) => ({
        id: s.id,
        name: s.name,
        code: s.code,
        sap: s.sap,
        status: 'OK',
        inLojasSistema: true,
        lojasCodeMatch: true,
        inConfiguracoes: true,
        configInfoMatch: true,
        counts: { usuarios: 0, vendas: 0, simcards: 0, reprovados: 0, campanhas: 0 }
      })),
    []
  );

  const storesList = data?.stores || fallbackStores;

  const filteredStores = useMemo(() => {
    const q = search.trim().toLowerCase();
    return storesList.filter((s) => {
      if (filterMode === 'ACTIVE' && (s.counts?.usuarios || 0) === 0 && (s.counts?.vendas || 0) === 0) return false;
      if (filterMode === 'EMPTY' && (s.counts?.usuarios || 0) > 0) return false;
      if (filterMode === 'ALERT' && s.status === 'OK') return false;
      if (!q) return true;
      return (
        String(s.name || '').toLowerCase().includes(q) ||
        String(s.code || '').toLowerCase().includes(q) ||
        String(s.sap || '').toLowerCase().includes(q) ||
        String(s.id || '').toLowerCase().includes(q)
      );
    });
  }, [storesList, search, filterMode]);

  const infraErrors = infraData?.errors || [];
  const filteredErrors = useMemo(() => {
    return infraErrors.filter((e) => {
      if (errorFilter === 'ALL') return true;
      return String(e?.diagnosis?.categoria || '').toUpperCase() === errorFilter;
    });
  }, [infraErrors, errorFilter]);

  if (!isOpen) return null;

  const handleEnterStore = (store) => {
    localStorage.setItem('storeId', store.id);
    toast.loading(`Entrando em ${store.name} (${store.code} | SAP ${store.sap})...`, { duration: 1500 });
    setTimeout(() => {
      window.location.reload();
    }, 450);
  };

  const handleClearErrors = async () => {
    try {
      await clearDevInfraErrorsAPI();
      setInfraData((prev) => (prev ? { ...prev, errors: [] } : prev));
      toast.success('Logs de erro limpos com sucesso.');
    } catch (err) {
      toast.error(err?.message || 'Erro ao limpar logs.');
    }
  };

  const handleCopyError = (errItem) => {
    const text = [
      `[${errItem.diagnosis?.categoria || errItem.origin}] ${errItem.timestamp}`,
      `Onde: ${errItem.diagnosis?.onde || errItem.origin}`,
      `Loja: ${errItem.storeId || '-'} | Usuário: ${errItem.username || '-'}`,
      `Rota/Tela: ${errItem.route || '-'}`,
      `Erro: ${errItem.message}`,
      `Como consertar: ${errItem.diagnosis?.comoConsertar || '-'}`,
      errItem.stack ? `Stack:\n${errItem.stack}` : ''
    ].filter(Boolean).join('\n');
    navigator.clipboard?.writeText(text);
    toast.success('Diagnóstico do erro copiado!');
  };

  const summary = data?.summary;
  const serverInfo = infraData?.serverInfo;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 backdrop-blur-sm p-2 sm:p-4 animate-fade-in no-print"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 bg-neutral-950 text-white flex items-center justify-between gap-3 shrink-0 border-b border-neutral-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#E3000F] flex items-center justify-center shrink-0 shadow-lg shadow-red-600/30">
              <Database size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest bg-[#E3000F] text-white">
                  Modo Desenvolvedor
                </span>
                <span className="text-[11px] text-neutral-400 hidden sm:inline">
                  Acesso Global Invisível
                </span>
              </div>
              <h2 className="text-sm sm:text-base font-black tracking-tight truncate mt-0.5">
                Central de Lojas, Oracle DB & Diagnóstico de Infra
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadAll}
              disabled={loading}
              className="px-3 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              title="Atualizar diagnóstico"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Atualizar</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white transition-colors cursor-pointer"
              title="Fechar"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 sm:px-6 pt-2.5 bg-neutral-900 text-white flex items-center gap-2 border-b border-neutral-800 shrink-0 overflow-x-auto scrollbar-hide">
          <button
            type="button"
            onClick={() => setActiveDevTab('LOJAS')}
            className={`px-3.5 py-2 rounded-t-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeDevTab === 'LOJAS'
                ? 'bg-white dark:bg-neutral-950 text-neutral-900 dark:text-white'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <Building2 size={14} />
            <span>Raio-X Lojas (49)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveDevTab('ERROS')}
            className={`px-3.5 py-2 rounded-t-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeDevTab === 'ERROS'
                ? 'bg-white dark:bg-neutral-950 text-neutral-900 dark:text-white'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <Bug size={14} />
            <span>Erros de Infra & Código</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                infraErrors.length > 0
                  ? 'bg-[#E3000F] text-white'
                  : 'bg-emerald-600/25 text-emerald-400'
              }`}
            >
              {infraErrors.length}
            </span>
          </button>
        </div>

        {error && (
          <div className="mx-4 sm:mx-6 mt-3 px-4 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs font-bold text-red-700 dark:text-red-300 flex items-center gap-2 shrink-0">
            <ShieldAlert size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {activeDevTab === 'LOJAS' ? (
          <>
            {/* Summary KPIs */}
            <div className="px-4 sm:px-6 py-3 bg-neutral-50 dark:bg-neutral-950/60 border-b border-neutral-200 dark:border-neutral-800 grid grid-cols-2 sm:grid-cols-5 gap-2 shrink-0">
              <div className="bg-white dark:bg-neutral-900 rounded-xl p-2.5 border border-neutral-200 dark:border-neutral-800">
                <div className="text-[10px] font-bold uppercase text-neutral-400 flex items-center gap-1">
                  <Building2 size={11} /> Lojas OK
                </div>
                <div className="text-base sm:text-lg font-black text-emerald-600 dark:text-emerald-400">
                  {summary ? `${summary.healthyStores}/${summary.totalStores}` : '...'}
                </div>
              </div>
              <div className="bg-white dark:bg-neutral-900 rounded-xl p-2.5 border border-neutral-200 dark:border-neutral-800">
                <div className="text-[10px] font-bold uppercase text-neutral-400 flex items-center gap-1">
                  <AlertTriangle size={11} /> Alertas DB
                </div>
                <div className={`text-base sm:text-lg font-black ${(summary?.alertStores || 0) > 0 ? 'text-[#E3000F]' : 'text-neutral-700 dark:text-neutral-200'}`}>
                  {summary ? summary.alertStores : '...'}
                </div>
              </div>
              <div className="bg-white dark:bg-neutral-900 rounded-xl p-2.5 border border-neutral-200 dark:border-neutral-800">
                <div className="text-[10px] font-bold uppercase text-neutral-400 flex items-center gap-1">
                  <Users size={11} /> Usuários
                </div>
                <div className="text-base sm:text-lg font-black text-neutral-800 dark:text-neutral-100">
                  {summary ? summary.totalUsers : '...'}
                </div>
              </div>
              <div className="bg-white dark:bg-neutral-900 rounded-xl p-2.5 border border-neutral-200 dark:border-neutral-800">
                <div className="text-[10px] font-bold uppercase text-neutral-400 flex items-center gap-1">
                  <ShoppingBag size={11} /> Vendas
                </div>
                <div className="text-base sm:text-lg font-black text-neutral-800 dark:text-neutral-100">
                  {summary ? summary.totalVendas : '...'}
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1 bg-white dark:bg-neutral-900 rounded-xl p-2.5 border border-neutral-200 dark:border-neutral-800">
                <div className="text-[10px] font-bold uppercase text-neutral-400 flex items-center gap-1">
                  <Smartphone size={11} /> Simcards
                </div>
                <div className="text-base sm:text-lg font-black text-neutral-800 dark:text-neutral-100">
                  {summary ? summary.totalSimcards : '...'}
                </div>
              </div>
            </div>

            {/* Search & Filters */}
            <div className="px-4 sm:px-6 py-3 bg-white dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between shrink-0">
              <div className="relative flex-1">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar loja por Nome, Código (LB31) ou SAP (1119)..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs sm:text-sm font-semibold text-neutral-800 dark:text-neutral-100 outline-none focus:border-[#E3000F]"
                />
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide">
                {[
                  { id: 'ALL', label: 'Todas' },
                  { id: 'ACTIVE', label: 'Com Uso' },
                  { id: 'EMPTY', label: 'Sem Usuários' },
                  { id: 'ALERT', label: 'Alertas' }
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilterMode(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      filterMode === f.id
                        ? 'bg-[#E3000F] text-white'
                        : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Table */}
            <div className="flex-1 overflow-auto p-3 sm:p-5 bg-neutral-50/60 dark:bg-neutral-950/40">
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-x-auto shadow-sm">
                <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
                  <thead className="bg-neutral-100 dark:bg-neutral-800/80 text-neutral-500 dark:text-neutral-400 uppercase text-[10px] font-black tracking-wider border-b border-neutral-200 dark:border-neutral-700 sticky top-0 z-10">
                    <tr>
                      <th className="px-4 py-3">Loja</th>
                      <th className="px-3 py-3 text-center">Código</th>
                      <th className="px-3 py-3 text-center">SAP</th>
                      <th className="px-3 py-3 text-center">Oracle DB</th>
                      <th className="px-3 py-3 text-center">Usuários</th>
                      <th className="px-3 py-3 text-center">Vendas</th>
                      <th className="px-3 py-3 text-center">Simcards</th>
                      <th className="px-3 py-3 text-center">Reprov.</th>
                      <th className="px-4 py-3 text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                    {filteredStores.map((store) => {
                      const isCurrent = store.id === currentStoreId;
                      return (
                        <tr
                          key={store.id}
                          className={`transition-colors ${
                            isCurrent
                              ? 'bg-red-50/70 dark:bg-[#E3000F]/10'
                              : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/40'
                          }`}
                        >
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-neutral-800 dark:text-neutral-100">{store.name}</span>
                              {isCurrent && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-[#E3000F] text-white">
                                  Atual
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-neutral-400 font-mono">{store.id}</div>
                          </td>
                          <td className="px-3 py-2.5 text-center font-mono font-bold text-neutral-700 dark:text-neutral-200">
                            {store.code}
                          </td>
                          <td className="px-3 py-2.5 text-center font-mono font-bold text-neutral-700 dark:text-neutral-200">
                            {store.sap}
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            {store.status === 'OK' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                                <CheckCircle2 size={11} /> OK
                              </span>
                            ) : (
                              <span
                                title={[
                                  !store.inLojasSistema && 'Falta registro em LOJAS_SISTEMA',
                                  store.inLojasSistema && !store.lojasCodeMatch && 'Código/SAP divergente em LOJAS_SISTEMA',
                                  !store.inConfiguracoes && 'Falta registro em CONFIGURACOES',
                                  store.inConfiguracoes && !store.configInfoMatch && 'storeInfo (Código/SAP) ausente ou divergente em CONFIGURACOES'
                                ].filter(Boolean).join(' • ')}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800 cursor-help"
                              >
                                <AlertTriangle size={11} /> ALERTA
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-center font-bold text-neutral-700 dark:text-neutral-200">
                            {store.counts?.usuarios ?? 0}
                          </td>
                          <td className="px-3 py-2.5 text-center font-bold text-neutral-700 dark:text-neutral-200">
                            {store.counts?.vendas ?? 0}
                          </td>
                          <td className="px-3 py-2.5 text-center font-bold text-neutral-700 dark:text-neutral-200">
                            {store.counts?.simcards ?? 0}
                          </td>
                          <td className="px-3 py-2.5 text-center font-bold text-neutral-500 dark:text-neutral-400">
                            {store.counts?.reprovados ?? 0}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => handleEnterStore(store)}
                              className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                                isCurrent
                                  ? 'bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-300 dark:hover:bg-neutral-700'
                                  : 'bg-[#E3000F] hover:bg-red-700 text-white shadow-sm'
                              }`}
                            >
                              <ArrowRightCircle size={13} />
                              <span>{isCurrent ? 'Recarregar' : 'Entrar'}</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredStores.length === 0 && (
                      <tr>
                        <td colSpan={9} className="px-4 py-10 text-center text-neutral-400 font-semibold">
                          Nenhuma loja encontrada para o filtro informado.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Infra Status & Controls */}
            <div className="px-4 sm:px-6 py-3 bg-neutral-50 dark:bg-neutral-950/60 border-b border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-neutral-600 dark:text-neutral-300">
                <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                  Node: {serverInfo?.nodeVersion || '...'}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                  RAM: {serverInfo ? `${serverInfo.rssMB} MB` : '...'}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                  Pool Oracle: {serverInfo?.oraclePool ? `${serverInfo.oraclePool.connectionsInUse}/${serverInfo.oraclePool.poolMax}` : '...'}
                </span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { id: 'ALL', label: 'Todos' },
                  { id: 'SERVIDOR', label: 'Servidor' },
                  { id: 'BANCO ORACLE', label: 'Banco Oracle' },
                  { id: 'FRONTEND', label: 'Frontend' }
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setErrorFilter(f.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                      errorFilter === f.id
                        ? 'bg-[#E3000F] text-white'
                        : 'bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
                {infraErrors.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearErrors}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900 hover:bg-red-100 flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 size={12} /> Limpar
                  </button>
                )}
              </div>
            </div>

            {/* Error List */}
            <div className="flex-1 overflow-auto p-3 sm:p-5 bg-neutral-50/60 dark:bg-neutral-950/40 space-y-3">
              {filteredErrors.length === 0 ? (
                <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-10 text-center">
                  <CheckCircle2 size={36} className="mx-auto text-emerald-500 mb-3" />
                  <h3 className="text-sm font-black text-neutral-800 dark:text-neutral-100">
                    Nenhum erro de infraestrutura registrado!
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 max-w-md mx-auto">
                    Qualquer erro no Servidor (Node/PM2), Banco Oracle ou Frontend (React/Navegador) será capturado aqui automaticamente com diagnóstico de onde ocorreu e como consertar.
                  </p>
                </div>
              ) : (
                filteredErrors.map((errItem) => {
                  const cat = errItem.diagnosis?.categoria || 'SERVIDOR';
                  const badgeStyle =
                    cat === 'BANCO ORACLE'
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                      : cat === 'FRONTEND'
                      ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border-purple-300 dark:border-purple-800'
                      : 'bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300 border-red-300 dark:border-red-800';

                  return (
                    <div
                      key={errItem.id}
                      className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 shadow-sm space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${badgeStyle}`}>
                            {cat === 'BANCO ORACLE' ? <Database size={11} /> : cat === 'FRONTEND' ? <Monitor size={11} /> : <Server size={11} />}
                            {cat}
                          </span>
                          {errItem.occurrences > 1 && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200">
                              {errItem.occurrences}x
                            </span>
                          )}
                          <span className="text-[11px] font-mono text-neutral-400">
                            {new Date(errItem.timestamp).toLocaleString('pt-BR')}
                          </span>
                          {errItem.storeId && (
                            <span className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                              • Loja: {errItem.storeId}
                            </span>
                          )}
                          {errItem.username && (
                            <span className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                              • User: {errItem.username}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyError(errItem)}
                          className="px-2.5 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-[11px] font-bold text-neutral-700 dark:text-neutral-200 flex items-center gap-1 cursor-pointer"
                        >
                          <Copy size={12} /> Copiar Erro
                        </button>
                      </div>

                      {errItem.route && (
                        <div className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400 break-all">
                          Origem / Rota: <strong className="text-neutral-700 dark:text-neutral-200">{errItem.route}</strong>
                        </div>
                      )}

                      <div className="p-2.5 rounded-xl bg-red-50/70 dark:bg-red-950/30 border border-red-100 dark:border-red-900/40 font-mono text-xs text-red-700 dark:text-red-300 break-words">
                        {errItem.message}
                      </div>

                      <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 space-y-1">
                        <div className="text-[11px] font-black uppercase tracking-wider text-neutral-700 dark:text-neutral-200 flex items-center gap-1.5">
                          <Wrench size={12} className="text-[#E3000F]" />
                          Diagnóstico ({errItem.diagnosis?.onde || cat})
                        </div>
                        <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                          {errItem.diagnosis?.comoConsertar}
                        </p>
                      </div>

                      {errItem.stack && (
                        <details className="text-[11px]">
                          <summary className="cursor-pointer font-bold text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-200 select-none">
                            Ver detalhes técnicos (Stack Trace)
                          </summary>
                          <pre className="mt-2 p-3 rounded-xl bg-neutral-950 text-neutral-200 text-[10px] font-mono overflow-x-auto whitespace-pre-wrap break-all">
                            {errItem.stack}
                          </pre>
                        </details>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
