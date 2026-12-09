export const SYSTEM_VERSION = 'v2.7.0';

export const getLatestUpdate = async (req, res) => {
    try {
        const SYSTEM_UPDATES = {
            version: SYSTEM_VERSION,
            title: 'NOVIDADES DO WORKFLOW • v2.7.0',
            subtitle: 'Confira as novas funcionalidades e melhorias acabadas de chegar na plataforma da sua loja.',
            features: [
                {
                    icon: 'Home',
                    color: 'text-[#E3000F]',
                    title: 'Nova Seção Principal: INÍCIO (Acesso Rápido, Meta Diária & Aniversariantes)',
                    desc: 'Nova tela principal de abertura fixada no topo da aba lateral! Conta com identificação do colaborador e login, Barra de Ritmo da Meta Diária (Receita, Gross Móvel e Residencial), Aniversariantes do Mês na unidade e caixinhas de acesso rápido via JWT com favoritos fixáveis (★).',
                    roles: ['ALL']
                },
                {
                    icon: 'Globe',
                    color: 'text-emerald-500',
                    title: 'Fibra PME Atualizada na Seção [Venda]',
                    desc: 'Novas especificações e preenchimento automático de receita para Fibra PME (Venda Individual e Conjunta): 400 MEGA (R$ 79,90 Multi | R$ 99,90 Single), 600 MEGA (R$ 79,90 Multi | R$ 99,90 Single), 800 MEGA (R$ 109,90 Multi | R$ 149,90 Single) e 1 GIGA (R$ 199,90 Multi | R$ 299,90 Single).',
                    roles: ['ALL']
                },
                {
                    icon: 'Calculator',
                    color: 'text-blue-500',
                    title: 'Fator RV: Meta por Faixa (1 a 4) & Receita por Indicador',
                    desc: 'Acompanhe em tempo real o valor restante em R$ para atingir as Faixas 1, 2, 3 e 4 de remuneração variável, além da visão detalhada da receita por indicador.',
                    roles: ['ALL']
                },
                {
                    icon: 'Sparkles',
                    color: 'text-amber-500',
                    title: 'Melhorias em Campanhas, Geek & Scripts',
                    desc: 'Colunas fixas na rolagem lateral e Modo Balão em [Campanhas], controle automático de vigência em Bundles/Acessórios/Flyers no [Geek] e novo script de Solicitação de Contestação.',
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
