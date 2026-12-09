import "../styles/Campanhas/CampanhaStyle.css";
import React, { useState, useEffect, useMemo } from "react";
import {
  Megaphone,
  Plus,
  Edit3,
  Trash2,
  X,
  Calendar,
  Target,
  Award,
  CheckCircle2,
  AlertCircle,
  Trophy,
  Wifi,
  Smartphone,
  Flame,
  Zap,
  Sparkles,
  Shield,
  Star,
  Clock,
  Check,
  FileCheck2,
  TrendingUp,
  UserCheck,
  Crown,
  Medal
} from "lucide-react";
import toast from "react-hot-toast";
import { getTodaySP } from "../utils/masks";
import { getFirstName } from "../utils/nameFormatter.js";

// Tipos de Estilos de Campanhas Disponíveis com Indicadores Focados Dinâmicos
export const ESTILOS_CAMPANHA = [
  {
    id: "FIBRA",
    label: "Melhor Venda Fibra",
    icon: Wifi,
    cor: "from-[#E3000F] to-red-700",
    textCor: "text-[#E3000F]",
    borderCor: "border-red-500/40",
    bgBadge: "bg-red-500/20 text-[#E3000F] dark:text-red-400 border-red-500/40 font-black",
    desc: "Foco em Fibra Residencial e Fibra PME",
    indicadores: [
      { key: "pontosFibra", metric: "fibraPf", label: "Fibra Residencial (PF)", default: 10, cor: "text-[#E3000F]" },
      { key: "pontosFibraPme", metric: "fibraPme", label: "Fibra PME (Empresas)", default: 15, cor: "text-rose-500" },
      { key: "pontosTvBox", metric: "tvBox", label: "TV Box", default: 8, cor: "text-amber-500" },
    ],
  },
  {
    id: "APARELHO",
    label: "Melhor Venda Aparelho",
    icon: Smartphone,
    cor: "from-purple-500 to-indigo-600",
    textCor: "text-purple-500",
    borderCor: "border-purple-500/30",
    bgBadge: "bg-purple-500/10 text-purple-400 border-purple-500/30",
    desc: "Aparelho, Seguro, Acessórios, Trocafy e Claro Up",
    indicadores: [
      { key: "pontosAparelho", metric: "aparelho", label: "Aparelho / Smartphone", default: 8, cor: "text-purple-500" },
      { key: "pontosSeguro", metric: "seguro", label: "Seguro do Aparelho", default: 5, cor: "text-indigo-400" },
      { key: "pontosAcessorio", metric: "acessorio", label: "Acessórios", default: 3, cor: "text-red-500" },
      { key: "pontosTrocafy", metric: "trocafy", label: "Trocafy", default: 4, cor: "text-amber-500" },
      { key: "pontosClaroUp", metric: "claroUp", label: "Claro Up", default: 6, cor: "text-rose-500" },
    ],
  },
  {
    id: "MOVEL",
    label: "Melhor Venda Móvel",
    icon: Flame,
    cor: "from-[#E3000F] to-red-700",
    textCor: "text-[#E3000F]",
    borderCor: "border-red-500/30",
    bgBadge: "bg-red-500/10 text-red-400 border-red-500/30",
    desc: "Pós-Pago, Controle e Portabilidade / Migrações",
    indicadores: [
      { key: "pontosPosTitular", metric: "posTitular", label: "Pós-Pago Titular", default: 8, cor: "text-emerald-500" },
      { key: "pontosPos", metric: "pos", label: "Pós-Pago (Geral)", default: 5, cor: "text-blue-500" },
      { key: "pontosControle", metric: "controle", label: "Controle", default: 4, cor: "text-purple-500" },
      { key: "pontosGross", metric: "gross", label: "Portabilidade / Migração", default: 2, cor: "text-rose-500" },
    ],
  },
  {
    id: "ACE",
    label: "Melhor Venda Acessórios",
    icon: Sparkles,
    cor: "from-[#E3000F] to-red-800",
    textCor: "text-[#E3000F]",
    borderCor: "border-red-500/30",
    bgBadge: "bg-red-500/10 text-red-500 border-red-500/30",
    desc: "Acessórios, Áudio, Cabos e Películas",
    indicadores: [
      { key: "pontosAcessorio", metric: "acessorio", label: "Acessórios em Geral", default: 3, cor: "text-red-500" },
    ],
  },
  {
    id: "BALAO",
    label: "Modo Balão (Estoure e Ganhe)",
    icon: Sparkles,
    cor: "from-[#E3000F] to-rose-600",
    textCor: "text-[#E3000F]",
    borderCor: "border-red-500/40",
    bgBadge: "bg-red-500/15 text-[#E3000F] dark:text-red-400 border-red-500/40 font-black",
    desc: "Estoure e Ganhe com pontuação conjunta obrigatória",
    isBalao: true,
    indicadores: [
      { key: "pontosAparelho", metric: "aparelho", label: "Aparelho", default: 0, cor: "text-purple-500" },
      { key: "pontosSeguro", metric: "seguro", label: "Seguro", default: 0, cor: "text-indigo-400" },
      { key: "pontosAcessorio", metric: "acessorio", label: "Acessórios", default: 0, cor: "text-red-500" },
    ],
  },
  {
    id: "LIVRE",
    label: "Geral / Multi-Indicadores",
    icon: Award,
    cor: "from-neutral-700 to-neutral-900",
    textCor: "text-neutral-400",
    borderCor: "border-neutral-500/30",
    bgBadge: "bg-neutral-500/10 text-neutral-300 border-neutral-500/30",
    desc: "Todos os indicadores liberados para personalização",
    indicadores: [
      { key: "pontosFibra", metric: "fibraPf", label: "Fibra PF", default: 10, cor: "text-cyan-500" },
      { key: "pontosFibraPme", metric: "fibraPme", label: "Fibra PME", default: 15, cor: "text-blue-500" },
      { key: "pontosTvBox", metric: "tvBox", label: "TV Box", default: 8, cor: "text-amber-500" },
      { key: "pontosPosTitular", metric: "posTitular", label: "Pós-Pago Titular", default: 8, cor: "text-emerald-400" },
      { key: "pontosPos", metric: "pos", label: "Pós-Pago (Geral)", default: 5, cor: "text-blue-400" },
      { key: "pontosControle", metric: "controle", label: "Controle", default: 4, cor: "text-purple-500" },
      { key: "pontosAparelho", metric: "aparelho", label: "Aparelho", default: 8, cor: "text-purple-400" },
      { key: "pontosSeguro", metric: "seguro", label: "Seguro", default: 5, cor: "text-indigo-400" },
      { key: "pontosAcessorio", metric: "acessorio", label: "Acessórios", default: 3, cor: "text-red-500" },
      { key: "pontosTrocafy", metric: "trocafy", label: "Trocafy", default: 4, cor: "text-amber-500" },
      { key: "pontosClaroUp", metric: "claroUp", label: "Claro Up", default: 6, cor: "text-rose-500" },
      { key: "pontosGross", metric: "gross", label: "Gross / Portab.", default: 2, cor: "text-rose-400" },
    ],
  },
];

const INDICADORES_CONJUNTO_OPCOES = [
  { metric: "aparelho", key: "pontosAparelho", label: "Aparelho" },
  { metric: "seguro", key: "pontosSeguro", label: "Seguro" },
  { metric: "acessorio", key: "pontosAcessorio", label: "Acessório" },
  { metric: "posTitular", key: "pontosPosTitular", label: "Pós Titular" },
  { metric: "pos", key: "pontosPos", label: "Pós-Pago" },
  { metric: "controle", key: "pontosControle", label: "Controle" },
  { metric: "fibraPf", key: "pontosFibra", label: "Fibra PF" },
  { metric: "fibraPme", key: "pontosFibraPme", label: "Fibra PME" },
  { metric: "tvBox", key: "pontosTvBox", label: "TV Box" },
  { metric: "trocafy", key: "pontosTrocafy", label: "Trocafy" },
  { metric: "claroUp", key: "pontosClaroUp", label: "Claro Up" },
  { metric: "gross", key: "pontosGross", label: "Portab./Migra" },
];

const getBalaoExtrasAtivos = (camp) => {
  const reqs = new Set(getComboRequisitos(camp));
  return INDICADORES_CONJUNTO_OPCOES.filter(
    (opt) => !(opt.metric === "aparelho" && reqs.has("aparelho")) && Number(camp?.[opt.key] || 0) > 0
  );
};

const PRESETS_COMBO_BALAO = [
  { label: "Aparelho + Seguro + Acessório", requisitos: ["aparelho", "seguro", "acessorio"] },
  { label: "Aparelho + Seguro", requisitos: ["aparelho", "seguro"] },
  { label: "Pós-Pago + Aparelho + Acessório", requisitos: ["pos", "aparelho", "acessorio"] },
  { label: "Fibra PF + Pós-Pago", requisitos: ["fibraPf", "pos"] },
];

const getComboRequisitos = (camp) =>
  Array.isArray(camp?.comboRequisitos) && camp.comboRequisitos.length >= 2
    ? camp.comboRequisitos
    : ["aparelho", "seguro", "acessorio"];

const getMetricLabel = (metric) =>
  INDICADORES_CONJUNTO_OPCOES.find((o) => o.metric === metric)?.label || metric;

export const checkHasNewCampanha = (campanhas, globalUser) => {
  try {
    const viewed = globalUser?.viewedCampanhas || {};
    return (campanhas || []).some((camp) => {
      const lastUpdated = camp.updatedAt || camp.id;
      const isRecent = Date.now() - lastUpdated < 15 * 24 * 60 * 60 * 1000;
      if (!isRecent) return false;
      return viewed[camp.id] !== lastUpdated;
    });
  } catch {
    return false;
  }
};

export function Campanha({
  globalUser,
  campanhasData = [],
  setCampanhasData,
  updateUserProfile,
  salesData = [],
  usersDB = {},
}) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selectedCampIdForStatus, setSelectedCampIdForStatus] = useState(null);
  const [aceiteModal, setAceiteModal] = useState({ isOpen: false, campanha: null });

  const [formData, setFormData] = useState({
    titulo: "",
    tipoCampanha: "FIBRA",
    pontosFibra: "10",
    pontosFibraPme: "15",
    pontosTvBox: "8",
    pontosAparelho: "8",
    pontosSeguro: "5",
    pontosAcessorio: "3",
    pontosTrocafy: "4",
    pontosClaroUp: "6",
    pontosPosTitular: "8",
    pontosPos: "5",
    pontosControle: "4",
    pontosGross: "2",
    metaPontos: "100",
    comboRequisitos: ["aparelho", "seguro", "acessorio"],
    pontosComboBalao: "3",
    regraPontos: "",
    descricao: "",
    premio: "",
    ganhadores: "",
    dataInicio: "",
    dataFim: "",
    status: "ATIVA",
  });

  const viewedCampanhas = globalUser?.viewedCampanhas || {};

  const canEdit = ["DESENVOLVEDOR", "GERENTE", "COORDENADOR", "ESPECIALISTA", "SENIOR", "SÊNIOR", "ADMINISTRAÇÃO", "ADM", "GEEK"].includes(
    String(globalUser?.role || "").toUpperCase(),
  );

  const isVendedor = !globalUser?.role || globalUser?.role === "VENDEDOR";

  const safeVendedores = useMemo(() => {
    return Object.values(usersDB || {})
      .filter((u) => !u?.role || u?.role === "VENDEDOR")
      .map((u) => String(u?.name || ""))
      .filter(Boolean);
  }, [usersDB]);

  // Campanha selecionada para exibição no Painel de Status
  const activeCampanhaForStatus = useMemo(() => {
    if (!campanhasData.length) return null;
    if (selectedCampIdForStatus) {
      const found = campanhasData.find((c) => c.id === selectedCampIdForStatus);
      if (found) return found;
    }
    const ativa = campanhasData.find((c) => c.status === "ATIVA");
    return ativa || campanhasData[0] || null;
  }, [campanhasData, selectedCampIdForStatus]);

  const handleOpenModal = () => {
    setEditingId(null);
    setFormData({
      titulo: "",
      tipoCampanha: "FIBRA",
      pontosFibra: "10",
      pontosFibraPme: "15",
      pontosTvBox: "8",
      pontosAparelho: "8",
      pontosSeguro: "5",
      pontosAcessorio: "3",
      pontosTrocafy: "4",
      pontosClaroUp: "6",
      pontosPosTitular: "8",
      pontosPos: "5",
      pontosControle: "4",
      pontosGross: "2",
      metaPontos: "100",
      comboRequisitos: ["aparelho", "seguro", "acessorio"],
      pontosComboBalao: "3",
      regraPontos: "",
      descricao: "",
      premio: "",
      ganhadores: "",
      dataInicio: getTodaySP(),
      dataFim: "",
      status: "ATIVA",
    });
    setIsModalOpen(true);
  };

  const handleSelectEstilo = (estiloId) => {
    setFormData((prev) => {
      const next = { ...prev, tipoCampanha: estiloId };
      if (!prev.titulo) {
        if (estiloId === "FIBRA") next.titulo = "CAMPANHA DE FIBRA • ULTRA VELOCIDADE";
        else if (estiloId === "APARELHO") next.titulo = "FESTIVAL DE SMARTPHONES & ACESSÓRIOS";
        else if (estiloId === "MOVEL") next.titulo = "DESAFIO CONTROLE & PÓS-PAGO";
        else if (estiloId === "ACE") next.titulo = "MARATONA DE ACESSÓRIOS";
        else if (estiloId === "BALAO") next.titulo = "ESTOURE E GANHE • CAMPANHA DO BALÃO";
      }
      if (estiloId === "BALAO") {
        next.metaPontos = "";
        if (!editingId) {
          INDICADORES_CONJUNTO_OPCOES.forEach((opt) => {
            next[opt.key] = "0";
          });
        }
      }
      return next;
    });
  };

  const markAsViewed = (camp) => {
    const lastUpdated = camp.updatedAt || camp.id;
    if (viewedCampanhas[camp.id] !== lastUpdated) {
      const newViewed = { ...viewedCampanhas, [camp.id]: lastUpdated };
      updateUserProfile({ viewedCampanhas: newViewed });
    }
  };

  const isCampNew = (camp) => {
    const lastUpdated = camp.updatedAt || camp.id;
    const isRecent = Date.now() - lastUpdated < 15 * 24 * 60 * 60 * 1000;
    if (!isRecent) return false;
    return viewedCampanhas[camp.id] !== lastUpdated;
  };

  const hasNews = (campanhasData || []).some(isCampNew);

  const handleEdit = (campanha) => {
    setEditingId(campanha.id);
    setFormData({
      titulo: campanha.titulo || "",
      tipoCampanha: campanha.tipoCampanha || "FIBRA",
      pontosFibra: campanha.pontosFibra ?? "10",
      pontosFibraPme: campanha.pontosFibraPme ?? "15",
      pontosTvBox: campanha.pontosTvBox ?? "8",
      pontosAparelho: campanha.pontosAparelho ?? "8",
      pontosSeguro: campanha.pontosSeguro ?? "5",
      pontosAcessorio: campanha.pontosAcessorio ?? "3",
      pontosTrocafy: campanha.pontosTrocafy ?? "4",
      pontosClaroUp: campanha.pontosClaroUp ?? "6",
      pontosPosTitular: campanha.pontosPosTitular ?? "8",
      pontosPos: campanha.pontosPos ?? "5",
      pontosControle: campanha.pontosControle ?? "4",
      pontosGross: campanha.pontosGross ?? "2",
      metaPontos: campanha.metaPontos ?? "100",
      comboRequisitos: getComboRequisitos(campanha),
      pontosComboBalao: campanha.pontosComboBalao ?? "3",
      regraPontos: campanha.regraPontos || "",
      descricao: campanha.descricao || "",
      premio: campanha.premio || "",
      ganhadores: campanha.ganhadores || "",
      dataInicio: campanha.dataInicio || "",
      dataFim: campanha.dataFim || "",
      status: campanha.status || "ATIVA",
      ...campanha,
    });
    setIsModalOpen(true);
  };

  const handleDelete = (id) => {
    if (window.confirm("Tem certeza que deseja excluir esta campanha?")) {
      setCampanhasData((prev) => prev.filter((c) => c.id !== id));
      toast.success("Campanha excluída com sucesso!");
    }
  };

  const handlePopBalloon = (camp, sellerNome, delta = 1) => {
    if (!canEdit || !camp) return;
    setCampanhasData((prev) =>
      prev.map((c) => {
        if (c.id !== camp.id) return c;
        const currentMap = { ...(c.baloesEstourados || {}) };
        const nextVal = Math.max(0, Number(currentMap[sellerNome] || 0) + delta);
        currentMap[sellerNome] = nextVal;
        return { ...c, baloesEstourados: currentMap, updatedAt: Date.now() };
      })
    );
    if (delta > 0) {
      toast.success(`🎈 Balão estourado para ${getFirstName(sellerNome)}!`, { duration: 3500 });
    } else {
      toast(`Estouro desfeito para ${getFirstName(sellerNome)}.`, { icon: "↩️" });
    }
  };

  const handleToggleComboReq = (metric) => {
    setFormData((prev) => {
      const current = Array.isArray(prev.comboRequisitos) ? prev.comboRequisitos : [];
      const exists = current.includes(metric);
      const next = exists ? current.filter((m) => m !== metric) : [...current, metric];
      return { ...prev, comboRequisitos: next };
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.titulo || !formData.dataInicio || !formData.dataFim) {
      toast.error("Preencha os campos obrigatórios (Título e Datas).");
      return;
    }
    if (formData.tipoCampanha === "BALAO" && (!Array.isArray(formData.comboRequisitos) || formData.comboRequisitos.length < 2)) {
      toast.error("No Modo Balão, selecione pelo menos 2 produtos obrigatórios para a pontuação conjunta.");
      return;
    }

    const payload = formData.tipoCampanha === "BALAO" ? { ...formData, metaPontos: "" } : { ...formData };

    if (editingId) {
      setCampanhasData((prev) =>
        prev.map((c) =>
          c.id === editingId ? { ...c, ...payload, updatedAt: Date.now() } : c,
        ),
      );
      toast.success("Campanha atualizada com sucesso!");
    } else {
      const newCamp = { ...payload, id: Date.now(), updatedAt: Date.now(), aceites: {}, baloesEstourados: {} };
      setCampanhasData((prev) => [
        newCamp,
        ...prev,
      ]);
      // Limpa cache para forçar a notificação global e bolha de novidade na lateral
      try {
        localStorage.removeItem("last_seen_campanhas");
      } catch {}
      toast.success("Nova campanha lançada com sucesso! Alerta e bolha de novidade ativados na lateral.", { duration: 5000, icon: "📣" });
    }
    setIsModalOpen(false);
  };

  // ACEITE DIGITAL
  const handleDarAceiteDigital = (campanha) => {
    setAceiteModal({ isOpen: true, campanha });
  };

  const handleConfirmarAceite = () => {
    if (!aceiteModal.campanha || !globalUser) return;
    const campId = aceiteModal.campanha.id;
    const userKey = globalUser.username || globalUser.name || "COLABORADOR";
    const userName = globalUser.name || userKey;

    setCampanhasData((prev) =>
      prev.map((c) => {
        if (c.id === campId) {
          const currentAceites = c.aceites || {};
          return {
            ...c,
            aceites: {
              ...currentAceites,
              [userKey]: {
                nome: userName,
                dataAceite: Date.now(),
              },
            },
            updatedAt: Date.now(),
          };
        }
        return c;
      })
    );

    toast.success("Aceite digital registrado com sucesso! Você agora é elegível na campanha.");
    setAceiteModal({ isOpen: false, campanha: null });
  };

  const checkUserHasAceite = (campanha, user) => {
    if (!campanha || !user) return false;
    const aceites = campanha.aceites || {};
    const keyUser = user.username || "";
    const keyName = user.name || "";
    return !!(aceites[keyUser] || aceites[keyName] || Object.values(aceites).some(a => a?.nome === keyName));
  };

  const formatDateBR = (dateStr) => {
    if (!dateStr) return "-";
    const parts = String(dateStr).split("-");
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dateStr;
  };

  // CÁLCULO DOS INDICADORES E PONTOS EM TEMPO REAL POR VENDEDOR
  const apuracaoCampanha = useMemo(() => {
    if (!activeCampanhaForStatus) return { ranking: [], lider: null, totalVendasCampanha: 0 };

    const camp = activeCampanhaForStatus;
    const activeEstilo = ESTILOS_CAMPANHA.find((e) => e.id === camp.tipoCampanha) || ESTILOS_CAMPANHA[0];

    const dInicio = camp.dataInicio ? new Date(camp.dataInicio + "T00:00:00").getTime() : 0;
    const dFim = camp.dataFim ? new Date(camp.dataFim + "T23:59:59").getTime() : Infinity;

    // Filtra vendas de salesData no período
    const vendasPeriodo = (salesData || []).filter((sale) => {
      if (!sale.data) return false;
      let saleTime = 0;
      if (typeof sale.data === "string") {
        if (sale.data.includes("-")) {
          saleTime = new Date(sale.data + "T12:00:00").getTime();
        } else if (sale.data.includes("/")) {
          const parts = sale.data.split("/");
          if (parts.length === 3) {
            saleTime = new Date(`${parts[2]}-${parts[1]}-${parts[0]}T12:00:00`).getTime();
          }
        }
      }
      return saleTime >= dInicio && saleTime <= dFim;
    });

    const initMetrics = () => ({
      fibraPf: 0,
      fibraPme: 0,
      tvBox: 0,
      aparelho: 0,
      seguro: 0,
      acessorio: 0,
      trocafy: 0,
      claroUp: 0,
      posTitular: 0,
      pos: 0,
      controle: 0,
      gross: 0,
    });

    const sellersMap = {};
    safeVendedores.forEach((v) => {
      sellersMap[v] = {
        nome: v,
        ...initMetrics(),
        totalPontos: 0,
        temAceite: false,
      };
    });

    // Marca aceites
    const aceitesCamp = camp.aceites || {};
    Object.keys(sellersMap).forEach((vNome) => {
      const match = Object.values(aceitesCamp).some(
        (a) => String(a?.nome || "").toUpperCase() === vNome.toUpperCase()
      ) || !!aceitesCamp[vNome];
      sellersMap[vNome].temAceite = match;
    });

    // Mapa de vendas conjuntas por vendedor + data + cliente (para regra de pontuação conjunta do Modo Balão)
    const bundlesBySeller = {};

    // Contabiliza cada venda
    vendasPeriodo.forEach((sale) => {
      const v = sale.vendedor;
      if (!v) return;
      if (!sellersMap[v]) {
        sellersMap[v] = {
          nome: v,
          ...initMetrics(),
          totalPontos: 0,
          temAceite: false,
        };
        const match = Object.values(aceitesCamp).some(
          (a) => String(a?.nome || "").toUpperCase() === v.toUpperCase()
        ) || !!aceitesCamp[v];
        sellersMap[v].temAceite = match;
      }

      const pBase = String(sale.produto || "").toUpperCase();
      const q = sale.qtda === 0 || sale.qtda === "0" ? 0 : Number(sale.qtda) || 1;
      const op = String(sale.operacao || "").toUpperCase();
      const sub = String(sale.subProduto || "").toUpperCase();
      const plan = String(sale.plano || "").toUpperCase();
      const adicStr = Array.isArray(sale.adicionais)
        ? sale.adicionais.join(" ").toUpperCase()
        : String(sale.adicionais || "").toUpperCase();

      // Agrupa por atendimento/cliente (vendedor + data + telefone/contrato) para avaliar combos conjuntos reais
      const dateKey = String(sale.data || "").trim();
      const phoneKey = String(sale.celular || "").replace(/\D/g, "");
      const contractKey = String(sale.contrato || "").replace(/\D/g, "");
      const clientKey = phoneKey || contractKey || "SEM_CLIENTE";
      const bundleKey = `${dateKey}|${clientKey}`;
      if (!bundlesBySeller[v]) bundlesBySeller[v] = {};
      if (!bundlesBySeller[v][bundleKey]) bundlesBySeller[v][bundleKey] = initMetrics();
      const bundle = bundlesBySeller[v][bundleKey];

      const addMetric = (metricKey, amount) => {
        sellersMap[v][metricKey] += amount;
        bundle[metricKey] += amount;
      };

      // Fibra PF vs Fibra PME (exclui Banda Larga Móvel)
      const isBandaLargaFixa =
        (pBase.includes("BANDA LARGA") || pBase === "BL") &&
        (pBase.includes("RESIDENCIAL") || pBase.includes("FIXA"));
      const isBandaLargaMovel =
        (pBase.includes("BANDA LARGA") || pBase === "BL") &&
        !pBase.includes("RESIDENCIAL") &&
        !pBase.includes("FIXA");

      if (pBase.includes("FIBRA") || pBase.includes("VIRTUA") || isBandaLargaFixa) {
        if (pBase.includes("PME") || op.includes("PME") || sub.includes("PME")) {
          addMetric("fibraPme", q);
        } else {
          addMetric("fibraPf", q);
        }
      }

      // TV Box
      const tvMeta = `${pBase} ${sub} ${String(sale.subOption || "").toUpperCase()}`;
      if (tvMeta.includes("TV BOX") || tvMeta.includes("TV-BOX") || tvMeta.includes("TVBOX")) {
        addMetric("tvBox", q);
      }

      // Aparelho / Smartphone
      if (pBase.includes("APARELHO") || pBase.includes("SMARTPHONE") || pBase.includes("CELULAR")) {
        addMetric("aparelho", q);
      }

      // Seguro
      if (pBase.includes("SEGURO") || sale.seguroOption || adicStr.includes("SEGURO")) {
        addMetric("seguro", q);
      }

      // Acessórios
      if (
        pBase.includes("ACESSÓRIO") ||
        pBase.includes("ACESSORIO") ||
        pBase.includes("PELÍCULA") ||
        pBase.includes("PELICULA") ||
        pBase.includes("FONE") ||
        pBase.includes("CABO") ||
        pBase.includes("CARREGADOR") ||
        pBase.includes("CAPA")
      ) {
        addMetric("acessorio", q);
      }

      // Trocafy
      if (adicStr.includes("TROCAFY") || pBase.includes("TROCAFY") || op.includes("TROCAFY")) {
        addMetric("trocafy", q);
      }

      // Claro Up
      if (adicStr.includes("CLARO UP") || pBase.includes("CLARO UP") || plan.includes("CLARO UP")) {
        addMetric("claroUp", q);
      }

      // Pós-Pago (Geral e Titular estrito: exclui Dependente, Linha Adicional e Banda Larga/BL)
      if ((pBase.includes("PÓS") || pBase.includes("POS")) && !pBase.includes("APARELHO")) {
        addMetric("pos", q);
        const fullMeta = `${pBase} ${sub} ${String(sale.subOption || "").toUpperCase()} ${op} ${plan}`;
        const isExcludedPos =
          fullMeta.includes("DEP") ||
          fullMeta.includes("ADICIONAL") ||
          fullMeta.includes("BANDA LARGA") ||
          fullMeta.includes("BANDA-LARGA") ||
          /\bBL\b/.test(fullMeta);
        if (!isExcludedPos) {
          addMetric("posTitular", q);
        }
      }

      // Controle
      if (pBase.includes("CONTROLE") || pBase.includes("FLEX")) {
        addMetric("controle", q);
      }

      // Gross / Portabilidade / Dep / Banda Larga Móvel
      if (pBase.includes("DEP") || pBase.includes("PORTABILIDADE") || pBase.includes("MIGRA") || isBandaLargaMovel) {
        addMetric("gross", q);
      }
    });

    const isBalaoCamp = camp.tipoCampanha === "BALAO";
    const comboReqs = getComboRequisitos(camp);
    const pontosPorCombo = Number(camp.pontosComboBalao ?? 3);

    // Calcula pontos dinâmicos baseados nos indicadores ativos ou na regra conjunta (Modo Balão)
    // No Modo Balão (Estoure e Ganhe): qualquer venda pontuada já conta pontos e libera balões;
    // o combo conjunto (ex: Aparelho + Seguro + Acessório) valida a venda do Aparelho (padrão 3 pts).
    const ranking = Object.values(sellersMap).map((seller) => {
      if (isBalaoCamp) {
        const sellerBundles = Object.values(bundlesBySeller[seller.nome] || {});
        let combosValidos = 0;
        sellerBundles.forEach((b) => {
          const minMatched = Math.min(...comboReqs.map((m) => Number(b[m] || 0)));
          if (minMatched > 0) combosValidos += minMatched;
        });
        const extrasAtivos = getBalaoExtrasAtivos(camp);
        let pontosExtras = 0;
        extrasAtivos.forEach((opt) => {
          pontosExtras += Number(seller[opt.metric] || 0) * Number(camp[opt.key] || 0);
        });
        const totalPontos = combosValidos * pontosPorCombo + pontosExtras;
        const baloesGanhos = Math.max(0, Math.floor(totalPontos));
        const baloesEstourados = Number((camp.baloesEstourados || {})[seller.nome] || 0);
        const baloesDisponiveis = Math.max(0, baloesGanhos - baloesEstourados);
        return {
          ...seller,
          combosValidos,
          pontosExtras,
          baloesGanhos,
          baloesEstourados,
          baloesDisponiveis,
          totalPontos,
        };
      }

      let pontos = 0;
      activeEstilo.indicadores.forEach((ind) => {
        const peso = Number(camp[ind.key] ?? ind.default);
        const qty = seller[ind.metric] || 0;
        pontos += qty * peso;
      });

      return {
        ...seller,
        totalPontos: pontos,
      };
    });

    // Ordenação: elegíveis com aceite e maior pontuação primeiro
    ranking.sort((a, b) => {
      if (a.temAceite && !b.temAceite) return -1;
      if (!a.temAceite && b.temAceite) return 1;
      return b.totalPontos - a.totalPontos;
    });

    const liderElegivel = ranking.find((r) => r.temAceite && r.totalPontos > 0) || ranking[0] || null;

    return {
      ranking,
      lider: liderElegivel,
      totalVendasCampanha: vendasPeriodo.length,
    };
  }, [activeCampanhaForStatus, salesData, safeVendedores]);

  return (
    <div className="campanha-container p-3 sm:p-5 lg:p-6 space-y-6 w-full max-w-7xl mx-auto min-w-0 overflow-x-hidden box-border">
      {/* CABEÇALHO ELEGANTE E TECNOLÓGICO */}
      <div className="w-full max-w-full min-w-0 bg-gradient-to-r from-neutral-900 via-neutral-900 to-black rounded-2xl sm:rounded-3xl p-4 sm:p-6 lg:p-7 border border-neutral-800 shadow-xl relative overflow-hidden flex flex-col md:flex-row gap-4 sm:gap-6 justify-between items-start md:items-center box-border">
        <div className="absolute -right-16 -top-16 w-64 h-64 bg-red-600/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute -left-16 -bottom-16 w-64 h-64 bg-orange-600/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="relative z-10 flex items-center gap-3.5 sm:gap-4 min-w-0 max-w-full">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-tr from-[#E3000F] to-orange-500 p-0.5 shadow-lg shadow-red-500/30 shrink-0">
            <div className="w-full h-full bg-black/60 backdrop-blur-md rounded-[14px] flex items-center justify-center text-white">
              <Megaphone size={24} className="animate-pulse" />
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-2xl font-black text-white tracking-wide uppercase break-words">
                Painel de Campanhas & Incentivos
              </h2>
              {hasNews ? (
                <span className="px-2.5 py-0.5 rounded-full bg-red-500/20 border border-red-500/40 text-[#E3000F] text-[10px] font-black uppercase tracking-wider animate-pulse flex items-center gap-1.5 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E3000F]"></span>
                  Novidades
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full bg-neutral-800 text-neutral-400 text-[10px] font-bold uppercase tracking-wider shrink-0">
                  Atualizado
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-neutral-400 font-medium mt-1 break-words">
              Competições oficiais, regras de pontuação por indicador com apuração automática em tempo real.
            </p>
          </div>
        </div>

        {canEdit && (
          <button
            onClick={handleOpenModal}
            className="relative z-10 w-full md:w-auto justify-center px-5 py-3 bg-gradient-to-r from-[#E3000F] to-red-700 hover:from-red-600 hover:to-red-800 text-white font-black text-xs sm:text-sm uppercase tracking-wider rounded-2xl shadow-xl shadow-red-600/30 flex items-center gap-2.5 transition-all duration-300 active:scale-95 cursor-pointer shrink-0"
          >
            <Plus size={18} className="shrink-0" />
            <span>Lançar Nova Campanha</span>
          </button>
        )}
      </div>

      {/* CORPO / GRID DE CARDS DAS CAMPANHAS */}
      <div className="w-full max-w-full min-w-0">
        {(campanhasData || []).length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 bg-white dark:bg-neutral-900 border border-dashed border-neutral-300 dark:border-neutral-800 rounded-2xl sm:rounded-3xl p-6 text-center shadow-sm w-full max-w-full box-border">
            <div className="w-14 h-14 rounded-2xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-400 mb-4">
              <Trophy size={28} />
            </div>
            <h3 className="text-base font-extrabold text-neutral-800 dark:text-neutral-100 uppercase tracking-wide">
              Nenhuma campanha ativa no momento
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-md mt-1">
              Quando a gerência ou liderança lançar novos incentivos e metas por pontuação, eles serão exibidos aqui em tempo real.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5 w-full max-w-full min-w-0">
            {(campanhasData || []).map((camp) => {
              const estilo = ESTILOS_CAMPANHA.find(e => e.id === camp.tipoCampanha) || ESTILOS_CAMPANHA[0];
              const IconeEstilo = estilo.icon;
              const isAtiva = camp.status === "ATIVA";
              const userHasAceite = checkUserHasAceite(camp, globalUser);

              return (
                <div
                  key={camp.id}
                  onMouseEnter={() => markAsViewed(camp)}
                  onClick={() => setSelectedCampIdForStatus(camp.id)}
                  className={`relative rounded-2xl sm:rounded-3xl p-4 sm:p-5 transition-all duration-300 border flex flex-col justify-between group shadow-md cursor-pointer w-full max-w-full min-w-0 overflow-hidden break-words box-border ${
                    activeCampanhaForStatus?.id === camp.id
                      ? "ring-2 ring-[#E3000F] shadow-red-500/10"
                      : ""
                  } ${
                    isAtiva
                      ? "bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 hover:border-[#E3000F]/50 hover:shadow-xl"
                      : "bg-neutral-100/60 dark:bg-neutral-900/40 border-neutral-200 dark:border-neutral-800 opacity-75"
                  }`}
                >
                  {isCampNew(camp) && (
                    <span className="absolute top-2 right-2 px-2.5 py-0.5 rounded-full bg-[#E3000F] text-white text-[9px] font-black uppercase tracking-widest shadow-md animate-bounce z-10">
                      Nova!
                    </span>
                  )}

                  <div className="min-w-0 max-w-full">
                    {/* TOPO DO CARD: BADGE DO ESTILO + STATUS */}
                    <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border max-w-full min-w-0 ${estilo.bgBadge}`}>
                        <IconeEstilo size={13} className="shrink-0" />
                        <span className="truncate">{estilo.label}</span>
                      </span>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-lg border ${
                          isAtiva
                            ? "bg-red-500/10 text-[#E3000F] dark:text-red-400 border-red-500/30"
                            : "bg-neutral-500/10 text-neutral-400 border-neutral-500/20"
                        }`}>
                          {camp.status}
                        </span>

                        {canEdit && (
                          <div className="flex items-center gap-1 ml-0.5" onClick={e => e.stopPropagation()}>
                            <button
                              onClick={() => handleEdit(camp)}
                              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-800 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                              title="Editar"
                            >
                              <Edit3 size={14} />
                            </button>
                            <button
                              onClick={() => handleDelete(camp.id)}
                              className="p-1.5 rounded-lg text-neutral-400 hover:text-[#E3000F] hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                              title="Excluir"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* TÍTULO E DESCRIÇÃO */}
                    <h3 className="font-black text-base sm:text-lg text-neutral-900 dark:text-white tracking-wide uppercase mb-1.5 break-words leading-snug">
                      {camp.titulo}
                    </h3>
                    <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed mb-3.5 line-clamp-3 break-words">
                      {camp.descricao || "Participe da campanha atingindo as metas e acumulando pontos!"}
                    </p>

                    {/* CAIXINHA DINÂMICA DE PESOS POR INDICADOR */}
                    <div className="mb-3.5 p-3 bg-neutral-50 dark:bg-neutral-800/60 rounded-xl border border-neutral-200/80 dark:border-neutral-700/80 space-y-2 w-full max-w-full min-w-0 overflow-hidden box-border">
                      <div className="text-[10px] font-black uppercase tracking-wider text-neutral-400 dark:text-neutral-500 flex items-center justify-between gap-2 flex-wrap">
                        <span className="flex items-center gap-1"><Target size={12} className="text-[#E3000F] shrink-0" /> Tabela de Pontos:</span>
                        {camp.tipoCampanha === "BALAO" ? (<span className="text-emerald-600 dark:text-emerald-400 font-black">🎈 Sem Meta • Fez, Ganhou!</span>) : (camp.metaPontos && <span className="text-amber-500 font-bold">Meta: {camp.metaPontos} pts</span>)}
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-0.5 max-w-full">
                        {camp.tipoCampanha === "BALAO" ? (
                          <div className="w-full bg-red-50/80 dark:bg-[#E3000F]/10 border border-red-200 dark:border-[#E3000F]/30 rounded-xl p-2.5 space-y-1">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-[10px] font-black uppercase tracking-wider text-[#E3000F]">
                                🎈 Validação de Aparelho (Combo)
                              </span>
                              <span className="text-[11px] font-black text-[#E3000F]">
                                +{camp.pontosComboBalao ?? 3} pts por Aparelho Validado
                              </span>
                            </div>
                            <div className="text-[11px] font-bold text-neutral-700 dark:text-neutral-200">
                              Valida com: {getComboRequisitos(camp).map(getMetricLabel).join(" + ")} • Cada ponto = 1 🎈 Balão
                            </div>
                            {getBalaoExtrasAtivos(camp).length > 0 && (
                              <div className="flex flex-wrap gap-1 pt-1 border-t border-red-200/60 dark:border-[#E3000F]/20">
                                {getBalaoExtrasAtivos(camp).map((opt) => (
                                  <span
                                    key={opt.key}
                                    className="px-2 py-0.5 rounded-md bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-[10px] font-bold text-neutral-700 dark:text-neutral-200"
                                  >
                                    {opt.label}: <strong className="text-[#E3000F]">+{camp[opt.key]} pts</strong>
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        ) : (
                          estilo.indicadores.map((ind) => (
                            <div
                              key={ind.key}
                              className="bg-white dark:bg-neutral-900 px-2 py-1 rounded-lg border border-neutral-200/60 dark:border-neutral-700/60 flex items-center gap-1.5 text-[10px] max-w-full min-w-0"
                            >
                              <span className="text-neutral-500 dark:text-neutral-400 font-bold uppercase truncate">{ind.label}:</span>
                              <span className={`font-black shrink-0 ${ind.cor}`}>+{camp[ind.key] ?? ind.default}</span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {camp.regraPontos && String(camp.regraPontos).trim() !== "" && (
                      <div className="mb-3.5 p-3 bg-amber-50/60 dark:bg-amber-950/20 rounded-xl border border-amber-200/80 dark:border-amber-800/40 space-y-1.5 w-full max-w-full min-w-0 overflow-hidden box-border">
                        <div className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400 flex items-center gap-1">
                          <FileCheck2 size={12} className="shrink-0" /> Regras da Campanha:
                        </div>
                        <ul className="space-y-1 text-[11px] text-neutral-700 dark:text-neutral-300 leading-snug">
                          {String(camp.regraPontos)
                            .split(/\r?\n/)
                            .map((l) => l.replace(/^[-•*]\s*/, "").trim())
                            .filter(Boolean)
                            .map((regra, rIdx) => (
                              <li key={rIdx} className="flex items-start gap-1.5 break-words">
                                <span className="text-[#E3000F] font-black shrink-0">•</span>
                                <span>{regra}</span>
                              </li>
                            ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {/* RODAPÉ DO CARD: PRAZO, PRÊMIO E ACEITE DIGITAL */}
                  <div className="space-y-2.5 pt-3 border-t border-neutral-100 dark:border-neutral-800 min-w-0 max-w-full">
                    <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] sm:text-xs font-bold text-neutral-500 dark:text-neutral-400">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Clock size={13} className="text-[#E3000F] shrink-0" />
                        <span className="truncate">{formatDateBR(camp.dataInicio)} até {formatDateBR(camp.dataFim)}</span>
                      </div>
                      <span className="text-[10px] uppercase font-black text-neutral-400 shrink-0">
                        {Object.keys(camp.aceites || {}).length} Aceite(s)
                      </span>
                    </div>

                    {camp.premio && (
                      <div className="p-2.5 rounded-xl bg-gradient-to-r from-amber-500/10 to-orange-500/10 border border-amber-500/20 flex items-center gap-2 min-w-0 max-w-full overflow-hidden">
                        <Award size={16} className="text-amber-500 shrink-0" />
                        <span className="text-xs font-black text-neutral-900 dark:text-white truncate block min-w-0 flex-1">
                          {camp.premio}
                        </span>
                      </div>
                    )}

                    {/* BOTÃO DE ACEITE DIGITAL OU STATUS CONFIRMADO (SOMENTE PARA USUÁRIO VENDEDOR) */}
                    <div onClick={e => e.stopPropagation()} className="min-w-0 max-w-full">
                      {isVendedor ? (
                        userHasAceite ? (
                          <div className="w-full py-2 px-3 rounded-xl bg-red-500/10 border border-red-500/30 text-[#E3000F] dark:text-red-400 flex items-center justify-center gap-2 text-xs font-black uppercase tracking-wider">
                            <FileCheck2 size={15} className="shrink-0" />
                            <span className="truncate">1 VENDEDOR ELEGIVEL</span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleDarAceiteDigital(camp)}
                            className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#E3000F] to-red-700 hover:from-red-600 hover:to-red-800 text-white flex items-center justify-center gap-2 text-xs font-black uppercase tracking-wider shadow-md shadow-red-500/20 transition-all active:scale-98 cursor-pointer"
                          >
                            <CheckCircle2 size={15} className="shrink-0" />
                            <span>CIENTE</span>
                          </button>
                        )
                      ) : (
                        <div className="w-full py-2 px-3 rounded-xl bg-neutral-100 dark:bg-neutral-800/80 border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 flex items-center justify-between gap-2 text-xs font-bold flex-wrap">
                          <span className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-neutral-500">
                            <UserCheck size={14} className="text-[#E3000F] shrink-0" />
                            Aceites Registrados:
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#E3000F]/10 text-[#E3000F] font-black text-xs shrink-0">
                            {Object.keys(camp.aceites || {}).length} Vendedor(es)
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* PAINEL "STATUS DA CAMPANHA": APURAÇÃO EM TEMPO REAL POR INDICADOR */}
      {activeCampanhaForStatus && (
        <div className="w-full max-w-full min-w-0 overflow-hidden box-border bg-white dark:bg-neutral-900 rounded-2xl sm:rounded-3xl border border-neutral-200 dark:border-neutral-800 p-4 sm:p-6 shadow-xl space-y-5">
          {/* HEADER DO PAINEL DE STATUS */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 sm:pb-5 border-b border-neutral-100 dark:border-neutral-800 min-w-0 max-w-full">
            <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-400 text-black flex items-center justify-center shadow-lg shadow-yellow-500/20 font-black shrink-0">
                <Trophy size={22} className="shrink-0" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap min-w-0">
                  <h3 className="text-sm sm:text-lg font-black text-neutral-900 dark:text-white uppercase tracking-wide break-words min-w-0">
                    Status da Campanha: {activeCampanhaForStatus.titulo}
                  </h3>
                  <span className="px-2 py-0.5 rounded-md bg-red-500/15 border border-red-500/40 text-[#E3000F] dark:text-red-400 text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#E3000F] animate-pulse"></span>
                    Tempo Real
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 break-words">
                  Pontuação gerada automaticamente a cada item vendido no período ({formatDateBR(activeCampanhaForStatus.dataInicio)} a {formatDateBR(activeCampanhaForStatus.dataFim)}).
                </p>
              </div>
            </div>

            {/* SELETOR SE HOUVER MAIS DE UMA CAMPANHA */}
            {campanhasData.length > 1 && (
              <div className="flex items-center gap-2 w-full lg:w-auto min-w-0 shrink-0">
                <span className="text-xs font-bold text-neutral-400 uppercase shrink-0">Campanha:</span>
                <select
                  value={activeCampanhaForStatus.id}
                  onChange={(e) => setSelectedCampIdForStatus(Number(e.target.value))}
                  className="w-full lg:max-w-xs px-3 py-2 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 rounded-xl text-xs font-bold uppercase outline-none focus:border-[#E3000F] truncate"
                >
                  {campanhasData.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.titulo} ({c.status})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* CARD DE DESTAQUE: LÍDER ATUAL / GANHADOR PROVISÓRIO */}
          {apuracaoCampanha.lider && (
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-transparent border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0 max-w-full overflow-hidden">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-amber-500 text-neutral-950 flex items-center justify-center font-black text-xl shadow-md shrink-0">
                  🥇
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 block truncate">
                    Líder da Campanha (Ganhador Provisório)
                  </span>
                  <h4 className="text-sm sm:text-lg font-black text-neutral-900 dark:text-white uppercase truncate">
                    {apuracaoCampanha.lider.nome}
                  </h4>
                  <span className="text-[11px] sm:text-xs text-neutral-500 dark:text-neutral-400 block truncate">
                    {apuracaoCampanha.lider.temAceite ? "✅ Aceite Digital Confirmado (Elegível)" : "⚠️ Pendente de Aceite Digital"}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-4 bg-white/70 dark:bg-neutral-900/70 border border-amber-500/30 px-4 py-2.5 sm:px-5 sm:py-3 rounded-2xl self-start sm:self-center shrink-0">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-neutral-400 block text-left sm:text-right">
                    Pontuação Total
                  </span>
                  <span className="text-xl sm:text-2xl font-black text-[#E3000F] block text-left sm:text-right">
                    {apuracaoCampanha.lider.totalPontos} <span className="text-xs font-bold text-neutral-400">pts</span>
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* TABELA DE APURAÇÃO POR INDICADOR ESTILO GESTÃO */}
          <div className="space-y-1.5 w-full max-w-full min-w-0">
            <div className="sm:hidden text-[10.5px] font-bold text-neutral-400 dark:text-neutral-500 flex items-center gap-1.5 px-1">
              <span>👉 Deslize horizontalmente para ver todos os indicadores e pontos</span>
            </div>
            <div className="overflow-x-auto rounded-2xl border border-neutral-200 dark:border-neutral-800 custom-scrollbar touch-auto w-full max-w-full min-w-0">
              <table className="w-full text-left border-collapse text-xs whitespace-nowrap min-w-[600px]">
              <thead className="bg-neutral-900 text-white dark:bg-black">
                <tr>
                  <th className="sticky left-0 z-20 bg-neutral-900 dark:bg-black px-2 py-3 font-bold uppercase tracking-wider border-r border-neutral-800 text-center w-14 min-w-[56px] max-w-[56px]">#</th>
                  <th className="sticky left-14 z-20 bg-neutral-900 dark:bg-black px-3.5 py-3 font-bold uppercase tracking-wider border-r border-neutral-800 shadow-[2px_0_6px_rgba(0,0,0,0.25)]">Colaborador / Vendedor</th>
                  {(() => {
                    if (activeCampanhaForStatus.tipoCampanha === "BALAO") {
                      const reqs = getComboRequisitos(activeCampanhaForStatus);
                      const extras = getBalaoExtrasAtivos(activeCampanhaForStatus);
                      const extraMetrics = new Set(extras.map((e) => e.metric));
                      const reqsOnly = reqs.filter((m) => !extraMetrics.has(m));
                      return (
                        <>
                          {reqsOnly.map((m) => (
                            <th key={m} className="px-3.5 py-3 font-bold uppercase tracking-wider border-r border-neutral-800 text-center">
                              {getMetricLabel(m)}
                            </th>
                          ))}
                          <th className="px-3.5 py-3 font-bold uppercase tracking-wider border-r border-neutral-800 text-center bg-rose-950/60 text-rose-200">
                            Aparelho Validado (+{activeCampanhaForStatus.pontosComboBalao ?? 3}pts)
                          </th>
                          {extras.map((opt) => (
                            <th key={opt.key} className="px-3.5 py-3 font-bold uppercase tracking-wider border-r border-neutral-800 text-center">
                              {opt.label} (+{activeCampanhaForStatus[opt.key]}pts)
                            </th>
                          ))}
                          <th className="px-3.5 py-3 font-bold uppercase tracking-wider border-r border-neutral-800 text-center bg-amber-950/50 text-amber-200">
                            🎈 Balões (Estoure e Ganhe)
                          </th>
                        </>
                      );
                    }
                    const activeEstilo = ESTILOS_CAMPANHA.find((e) => e.id === activeCampanhaForStatus.tipoCampanha) || ESTILOS_CAMPANHA[0];
                    return activeEstilo.indicadores.map((ind) => (
                      <th key={ind.key} className="px-3.5 py-3 font-bold uppercase tracking-wider border-r border-neutral-800 text-center">
                        {ind.label} (+{activeCampanhaForStatus[ind.key] ?? ind.default}pts)
                      </th>
                    ));
                  })()}
                  <th className="px-3.5 py-3 font-bold uppercase tracking-wider border-r border-neutral-800 text-center bg-red-600/30 text-red-200">
                    Total de Pontos
                  </th>
                  <th className="px-3.5 py-3 font-bold uppercase tracking-wider text-center">
                    Aceite Digital
                  </th>
                </tr>
              </thead>
              <tbody>
                {apuracaoCampanha.ranking.map((seller, idx) => {
                  const isTop1 = idx === 0 && seller.temAceite;
                  const isTop2 = idx === 1 && seller.temAceite;
                  const isTop3 = idx === 2 && seller.temAceite;
                  const activeEstilo = ESTILOS_CAMPANHA.find((e) => e.id === activeCampanhaForStatus.tipoCampanha) || ESTILOS_CAMPANHA[0];

                  return (
                    <tr
                      key={seller.nome}
                      className={`group hover:bg-neutral-50 dark:hover:bg-neutral-800/60 transition-colors border-b border-neutral-100 dark:border-neutral-800/80 ${
                        isTop1 ? "bg-amber-500/5 font-bold" : ""
                      }`}
                    >
                      <td className={`sticky left-0 z-10 px-2 py-3 text-center font-black w-14 min-w-[56px] max-w-[56px] border-r border-neutral-100 dark:border-neutral-800/80 transition-colors ${
                        isTop1 ? "bg-amber-50 dark:bg-neutral-900" : "bg-white dark:bg-neutral-900"
                      } group-hover:bg-neutral-50 dark:group-hover:bg-neutral-800`}>
                        {isTop1 ? "🥇 1º" : isTop2 ? "🥈 2º" : isTop3 ? "🥉 3º" : `${idx + 1}º`}
                      </td>
                      <td className={`sticky left-14 z-10 px-3.5 py-3 font-extrabold text-neutral-800 dark:text-neutral-100 border-r border-neutral-100 dark:border-neutral-800/80 shadow-[2px_0_6px_rgba(0,0,0,0.06)] dark:shadow-[2px_0_6px_rgba(0,0,0,0.35)] transition-colors ${
                        isTop1 ? "bg-amber-50 dark:bg-neutral-900" : "bg-white dark:bg-neutral-900"
                      } group-hover:bg-neutral-50 dark:group-hover:bg-neutral-800`}>
                        <div className="flex items-center gap-2">
                          <span>{getFirstName(seller.nome)}</span>
                          {seller.temAceite ? (
                            <span className="text-[10px] text-[#E3000F] font-bold" title="Aceite Confirmado">
                              <CheckCircle2 size={13} className="inline shrink-0" />
                            </span>
                          ) : (
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-500 border border-amber-500/20 font-bold uppercase">
                              Pendente
                            </span>
                          )}
                        </div>
                      </td>
                      {activeCampanhaForStatus.tipoCampanha === "BALAO" ? (
                        (() => {
                          const reqs = getComboRequisitos(activeCampanhaForStatus);
                          const extras = getBalaoExtrasAtivos(activeCampanhaForStatus);
                          const extraMetrics = new Set(extras.map((e) => e.metric));
                          const reqsOnly = reqs.filter((m) => !extraMetrics.has(m));
                          return (
                        <>
                          {reqsOnly.map((m) => (
                            <td key={m} className="px-3.5 py-3 text-center font-mono">
                              <span className="font-bold text-neutral-700 dark:text-neutral-300">{seller[m] || 0}</span>
                            </td>
                          ))}
                          <td className="px-3.5 py-3 text-center font-mono">
                            <span className={`font-black text-sm ${(seller.combosValidos || 0) > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-neutral-400"}`}>
                              {seller.combosValidos || 0}
                            </span>
                            <span className="text-[10px] text-neutral-400 block font-normal">
                              {(seller.combosValidos || 0) > 0 ? `(${(seller.combosValidos || 0) * Number(activeCampanhaForStatus.pontosComboBalao ?? 3)} pts)` : "Sem combo"}
                            </span>
                          </td>
                          {extras.map((opt) => {
                            const qty = Number(seller[opt.metric] || 0);
                            const pts = qty * Number(activeCampanhaForStatus[opt.key] || 0);
                            return (
                              <td key={opt.key} className="px-3.5 py-3 text-center font-mono">
                                <span className="font-bold text-neutral-800 dark:text-neutral-200">{qty}</span>
                                <span className="text-[10px] text-neutral-400 block font-normal">({pts} pts)</span>
                              </td>
                            );
                          })}
                          <td className="px-3.5 py-3 text-center">
                            <div className="flex flex-col items-center gap-1">
                              <div className="flex items-center gap-1.5 text-[11px] font-black">
                                <span className="text-[#E3000F]">🎈 {seller.baloesDisponiveis || 0} disp.</span>
                                <span className="text-neutral-400">•</span>
                                <span className="text-emerald-600 dark:text-emerald-400">{seller.baloesEstourados || 0} estour.</span>
                              </div>
                              {canEdit && (seller.baloesDisponiveis > 0 || seller.baloesEstourados > 0) && (
                                <div className="flex items-center gap-1">
                                  {seller.baloesDisponiveis > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => handlePopBalloon(activeCampanhaForStatus, seller.nome, 1)}
                                      className="px-2 py-0.5 rounded-lg bg-[#E3000F] hover:bg-red-700 text-white text-[10px] font-black uppercase tracking-wider cursor-pointer transition-colors"
                                    >
                                      🎈 Estourar
                                    </button>
                                  )}
                                  {seller.baloesEstourados > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => handlePopBalloon(activeCampanhaForStatus, seller.nome, -1)}
                                      className="px-1.5 py-0.5 rounded-lg bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 text-[10px] font-bold cursor-pointer hover:bg-neutral-300"
                                      title="Desfazer último estouro"
                                    >
                                      -1
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </td>
                        </>
                          );
                        })()
                      ) : (
                        activeEstilo.indicadores.map((ind) => {
                          const qty = seller[ind.metric] || 0;
                          const peso = Number(activeCampanhaForStatus[ind.key] ?? ind.default);
                          const pts = qty * peso;
                          return (
                            <td key={ind.key} className="px-3.5 py-3 text-center font-mono">
                              <span className="font-bold text-neutral-800 dark:text-neutral-200">{qty}</span>
                              <span className="text-[10px] text-neutral-400 block font-normal">
                                ({pts} pts)
                              </span>
                            </td>
                          );
                        })
                      )}
                      <td className="px-3.5 py-3 text-center font-black text-base text-[#E3000F] font-mono">
                        {seller.totalPontos}
                      </td>
                      <td className="px-3.5 py-3 text-center">
                        {seller.temAceite ? (
                          <span className="px-2.5 py-1 rounded-full bg-red-500/15 border border-red-500/30 text-[#E3000F] dark:text-red-400 text-[10px] font-black uppercase">
                            Elegível
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-400 text-[10px] font-bold uppercase">
                            Sem Aceite
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      )}

      {/* MODAL DE ACEITE DIGITAL */}
      {aceiteModal.isOpen && aceiteModal.campanha && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-4 no-print overflow-y-auto">
          <div className="bg-white dark:bg-neutral-900 w-full max-w-lg rounded-2xl sm:rounded-3xl shadow-2xl border border-neutral-200 dark:border-neutral-800 p-5 sm:p-6 flex flex-col space-y-4 max-h-[82vh] overflow-y-auto min-w-0 box-border">
            <div className="flex items-center gap-3 pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <div className="w-10 h-10 rounded-2xl bg-red-50 dark:bg-red-900/20 text-[#E3000F] flex items-center justify-center shrink-0">
                <FileCheck2 size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-extrabold text-sm sm:text-base text-neutral-900 dark:text-white uppercase break-words">
                  Confirmação de Ciência da Campanha
                </h3>
                <p className="text-xs text-neutral-400">Termos, Métricas e Elegibilidade</p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-700 space-y-2 text-xs min-w-0 max-w-full">
              <div className="flex justify-between gap-2 flex-wrap">
                <span className="font-bold text-neutral-500 uppercase">Campanha:</span>
                <span className="font-black text-neutral-900 dark:text-white uppercase break-words">{aceiteModal.campanha.titulo}</span>
              </div>
              <div className="flex justify-between gap-2 flex-wrap">
                <span className="font-bold text-neutral-500 uppercase">Período:</span>
                <span className="font-bold text-neutral-700 dark:text-neutral-300">
                  {formatDateBR(aceiteModal.campanha.dataInicio)} até {formatDateBR(aceiteModal.campanha.dataFim)}
                </span>
              </div>
              <div className="flex justify-between gap-2 flex-wrap">
                <span className="font-bold text-neutral-500 uppercase">Premiação:</span>
                <span className="font-bold text-[#E3000F] break-words">{aceiteModal.campanha.premio || "Definida pela Gerência"}</span>
              </div>
            </div>

            <div className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed space-y-2">
              <p>
                Ao confirmar como <strong>CIENTE</strong>, você declara estar ciente e de acordo com todas as regras, pesos de indicadores e metas estabelecidas para esta campanha.
              </p>
              <p className="text-[11px] text-neutral-400">
                * Somente vendas devidamente registradas no sistema dentro da vigência serão computadas para pontuação.
              </p>
            </div>

            <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 flex justify-end gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => setAceiteModal({ isOpen: false, campanha: null })}
                className="px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs font-bold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={handleConfirmarAceite}
                className="px-5 py-2 bg-gradient-to-r from-[#E3000F] to-red-700 hover:from-red-600 hover:to-red-800 text-white text-xs font-black uppercase tracking-wider rounded-xl shadow-lg shadow-red-500/30 flex items-center gap-1.5 cursor-pointer active:scale-98"
              >
                <Check size={16} className="shrink-0" />
                <span>CIENTE E PARTICIPAR</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL INTELIGENTE E CENTRALIZADO DE CRIAÇÃO/EDIÇÃO */}
      {isModalOpen && (() => {
        const selectedEstiloObj = ESTILOS_CAMPANHA.find((e) => e.id === formData.tipoCampanha) || ESTILOS_CAMPANHA[0];

        return (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-2.5 sm:p-4 no-print overflow-y-auto">
            <div className="bg-white dark:bg-neutral-900 w-full max-w-xl md:max-w-2xl rounded-2xl sm:rounded-3xl shadow-2xl border border-neutral-200 dark:border-neutral-800 p-4 sm:p-6 flex flex-col max-h-[82vh] min-w-0 overflow-hidden box-border my-auto">
              {/* HEADER DO MODAL (FIXO) */}
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-neutral-100 dark:border-neutral-800 shrink-0 min-w-0">
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-red-50 dark:bg-red-900/20 text-[#E3000F] flex items-center justify-center shrink-0">
                    <Target size={19} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-extrabold text-sm sm:text-base text-neutral-900 dark:text-white uppercase tracking-wide truncate">
                      {editingId ? "Editar Campanha de Vendas" : "Lançar Nova Campanha de Vendas"}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-neutral-400 truncate">Defina o foco comercial, regras de pontos e período</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="p-2 rounded-xl text-neutral-400 hover:text-neutral-800 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors shrink-0"
                >
                  <X size={18} />
                </button>
              </div>

              {/* CORPO DO FORMULÁRIO COM SCROLL INTERNO RESPONSIVO */}
              <form onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden custom-scrollbar pr-1 pt-3.5 space-y-3.5 min-w-0 max-w-full">
                {/* 1. SELETOR DE ESTILO DINÂMICO E COMPACTO */}
                <div className="min-w-0 max-w-full">
                  <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                    <label className="block text-[11px] font-black uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                      1. Estilo / Indicador Foco da Campanha <span className="text-[#E3000F]">*</span>
                    </label>
                    <span className="text-[10px] text-neutral-400 font-bold uppercase">Selecione para liberar os pontos</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 min-w-0 max-w-full">
                    {ESTILOS_CAMPANHA.map((estilo) => {
                      const Icone = estilo.icon;
                      const isSelected = formData.tipoCampanha === estilo.id;
                      return (
                        <button
                          type="button"
                          key={estilo.id}
                          onClick={() => handleSelectEstilo(estilo.id)}
                          className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2 min-w-0 max-w-full overflow-hidden ${
                            isSelected
                              ? "bg-neutral-900 text-white dark:bg-white dark:text-black border-[#E3000F] ring-1 ring-[#E3000F]/40 shadow-sm"
                              : "bg-neutral-50 dark:bg-neutral-800/60 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700 hover:border-neutral-400"
                          }`}
                        >
                          <div className={`p-1.5 rounded-lg shrink-0 ${isSelected ? "bg-[#E3000F]/20 text-[#E3000F]" : "bg-neutral-200/50 dark:bg-neutral-700/50 " + estilo.textCor}`}>
                            <Icone size={15} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="font-black text-xs block truncate leading-tight">{estilo.label}</span>
                            <span className="text-[9px] opacity-60 block truncate leading-tight mt-0.5">{estilo.desc}</span>
                          </div>
                          {isSelected && <CheckCircle2 size={14} className="text-[#E3000F] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. TÍTULO DA CAMPANHA */}
                <div className="min-w-0 max-w-full">
                  <label className="block text-[11px] font-black uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                    2. Título da Campanha <span className="text-[#E3000F]">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.titulo}
                    onChange={(e) => setFormData({ ...formData, titulo: e.target.value.toUpperCase() })}
                    className="w-full max-w-full min-w-0 px-3.5 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-bold text-neutral-900 dark:text-neutral-100 uppercase outline-none focus:border-[#E3000F] box-border"
                    placeholder="EX: CAMPANHA DE HALLOWEEN • ACELERA TELECOM"
                    required
                  />
                </div>

                {/* 3. BLOCO DINÂMICO DE PONTOS LIBERADOS POR ESTILO */}
                <div className="p-3.5 bg-neutral-50 dark:bg-neutral-800/40 rounded-2xl border border-neutral-200 dark:border-neutral-700 space-y-3 min-w-0 max-w-full overflow-hidden box-border">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 text-xs font-black uppercase text-[#E3000F] tracking-wide min-w-0">
                      <Sparkles size={15} className="shrink-0" />
                      <span className="truncate">3. Pontos Focados: {selectedEstiloObj.label}</span>
                    </div>
                    <span className="text-[10px] text-[#E3000F] font-bold uppercase bg-red-500/10 px-2 py-0.5 rounded-md border border-red-500/20 shrink-0">
                      {selectedEstiloObj.indicadores.length} Indicador(es) Ativo(s)
                    </span>
                  </div>

                  {formData.tipoCampanha === "BALAO" ? (
                    <div className="space-y-3">
                      <div className="p-2.5 rounded-xl bg-red-50/80 dark:bg-[#E3000F]/10 border border-red-200 dark:border-[#E3000F]/30 text-[11px] font-bold text-neutral-700 dark:text-neutral-200">
                        🎈 <strong>Estoure e Ganhe:</strong> <strong>qualquer venda pontuada abaixo já conta</strong> e libera balões (1 ponto = 1 🎈). A regra conjunta abaixo serve para <strong>validar a venda de Aparelho</strong> (ex.: Aparelho + Seguro + Acessório = +3 pts; aparelho avulso sem o combo não pontua).
                      </div>

                      <div>
                        <label className="block text-[10px] font-black uppercase text-neutral-500 dark:text-neutral-400 mb-1.5">
                          Combinações para Validar Aparelho (1 clique)
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {PRESETS_COMBO_BALAO.map((preset) => {
                            const active =
                              JSON.stringify([...(formData.comboRequisitos || [])].sort()) ===
                              JSON.stringify([...preset.requisitos].sort());
                            return (
                              <button
                                key={preset.label}
                                type="button"
                                onClick={() => setFormData((prev) => ({ ...prev, comboRequisitos: [...preset.requisitos] }))}
                                className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase transition-colors cursor-pointer border ${
                                  active
                                    ? "bg-[#E3000F] text-white border-[#E3000F]"
                                    : "bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700 hover:border-[#E3000F]"
                                }`}
                              >
                                {preset.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-black uppercase text-neutral-500 dark:text-neutral-400 mb-1.5">
                          Ou monte sua combinação obrigatória para validar (mínimo 2 itens)
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1.5">
                          {INDICADORES_CONJUNTO_OPCOES.map((opt) => {
                            const checked = (formData.comboRequisitos || []).includes(opt.metric);
                            return (
                              <button
                                key={opt.metric}
                                type="button"
                                onClick={() => handleToggleComboReq(opt.metric)}
                                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer border ${
                                  checked
                                    ? "bg-neutral-900 dark:bg-white text-white dark:text-black border-[#E3000F]"
                                    : "bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700"
                                }`}
                              >
                                <span className={`w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 ${checked ? "bg-[#E3000F] text-white" : "border border-neutral-400"}`}>
                                  {checked && <Check size={10} />}
                                </span>
                                <span className="truncate">{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="max-w-xs">
                        <label className="block text-[10px] font-black uppercase text-neutral-500 dark:text-neutral-400 mb-1">
                          Pontos por Aparelho Validado no Combo (Padrão: 3 pts)
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            min="1"
                            value={formData.pontosComboBalao ?? "3"}
                            onChange={(e) => setFormData({ ...formData, pontosComboBalao: e.target.value })}
                            placeholder="3"
                            className="w-full pl-3 pr-24 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-xs font-black text-neutral-900 dark:text-neutral-100 outline-none focus:border-[#E3000F]"
                          />
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#E3000F] pointer-events-none">pts / combo</span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-neutral-200 dark:border-neutral-700 space-y-2">
                        <label className="block text-[10px] font-black uppercase text-neutral-500 dark:text-neutral-400">
                          Pontuação Individual por Venda (Qualquer venda pontuada já conta balões — deixe 0 para não pontuar)
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                          {INDICADORES_CONJUNTO_OPCOES.filter(
                            (opt) => !(opt.metric === "aparelho" && (formData.comboRequisitos || []).includes("aparelho"))
                          ).map((opt) => (
                            <div key={opt.key} className="min-w-0">
                              <label className="block text-[10px] font-bold uppercase text-neutral-500 dark:text-neutral-400 mb-0.5 truncate">
                                {opt.label}
                              </label>
                              <div className="relative">
                                <input
                                  type="number"
                                  min="0"
                                  value={formData[opt.key] ?? "0"}
                                  onChange={(e) => setFormData({ ...formData, [opt.key]: e.target.value })}
                                  placeholder="0"
                                  className="w-full pl-2.5 pr-8 py-1.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-xs font-black text-neutral-900 dark:text-neutral-100 outline-none focus:border-[#E3000F]"
                                />
                                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-neutral-400 pointer-events-none">pts</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 min-w-0 max-w-full">
                      {selectedEstiloObj.indicadores.map((ind) => (
                        <div key={ind.key} className="min-w-0 max-w-full">
                          <label className="block text-[10px] font-black uppercase text-neutral-500 dark:text-neutral-400 mb-1 truncate">
                            {ind.label}
                          </label>
                          <div className="relative min-w-0 max-w-full">
                            <input
                              type="number"
                              value={formData[ind.key] ?? ind.default}
                              onChange={(e) => setFormData({ ...formData, [ind.key]: e.target.value })}
                              placeholder={String(ind.default)}
                              className="w-full max-w-full min-w-0 pl-3 pr-9 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-xs font-black text-neutral-900 dark:text-neutral-100 outline-none focus:border-[#E3000F] box-border"
                            />
                            <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-neutral-400 pointer-events-none">pts</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {formData.tipoCampanha === "BALAO" ? (
                    <div className="pt-1 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                      🏆 <strong>Sem Meta Mínima:</strong> campanha por atingimento livre — fez, já ganha! Quem fizer mais, ganha mais.
                    </div>
                  ) : (
                    <div className="pt-1 min-w-0 max-w-full">
                      <label className="block text-[10px] font-black uppercase text-neutral-500 dark:text-neutral-400 mb-1">
                        Meta Mínima de Pontos da Campanha
                      </label>
                      <div className="relative min-w-0 max-w-full">
                        <input
                          type="number"
                          value={formData.metaPontos}
                          onChange={(e) => setFormData({ ...formData, metaPontos: e.target.value })}
                          placeholder="Ex: 100"
                          className="w-full max-w-full min-w-0 pl-3 pr-16 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-xs font-bold text-neutral-900 dark:text-neutral-100 outline-none focus:border-[#E3000F] box-border"
                        />
                        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-neutral-400 pointer-events-none">pts meta</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* 4. DESCRIÇÃO / MECÂNICA */}
                <div className="min-w-0 max-w-full">
                  <label className="block text-[11px] font-black uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                    4. Descrição Geral / Mecânica de Participação
                  </label>
                  <textarea
                    value={formData.descricao}
                    onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
                    rows={2}
                    className="w-full max-w-full min-w-0 px-3.5 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs text-neutral-800 dark:text-neutral-200 outline-none focus:border-[#E3000F] resize-none box-border"
                    placeholder="Explique como funciona a campanha e orientações gerais aos vendedores..."
                  />
                </div>

                {/* 5. LISTA DE REGRAS DA CAMPANHA */}
                <div className="min-w-0 max-w-full">
                  <label className="block text-[11px] font-black uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                    5. Regras da Campanha (Liste 1 regra por linha)
                  </label>
                  <textarea
                    value={formData.regraPontos}
                    onChange={(e) => setFormData({ ...formData, regraPontos: e.target.value })}
                    rows={3}
                    className="w-full max-w-full min-w-0 px-3.5 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs text-neutral-800 dark:text-neutral-200 outline-none focus:border-[#E3000F] resize-y box-border"
                    placeholder={"Ex:\n• Somente vendas faturadas e sem cancelamento\n• Critério de desempate: maior receita\n• Válido somente com aceite digital"}
                  />
                </div>

                {/* 5. DATAS COM TRAVA DE 4 DÍGITOS */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0 max-w-full">
                  <div className="min-w-0 max-w-full">
                    <label className="block text-[11px] font-black uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                      Data Início <span className="text-[#E3000F]">*</span>
                    </label>
                    <input
                      type="date"
                      value={formData.dataInicio}
                      min="2020-01-01"
                      max="2026-12-31"
                      onChange={(e) => {
                        let val = e.target.value;
                        if (val) {
                          const p = val.split('-');
                          if (p[0] && p[0].length > 4) {
                            p[0] = p[0].slice(0, 4);
                            val = p.join('-');
                          }
                        }
                        setFormData({ ...formData, dataInicio: val });
                      }}
                      required
                      className="w-full max-w-full min-w-0 px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-bold text-neutral-800 dark:text-neutral-200 outline-none focus:border-[#E3000F] box-border"
                    />
                  </div>
                  <div className="min-w-0 max-w-full">
                    <label className="block text-[11px] font-black uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                      Data Fim <span className="text-[#E3000F]">*</span>
                    </label>
                    <input
                      type="date"
                      value={formData.dataFim}
                      min="2020-01-01"
                      max="2026-12-31"
                      onChange={(e) => {
                        let val = e.target.value;
                        if (val) {
                          const p = val.split('-');
                          if (p[0] && p[0].length > 4) {
                            p[0] = p[0].slice(0, 4);
                            val = p.join('-');
                          }
                        }
                        setFormData({ ...formData, dataFim: val });
                      }}
                      required
                      className="w-full max-w-full min-w-0 px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-bold text-neutral-800 dark:text-neutral-200 outline-none focus:border-[#E3000F] box-border"
                    />
                  </div>
                </div>

                {/* 6. PREMIAÇÃO E STATUS */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0 max-w-full">
                  <div className="min-w-0 max-w-full">
                    <label className="block text-[11px] font-black uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                      Premiação
                    </label>
                    <input
                      type="text"
                      value={formData.premio}
                      onChange={(e) => setFormData({ ...formData, premio: e.target.value })}
                      placeholder="Ex: Folga, R$ 200 no Vale, Troféu..."
                      className="w-full max-w-full min-w-0 px-3.5 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-bold text-neutral-800 dark:text-neutral-200 outline-none focus:border-[#E3000F] box-border"
                    />
                  </div>
                  <div className="min-w-0 max-w-full">
                    <label className="block text-[11px] font-black uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                      Status da Campanha
                    </label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                      className="w-full max-w-full min-w-0 px-3.5 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-bold text-neutral-800 dark:text-neutral-200 outline-none focus:border-[#E3000F] box-border"
                    >
                      <option value="ATIVA">ATIVA</option>
                      <option value="EM APURAÇÃO">EM APURAÇÃO</option>
                      <option value="ENCERRADA">ENCERRADA</option>
                    </select>
                  </div>
                </div>

                {/* 7. GANHADORES */}
                <div className="min-w-0 max-w-full">
                  <label className="block text-[11px] font-black uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                    Ganhador(es) Registrado(s)
                  </label>
                  <input
                    type="text"
                    value={formData.ganhadores || ""}
                    onChange={(e) => setFormData({ ...formData, ganhadores: e.target.value })}
                    placeholder="Ex: 1º Lugar: João Silva • 2º Lugar: Maria Santos"
                    className="w-full max-w-full min-w-0 px-3.5 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-bold text-neutral-800 dark:text-neutral-200 outline-none focus:border-[#E3000F] box-border"
                  />
                </div>

                {/* BOTÕES DE AÇÃO FIXOS NO BOTTOM */}
                <div className="flex justify-end gap-2.5 pt-3 border-t border-neutral-100 dark:border-neutral-800 sticky bottom-0 bg-white dark:bg-neutral-900 py-2 shrink-0 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs font-bold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-[#E3000F] hover:bg-red-700 text-white text-xs font-black uppercase tracking-wider rounded-xl shadow-lg shadow-red-500/30 transition-all cursor-pointer"
                  >
                    {editingId ? "Salvar Alterações" : "Lançar Campanha"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
