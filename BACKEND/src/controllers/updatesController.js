export const SYSTEM_VERSION = 'v2.8.0';

export const getLatestUpdate = async (req, res) => {
    try {
        const SYSTEM_UPDATES = {
            version: SYSTEM_VERSION,
            title: 'NOVIDADES DO WORKFLOW • v2.8.0',
            subtitle: 'Atualização já pronta e rodando! Confira as novas ferramentas liberadas para a sua operação.',
            features: [
                {
                    icon: 'LineChart',
                    color: 'text-[#E3000F]',
                    title: 'Gestão — Novo Painel Analítico de Indicadores (Torre & Pizza)',
                    desc: 'A aba [Indicadores] agora abre em 1º lugar na seção Gestão! Traz KPIs executivos, gráfico Torre (Atingimento % e Real x Meta), gráfico Pizza (Mix de Categorias e Equipe), Diagnóstico Automático de destaques/gaps e tabela completa com clique para ranking.',
                    roles: ['ALL']
                },
                {
                    icon: 'Zap',
                    color: 'text-amber-500',
                    title: 'Seção Venda — Pergunta Sistema SOLAR, Fluxo Guiado & Item UPGRADE',
                    desc: 'Ao abrir [Nova Venda], o sistema pergunta primeiro se a venda foi realizada pelo Sistema SOLAR (SIM/NÃO). Além do preenchimento sequencial guiado (Individual e Conjunta), agora existe a opção UPGRADE em Móvel com receita manual espelhada em todas as seções.',
                    roles: ['ALL']
                },
                {
                    icon: 'Target',
                    color: 'text-emerald-500',
                    title: 'Visão 360° — Faixas na Necessidade Diária & Nova Aba Auditar Vendas (GED°)',
                    desc: 'Escolha sua faixa alvo (80%, 100%, 120%, 150%, 160% ou % personalizada) para recalcular a necessidade diária de todos os indicadores. Na nova aba [Auditar Vendas], confira suas vendas do dia 01 ao 30/31 e registre o ID GED°, Informação Pessoal e Acessórios de Gestão.',
                    roles: ['ALL']
                },
                {
                    icon: 'ShieldCheck',
                    color: 'text-blue-500',
                    title: 'Simcards em Lote & Mais Estabilidade no Navegador',
                    desc: 'Novo seletor para exclusão em lote de Chips na aba [Simcards] e proteção reforçada contra erros de armazenamento local (IndexedDB), garantindo operação mais rápida e estável.',
                    roles: ['ALL']
                }
            ]
        };

        res.status(200).json(SYSTEM_UPDATES);
    } catch (error) {
        console.error('Erro ao buscar atualizações:', error);
        res.status(500).json({ error: 'Erro interno ao buscar atualizações.' });
    }
};
