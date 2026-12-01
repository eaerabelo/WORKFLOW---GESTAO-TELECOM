import { MailerSend, EmailParams, Sender, Recipient } from 'mailersend';
import { getOracleConnection } from '../config/oracle.js';

export const getSistemas = async (req, res) => {
    try {
        const ALL_LINKS = [
            { name: 'SIMPLIFICA', url: 'https://vendasapp.claro.com.br/SVCv2/posicionamento/resultado-pesquisa', category: 'Vendas' },
            { name: 'IW', url: 'https://iw.claro.com.br/', category: 'Atendimento' },
            { name: 'SOLAR', url: 'https://cec.claro.com.br/', category: 'Atendimento' },
            { name: 'MOBILE', url: 'http://mtaweb.claro.com.br:20010/docroot/login/login.jsp', category: 'Estoque' },
            { name: 'ESTOQUE', url: 'http://clarounifica/portal/', category: 'Estoque' },
            { name: 'NET-SALES', url: 'https://netsalesapp.claro.com.br/', category: 'Vendas' },
            { name: 'NET-SMS', url: 'https://netsmsapp.claro.com.br/Citrix/NetsmsEPSWeb/', category: 'Atendimento' },
            { name: 'GED 2.0', url: 'https://www.novoged.claro.com.br/login', category: 'Auditoria' },
            { name: 'SIMULADOR', url: 'https://produtos.claro.com.br/simular-precos', category: 'Vendas' },
            { name: 'CONEXÃO', url: 'https://app.conexaoclarobrasil.com.br/login?', category: 'Corporativo' },
            { name: 'NEGOCIA FACIL', url: 'https://claro.negociafacil.com.br/', category: 'Atendimento' },
            { name: 'CLARO FLEX', url: 'https://flex.claro.com.br', category: 'Vendas' },
            { name: 'PS8', url: 'http://ps8web:8080/psp/p01ps1/?cmd=login&languageCd=POR', category: 'Auditoria' },
            { name: 'CLARO AUTENTICA', url: 'https://claro-link.brsafe.com.br/#/', category: 'Auditoria' },
            { name: 'WPP-PRE-PAGO', url: 'https://wppnacional.claro.com.br/wpp/login.jsp', category: 'Vendas' },
            { name: 'FEV', url: 'http://feu.claro.com.br/portal/site/vendas/Autenticador', category: 'Vendas' },
            { name: 'TROCAFY', url: 'https://sav.wooza.com.br/claro/negotiations-exchanges/negotiations-trade-in', category: 'Estoque' },
            { name: 'SPS WEB', url: 'https://spsweb.claro.com.br/', category: 'Estoque' },
            { name: 'PORTAL RCV', url: 'https://atendchat.claro.com.br/RCV/login/', category: 'Atendimento' },
            { name: 'IGA (IBM)', url: 'https://iga-claro.identitynow.com/ui/d/mysailpoint', category: 'Corporativo' },
            { name: 'PORTAL CONTROLE', url: 'http://auto-controle/autocontrole/login.jsp', category: 'Auditoria' },
            { name: 'CLARO CLUBE', url: 'http://claroclube/home.jsp?mensagem=', category: 'Atendimento' },
            { name: 'GED ANTIGO', url: 'https://ged.claro.com.br/autenticar.php', category: 'Auditoria' },
            { name: 'PORTAL CLARO', url: 'http://portalclarobrasil/', category: 'Corporativo' },
            { name: 'CEMI', url: 'https://cemi/mudancastatus/jsp/login.jsp', category: 'Atendimento' },
            { name: 'RH SOLUTIONS', url: 'https://portalrh.claro.com.br/ords/rhportal/rhlgweb.show', category: 'Corporativo' },
            { name: 'CONEXÃO APRENDER', url: 'https://hdim.fa.us2.oraclecloud.com/fscmUI/redwood/learner/learn/browse-learning-items', category: 'Corporativo' },
            { name: 'RCV PRIORIDADES', url: 'https://atendchat.claro.com.br/RCV-prioridades/', category: 'Atendimento' },
            { name: 'CADASTRO PRÉ-PAGO', url: 'https://www.claro.com.br/cadastroprepago/login-telefone', category: 'Vendas' },
            { name: 'MINHA EMPRESA', url: 'https://minhaempresas.claro.com.br/', category: 'Corporativo' },
            { name: 'MINHA CLARO', url: 'https://auth.claro.com.br/authorize?client_id=INT_AA_PORTALUNICO&response_type=code&scope=openid+minha_claro_dig+minha_net+net_devices+net_profile&redirect_uri=https%3A%2F%2Fclaro.com.br%2Fminha%2Farea-logada%2Fauth%2Fcallback&grant_type=authorization_code&nonce=abc123', category: 'Atendimento' }
        ];

        // Ensure unique and sort alphabetically 
        const uniqueLinks = Array.from(new Map(ALL_LINKS.map(item => [item.name, item])).values());
        uniqueLinks.sort((a, b) => a.name.localeCompare(b.name));

        res.status(200).json(uniqueLinks);
    } catch (error) {
        console.error('Erro ao buscar links de sistemas:', error);
        res.status(500).json({ error: 'Erro interno ao buscar sistemas.' });
    }
};


export const getPricing = async (req, res) => {
    try {
        const DEFAULT_PRICING = {
            lastUpdated: Date.now(),
            movel: [
                { id: 'm1', nome: 'Controle 40GB', valor: 59.90, valorMulti: 49.90, valorMulti3p: 39.90 },
                { id: 'm2', nome: 'Controle 45GB', valor: 69.90, valorMulti: 59.90, valorMulti3p: 49.90 },
                { id: 'm3', nome: 'Controle 45GB Gamer', valor: 99.90, valorMulti: 99.90, valorMulti3p: 99.90 },
                { id: 'm4', nome: 'Pós 50GB', valor: 124.90, valorMulti: 60.00, valorMulti3p: 60.00 },
                { id: 'm5', nome: 'Pós 100GB', valor: 179.90, valorMulti: 125.00, valorMulti3p: 125.00 },
                { id: 'm6', nome: 'Pós 150GB', valor: 239.90, valorMulti: 180.00, valorMulti3p: 180.00 },
                { id: 'm7', nome: 'Pós 200GB', valor: 339.90, valorMulti: 240.00, valorMulti3p: 200.00 },
                { id: 'm8', nome: 'Pós 300GB', valor: 359.90, valorMulti: 340.00, valorMulti3p: 280.00 },
                { id: 'm9', nome: 'Pós 500GB', valor: 849.90, valorMulti: 800.00, valorMulti3p: 800.00 },
                { id: 'm10', nome: 'Dependente Gratuito', valor: 0.00, valorMulti: 0.00, valorMulti3p: 0.00 },
                { id: 'm11', nome: 'Dependente Pago', valor: 55.00, valorMulti: 55.00, valorMulti3p: 55.00 },
                { id: 'm12', nome: 'Dependente BL', valor: 29.90, valorMulti: 29.90, valorMulti3p: 29.90 },
                { id: 'm13', nome: 'Seguro R$ 60,00 (Comiss. R$ 24,00)', valor: 24.00, valorBruto: 60.00, valorMulti: 24.00, valorMulti3p: 24.00 },
                { id: 'm14', nome: 'Seguro R$ 55,00 (Comiss. R$ 22,00)', valor: 22.00, valorBruto: 55.00, valorMulti: 22.00, valorMulti3p: 22.00 },
                { id: 'm15', nome: 'Seguro R$ 45,00 (Comiss. R$ 18,00)', valor: 18.00, valorBruto: 45.00, valorMulti: 18.00, valorMulti3p: 18.00 },
                { id: 'm16', nome: 'Seguro R$ 35,00 (Comiss. R$ 14,00)', valor: 14.00, valorBruto: 35.00, valorMulti: 14.00, valorMulti3p: 14.00 }
            ],
            residencial: [
                { id: 'r1', nome: 'Fibra 350 Mega', valor: 99.90, valorMulti: 79.90, valorMulti3p: 59.90 },
                { id: 'r2', nome: 'Fibra 500 Mega', valor: 119.90, valorMulti: 99.90, valorMulti3p: 69.90 },
                { id: 'r3', nome: 'Fibra 600 Mega', valor: 119.90, valorMulti: 99.90, valorMulti3p: 79.90 },
                { id: 'r4', nome: 'Fibra 750 Mega', valor: 149.90, valorMulti: 129.90, valorMulti3p: 119.90 },
                { id: 'r5', nome: 'Fibra 1 Giga', valor: 179.90, valorMulti: 119.90, valorMulti3p: 119.90 },
                { id: 'r6', nome: 'Fibra 5 Giga', valor: 499.90, valorMulti: 449.90, valorMulti3p: 449.90 },
                { id: 'r7', nome: 'Fibra 10 Giga', valor: 1999.90, valorMulti: 1994.90, valorMulti3p: 1994.90 },
                { id: 'r8', nome: 'TVBox', valor: 159.90, valorMulti: 139.90, valorMulti3p: 99.90 },
                { id: 'r9', nome: 'TV Cabo', valor: 179.90, valorMulti: 159.90, valorMulti3p: 149.90 },
                { id: 'r10', nome: 'SoundBox', valor: 269.90, valorMulti: 249.90, valorMulti3p: 229.90 },
                { id: 'r11', nome: 'Ponto Adicional Box', valor: 69.90, valorMulti: 69.90, valorMulti3p: 69.90 },
                { id: 'r12', nome: 'Ponto Adicional Cabo', valor: 69.90, valorMulti: 69.90, valorMulti3p: 69.90 },
                { id: 'r13', nome: 'Ponto Adicional Sound', valor: 199.90, valorMulti: 199.90, valorMulti3p: 199.90 },
                { id: 'r14', nome: 'Fixo Mundo', valor: 65.00, valorMulti: 65.00, valorMulti3p: 65.00 },
                { id: 'r15', nome: 'Fixo Brasil', valor: 35.00, valorMulti: 35.00, valorMulti3p: 35.00 },
                { id: 'r16', nome: 'Fixo Multi 3P', valor: 5.00, valorMulti: 5.00, valorMulti3p: 5.00 },
                { id: 'r17', nome: 'Mesh 1UN', valor: 15.00, valorMulti: 15.00, valorMulti3p: 15.00 },
                { id: 'r18', nome: 'Mesh 2UN', valor: 30.00, valorMulti: 30.00, valorMulti3p: 30.00 }
            ]
        };

        const METAS_PADRAO = {
            receita: 15000.00, posTotal: 50, posPago: 30, controle: 20, urTotal: 15,
            fibra: 10, tv: 5, fixo: 2, aparelho: 5, acessorio: 15, pelicula: 10, seguro: 10,
            mesh: 5, trocafy: 4, mplay: 15
        };

        const PRICING_MOVEL = {
            'POS 50GB': { SINGLE: 124.90, MULTI: 60.00, 'MULTI 3P': 60.00 },
            'POS 100GB': { SINGLE: 179.90, MULTI: 125.00, 'MULTI 3P': 125.00 },
            'POS 150GB': { SINGLE: 239.90, MULTI: 180.00, 'MULTI 3P': 180.00 },
            'POS 200GB': { SINGLE: 339.90, MULTI: 240.00, 'MULTI 3P': 200.00 },
            'POS 300GB': { SINGLE: 359.90, MULTI: 340.00, 'MULTI 3P': 280.00 },
            'POS 500GB': { SINGLE: 849.90, MULTI: 800.00, 'MULTI 3P': 800.00 },
            'CONTROLE 40GB': { SINGLE: 59.90, MULTI: 49.90, 'MULTI 3P': 39.90 },
            'CONTROLE 45GB': { SINGLE: 69.90, MULTI: 59.90, 'MULTI 3P': 49.90 },
            'CONTROLE 45GB GAMER': { SINGLE: 99.90, MULTI: 99.90, 'MULTI 3P': 99.90 },
            // Legados para retrocompatibilidade
            'POS 60GB': { SINGLE: 124.90, MULTI: 60.00, 'MULTI 3P': 60.00 },
            'POS 50GB GAMING': { SINGLE: 164.90, MULTI: 120.00, 'MULTI 3P': 120.00 },
            'CONTROLE 41GB': { SINGLE: 59.90, MULTI: 49.90, 'MULTI 3P': 39.90 },
            'CONTROLE 46GB': { SINGLE: 69.90, MULTI: 59.90, 'MULTI 3P': 49.90 },
            'CONTROLE 46GB GAMING': { SINGLE: 99.90, MULTI: 99.90, 'MULTI 3P': 99.90 }
        };

        const FIBRA_OPTIONS = [
            { label: '350 MEGA', prices: { SINGLE: 99.90, MULTI: 79.90, 'MULTI 3P': 59.90 } },
            { label: '500 MEGA', prices: { SINGLE: 119.90, MULTI: 99.90, 'MULTI 3P': 69.90 } },
            { label: '600 MEGA', prices: { SINGLE: 119.90, MULTI: 99.90, 'MULTI 3P': 79.90 } },
            { label: '750 MEGA', prices: { SINGLE: 149.90, MULTI: 129.90, 'MULTI 3P': 119.90 } },
            { label: '1 GIGA', prices: { SINGLE: 179.90, MULTI: 119.90, 'MULTI 3P': 119.90 } },
            { label: '5 GIGA', prices: { SINGLE: 499.90, MULTI: 449.90, 'MULTI 3P': 449.90 } },
            { label: '10 GIGA', prices: { SINGLE: 1999.90, MULTI: 1994.90, 'MULTI 3P': 1994.90 } }
        ];

        const TV_BOX_OPTIONS = [
            { label: 'TVBOX', prices: { SINGLE: 159.90, MULTI: 139.90, 'MULTI 3P': 99.90 } },
            { label: 'TV BOX', prices: { SINGLE: 159.90, MULTI: 139.90, 'MULTI 3P': 99.90 } },
            { label: 'TV CABO', prices: { SINGLE: 179.90, MULTI: 159.90, 'MULTI 3P': 149.90 } },
            { label: 'TV BOX CABO', prices: { SINGLE: 179.90, MULTI: 159.90, 'MULTI 3P': 149.90 } },
            { label: 'SOUNDBOX', prices: { SINGLE: 269.90, MULTI: 249.90, 'MULTI 3P': 229.90 } },
            { label: 'TV SOUNDBOX', prices: { SINGLE: 269.90, MULTI: 249.90, 'MULTI 3P': 229.90 } }
        ];

        const PONTO_ADICIONAL_OPTIONS = [
            { label: 'BOX', prices: { UNICO: 69.90 } },
            { label: 'CABO', prices: { UNICO: 69.90 } },
            { label: 'SOUND', prices: { UNICO: 199.90 } },
            { label: 'PONTO TV BOX STREAMING', prices: { UNICO: 69.90 } },
            { label: 'PONTO TV BOX A CABO', prices: { UNICO: 69.90 } },
            { label: 'PONTO TV SOUNDBOX', prices: { UNICO: 199.90 } }
        ];

        const FIXO_OPTIONS = [
            { label: 'FIXO MUNDO', prices: { UNICO: 65.00 } },
            { label: 'FIXO BRASIL', prices: { UNICO: 35.00 } },
            { label: 'FIXO MULTI 3P', prices: { UNICO: 5.00 } },
        ];

        const MESH_OPTIONS = [
            { label: 'MESH 1UN', prices: { UNICO: 15.00 } },
            { label: 'MESH 2UN', prices: { UNICO: 30.00 } },
            { label: 'MESH 3UN', prices: { UNICO: 45.00 } },
            { label: 'MESH 4UN', prices: { UNICO: 60.00 } },
        ];

        const SEGURO_OPTIONS = [
            { label: 'SEGURO R$ 60,00', valorBruto: 60.00, valorComissionavel: 24.00, prices: { UNICO: 24.00, BRUTO: 60.00 } },
            { label: 'SEGURO R$ 55,00', valorBruto: 55.00, valorComissionavel: 22.00, prices: { UNICO: 22.00, BRUTO: 55.00 } },
            { label: 'SEGURO R$ 45,00', valorBruto: 45.00, valorComissionavel: 18.00, prices: { UNICO: 18.00, BRUTO: 45.00 } },
            { label: 'SEGURO R$ 35,00', valorBruto: 35.00, valorComissionavel: 14.00, prices: { UNICO: 14.00, BRUTO: 35.00 } }
        ];

        const DEPENDENTE_OPTIONS = [
            { label: 'LINHA ADICIONAL INCLUSA', prices: { UNICO: 0.00 } },
            { label: 'LINHA ADICIONAL PAGA', prices: { UNICO: 55.00 } },
            { label: 'LINHA BL ADICIONAL', prices: { UNICO: 29.90 } },
            { label: 'GRATUITO', prices: { UNICO: 0.00 } },
            { label: 'DEPENDENTE ANTIGO', prices: { UNICO: 50.00 } }
        ];

        res.status(200).json({
            DEFAULT_PRICING,
            METAS_PADRAO,
            PRICING_MOVEL,
            FIBRA_OPTIONS,
            TV_BOX_OPTIONS,
            FIXO_OPTIONS,
            MESH_OPTIONS,
            SEGURO_OPTIONS,
            DEPENDENTE_OPTIONS
        });
    } catch (error) {
        console.error('Erro ao buscar pricing:', error);
        res.status(500).json({ error: 'Erro interno' });
    }
};

export const calcularProposta = async (req, res) => {
    try {
        const { comp } = req.body;
        // Basic calculation logic mirrored from frontend
        
        const dependentePlans = [
            { label: 'LINHA ADICIONAL PAGA', prices: { UNICO: 55.00 } },
            { label: 'LINHA ADICIONAL INCLUSA', prices: { UNICO: 0.00 } },
            { label: 'LINHA BL ADICIONAL', prices: { UNICO: 29.90 } }
        ];

        const pontoAdicionalPlans = [
            { label: 'BOX', prices: { UNICO: 69.90 } },
            { label: 'CABO', prices: { UNICO: 69.90 } },
            { label: 'SOUND', prices: { UNICO: 199.90 } },
            { label: 'PONTO TV BOX STREAMING', prices: { UNICO: 69.90 } },
            { label: 'PONTO TV BOX A CABO', prices: { UNICO: 69.90 } },
            { label: 'PONTO TV SOUNDBOX', prices: { UNICO: 199.90 } },
            { label: 'PONTO TV TOP (RENT)', prices: { UNICO: 10.00 } }
        ];

        const seguroPlans = [
            { label: 'SEGURO R$ 35,00', prices: { UNICO: 35.00 } },
            { label: 'SEGURO R$ 45,00', prices: { UNICO: 45.00 } },
            { label: 'SEGURO R$ 55,00', prices: { UNICO: 55.00 } },
            { label: 'SEGURO R$ 60,00', prices: { UNICO: 60.00 } }
        ];

        const PRICING_MOVEL = {
            'POS 50GB': { SINGLE: 124.90, MULTI: 60.00, 'MULTI 3P': 60.00 },
            'POS 100GB': { SINGLE: 179.90, MULTI: 125.00, 'MULTI 3P': 125.00 },
            'POS 150GB': { SINGLE: 239.90, MULTI: 180.00, 'MULTI 3P': 180.00 },
            'POS 200GB': { SINGLE: 339.90, MULTI: 240.00, 'MULTI 3P': 200.00 },
            'POS 300GB': { SINGLE: 359.90, MULTI: 340.00, 'MULTI 3P': 280.00 },
            'POS 500GB': { SINGLE: 849.90, MULTI: 800.00, 'MULTI 3P': 800.00 },
            'CONTROLE 40GB': { SINGLE: 59.90, MULTI: 49.90, 'MULTI 3P': 39.90 },
            'CONTROLE 45GB': { SINGLE: 69.90, MULTI: 59.90, 'MULTI 3P': 49.90 },
            'CONTROLE 45GB GAMER': { SINGLE: 99.90, MULTI: 99.90, 'MULTI 3P': 99.90 },
            // Legados
            'POS 60GB': { SINGLE: 124.90, MULTI: 60.00, 'MULTI 3P': 60.00 },
            'POS 50GB GAMING': { SINGLE: 164.90, MULTI: 120.00, 'MULTI 3P': 120.00 },
            'CONTROLE 41GB': { SINGLE: 59.90, MULTI: 49.90, 'MULTI 3P': 39.90 },
            'CONTROLE 46GB': { SINGLE: 69.90, MULTI: 59.90, 'MULTI 3P': 49.90 },
            'CONTROLE 46GB GAMING': { SINGLE: 99.90, MULTI: 99.90, 'MULTI 3P': 99.90 }
        };
        const FIBRA_OPTIONS = [
            { label: '350 MEGA', prices: { SINGLE: 99.90, MULTI: 79.90, 'MULTI 3P': 59.90 } },
            { label: '500 MEGA', prices: { SINGLE: 119.90, MULTI: 99.90, 'MULTI 3P': 69.90 } },
            { label: '600 MEGA', prices: { SINGLE: 119.90, MULTI: 99.90, 'MULTI 3P': 79.90 } },
            { label: '750 MEGA', prices: { SINGLE: 149.90, MULTI: 129.90, 'MULTI 3P': 119.90 } },
            { label: '1 GIGA', prices: { SINGLE: 179.90, MULTI: 119.90, 'MULTI 3P': 119.90 } },
            { label: '5 GIGA', prices: { SINGLE: 499.90, MULTI: 449.90, 'MULTI 3P': 449.90 } },
            { label: '10 GIGA', prices: { SINGLE: 1999.90, MULTI: 1994.90, 'MULTI 3P': 1994.90 } }
        ];
        const TV_BOX_OPTIONS = [
            { label: 'TVBOX', prices: { SINGLE: 159.90, MULTI: 139.90, 'MULTI 3P': 99.90 } },
            { label: 'TV BOX', prices: { SINGLE: 159.90, MULTI: 139.90, 'MULTI 3P': 99.90 } },
            { label: 'TV CABO', prices: { SINGLE: 179.90, MULTI: 159.90, 'MULTI 3P': 149.90 } },
            { label: 'TV BOX CABO', prices: { SINGLE: 179.90, MULTI: 159.90, 'MULTI 3P': 149.90 } },
            { label: 'SOUNDBOX', prices: { SINGLE: 269.90, MULTI: 249.90, 'MULTI 3P': 229.90 } },
            { label: 'TV SOUNDBOX', prices: { SINGLE: 269.90, MULTI: 249.90, 'MULTI 3P': 229.90 } },
            { label: 'TV TOP (RENT)', prices: { SINGLE: 110.00, MULTI: 110.00, 'MULTI 3P': 110.00 } }
        ];
        const FIXO_OPTIONS = [
            { label: 'FIXO MUNDO', prices: { UNICO: 65.00 } },
            { label: 'FIXO BRASIL', prices: { UNICO: 35.00 } },
            { label: 'FIXO MULTI 3P', prices: { UNICO: 5.00 } },
        ];
        const MESH_OPTIONS = [
            { label: 'MESH 1UN', prices: { UNICO: 15.00 } },
            { label: 'MESH 2UN', prices: { UNICO: 30.00 } },
            { label: 'MESH 3UN', prices: { UNICO: 45.00 } },
            { label: 'MESH 4UN', prices: { UNICO: 60.00 } },
        ];

        const fibraPlansOverrides = {
            '350 MEGA': { SINGLE: 99.90, MULTI: 79.90, 'MULTI 3P': 59.90 },
            '500 MEGA': { SINGLE: 119.90, MULTI: 99.90, 'MULTI 3P': 69.90 },
            '600 MEGA': { SINGLE: 119.90, MULTI: 99.90, 'MULTI 3P': 79.90 },
            '750 MEGA': { SINGLE: 149.90, MULTI: 129.90, 'MULTI 3P': 119.90 },
            '1 GIGA': { SINGLE: 179.90, MULTI: 119.90, 'MULTI 3P': 119.90 },
            '5 GIGA': { SINGLE: 499.90, MULTI: 449.90, 'MULTI 3P': 449.90 },
            '10 GIGA': { SINGLE: 1999.90, MULTI: 1994.90, 'MULTI 3P': 1994.90 }
        };
        let extendedFibraPlans = [];
        let found350 = false, found600 = false, found750 = false;
        FIBRA_OPTIONS.forEach(p => {
            if (p.label === '350 MEGA') { extendedFibraPlans.push({ label: '350 MEGA', prices: fibraPlansOverrides['350 MEGA'] }); found350 = true; }
            else if (p.label === '600 MEGA') { extendedFibraPlans.push({ label: '600 MEGA', prices: fibraPlansOverrides['600 MEGA'] }); found600 = true; }
            else if (p.label === '750 MEGA') { extendedFibraPlans.push({ label: '750 MEGA', prices: fibraPlansOverrides['750 MEGA'] }); found750 = true; }
            else { extendedFibraPlans.push(p); }
        });
        if (!found350) extendedFibraPlans.push({ label: '350 MEGA', prices: fibraPlansOverrides['350 MEGA'] });
        if (!found600) extendedFibraPlans.push({ label: '600 MEGA', prices: fibraPlansOverrides['600 MEGA'] });
        if (!found750) extendedFibraPlans.push({ label: '750 MEGA', prices: fibraPlansOverrides['750 MEGA'] });

        let numServices = (comp.movel ? 1 : 0) + (comp.fibra ? 1 : 0) + (comp.tv ? 1 : 0);
        let type = 'SINGLE';
        if (comp.movel && (comp.fibra || comp.tv)) {
            type = numServices >= 3 ? 'MULTI 3P' : 'MULTI';
        }

        const getPrice = (cat, item, overrideComboType = type) => {
            if (!item) return 0;
            if (cat === 'MOVEL') return PRICING_MOVEL[item]?.[overrideComboType] || PRICING_MOVEL[item]?.['MULTI'] || PRICING_MOVEL[item]?.['SINGLE'] || 0;
            if (cat === 'DEPENDENTE') return dependentePlans.find(o => o.label === item)?.prices?.UNICO || 0;
            if (cat === 'FIBRA') return extendedFibraPlans.find(o => o.label === item)?.prices?.[overrideComboType] || extendedFibraPlans.find(o => o.label === item)?.prices?.['MULTI'] || extendedFibraPlans.find(o => o.label === item)?.prices?.['SINGLE'] || extendedFibraPlans.find(o => o.label === item)?.prices?.UNICO || 0;
            if (cat === 'TV') return TV_BOX_OPTIONS.find(o => o.label === item)?.prices?.[overrideComboType] || TV_BOX_OPTIONS.find(o => o.label === item)?.prices?.['MULTI'] || TV_BOX_OPTIONS.find(o => o.label === item)?.prices?.['SINGLE'] || TV_BOX_OPTIONS.find(o => o.label === item)?.prices?.UNICO || 0;
            if (cat === 'PONTO_ADICIONAL') return pontoAdicionalPlans.find(o => o.label === item)?.prices?.UNICO || 0;
            if (cat === 'FIXO') return FIXO_OPTIONS.find(o => o.label === item)?.prices?.UNICO || 0;
            if (cat === 'MESH') return MESH_OPTIONS.find(o => o.label === item)?.prices?.UNICO || 0;
            if (cat === 'SEGURO') return seguroPlans.find(o => o.label === item)?.prices?.UNICO || 0;
            return 0;
        };

        const valMovel = getPrice('MOVEL', comp.movel, type);
        const valLinhaInclusa = getPrice('DEPENDENTE', comp.linhaInclusa) * (parseInt(comp.qtdLinhaInclusa, 10) || 1);
        const valLinhaAdicional = getPrice('DEPENDENTE', comp.linhaAdicional) * (parseInt(comp.qtdLinhaAdicional, 10) || 1);
        const valFibra = getPrice('FIBRA', comp.fibra, type) * (parseInt(comp.qtdFibra, 10) || 1);
        const valTv = getPrice('TV', comp.tv, type);
        const valPontoAdicional = getPrice('PONTO_ADICIONAL', comp.pontoAdicional) * (parseInt(comp.qtdPontoAdicional, 10) || 1);
        const valFixo = getPrice('FIXO', comp.fixo) * (parseInt(comp.qtdFixo, 10) || 1);
        const valMesh = getPrice('MESH', comp.mesh);
        const valSeguro = getPrice('SEGURO', comp.seguro);

        const total = valMovel + valLinhaInclusa + valLinhaAdicional + valFibra + valTv + valPontoAdicional + valFixo + valMesh + valSeguro;
        const semCombo = type !== 'SINGLE' && total > 0 ? total * 1.35 : 0;
        const economia = semCombo > 0 ? (semCombo - total) * 12 : 0;

        res.status(200).json({
            type,
            valMovel,
            valLinhaInclusa,
            valLinhaAdicional,
            valFibra,
            valTv,
            valPontoAdicional,
            valFixo,
            valMesh,
            valSeguro,
            total,
            semCombo,
            economia
        });
    } catch (error) {
        console.error('Erro ao calcular proposta:', error);
        res.status(500).json({ error: 'Erro interno' });
    }
};

export const enviarIdeiaScript = async (req, res) => {
    const { titulo, ideia, autor, loja, storeId } = req.body || {};
    if (!ideia || !String(ideia).trim()) {
        return res.status(400).json({ error: "O texto da ideia de script é obrigatório." });
    }

    const destinatario = 'workflow.sistem@gmail.com';
    const assunto = "IDEIA SCRIPT - WORKFLOW SISTEMA";
    const dataEnvio = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
    const tituloLimpo = String(titulo || 'Sem Título').trim();
    const autorLimpo = String(autor || 'Colaborador').trim();
    const lojaLimpa = String(loja || 'Loja WorkFlow').trim();
    const ideiaLimpa = String(ideia).trim();

    const corpoTexto = `Nova Ideia de Script recebida pelo WorkFlow:\n\nTítulo: ${tituloLimpo}\nColaborador: ${autorLimpo}\nLoja: ${lojaLimpa}\n\nIdeia:\n${ideiaLimpa}\n\nEnviado em: ${dataEnvio}`;

    const escapeHtml = (str) => String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const corpoHtml = `
    <div style="font-family: 'Inter', system-ui, -apple-system, sans-serif; background-color: #f9fafb; padding: 24px 16px; color: #262626;">
      <div style="max-width: 540px; margin: 0 auto; background-color: #ffffff; border-radius: 14px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.08);">
        <div style="background-color: #171717; padding: 20px; text-align: center;">
          <img src="https://workflow-sistema.web.app/logo-workflow-animada.gif" alt="WORKFLOW" width="200" style="display: block; margin: 0 auto; max-width: 200px; height: auto; border: 0;" />
        </div>
        <div style="padding: 24px;">
          <span style="display: inline-block; background-color: #fee2e2; color: #b91c1c; font-size: 11px; font-weight: 800; letter-spacing: 1px; padding: 4px 10px; border-radius: 999px; text-transform: uppercase;">Nova Sugestão de Script</span>
          <h2 style="margin: 12px 0 8px; font-size: 19px; color: #171717;">${escapeHtml(tituloLimpo)}</h2>
          <p style="margin: 0 0 16px; font-size: 13px; color: #525252;">
            <strong>Colaborador:</strong> ${escapeHtml(autorLimpo)} &nbsp;•&nbsp; <strong>Loja:</strong> ${escapeHtml(lojaLimpa)}<br/>
            <strong>Data/Hora:</strong> ${escapeHtml(dataEnvio)}
          </p>
          <div style="background-color: #f5f5f5; border-left: 4px solid #E3000F; padding: 14px 16px; border-radius: 8px; font-family: monospace; font-size: 13px; white-space: pre-wrap; color: #171717;">${escapeHtml(ideiaLimpa)}</div>
        </div>
        <div style="background-color: #fafafa; border-top: 1px solid #e5e5e5; padding: 12px 20px; text-align: center; font-size: 11px; color: #737373;">
          Enviado automaticamente pelo <strong>WorkFlow Sistema</strong> via Mailer para <strong>${destinatario}</strong>
        </div>
      </div>
    </div>`;

    // 1. Registro seguro em banco Oracle (CONFIGURACOES.ideiasScripts) para auditoria e contingência
    let savedInOracle = false;
    const activeStore = String(storeId || process.env.STORE_ID || 'uniao_osasco').trim();
    let conn;
    try {
        conn = await getOracleConnection();
        const result = await conn.execute(`SELECT DOCUMENT_DATA FROM CONFIGURACOES WHERE STORE_ID = :storeId`, { storeId: activeStore });
        if (result.rows.length > 0) {
            const doc = JSON.parse(result.rows[0].DOCUMENT_DATA || '{}');
            const lista = Array.isArray(doc.ideiasScripts) ? doc.ideiasScripts : [];
            lista.unshift({
                id: `ideia_${Date.now()}`,
                titulo: tituloLimpo,
                ideia: ideiaLimpa,
                autor: autorLimpo,
                loja: lojaLimpa,
                destinatario,
                criadoEm: dataEnvio
            });
            doc.ideiasScripts = lista.slice(0, 200);
            await conn.execute(
                `UPDATE CONFIGURACOES SET DOCUMENT_DATA = :docData, UPDATED_AT = CURRENT_TIMESTAMP WHERE STORE_ID = :storeId`,
                { docData: JSON.stringify(doc), storeId: activeStore },
                { autoCommit: true }
            );
            savedInOracle = true;
        }
    } catch (dbErr) {
        console.warn('Aviso ao gravar backup da ideia no Oracle:', dbErr.message);
    } finally {
        if (conn) {
            try { await conn.close(); } catch (_) { /* ignore */ }
        }
    }

    // 2. Disparo via Mailer (Suporte a SMTP Nodemailer se configurado ou MailerSend oficial do projeto — SEM EmailJS)
    try {
        if (process.env.SMTP_USER && process.env.SMTP_PASS) {
            const nodemailerMod = await import('nodemailer');
            const nodemailer = nodemailerMod.default || nodemailerMod;
            const transporter = nodemailer.createTransport({
                host: process.env.SMTP_HOST || 'smtp.gmail.com',
                port: Number(process.env.SMTP_PORT) || 465,
                secure: (Number(process.env.SMTP_PORT) || 465) === 465,
                auth: {
                    user: process.env.SMTP_USER.trim(),
                    pass: process.env.SMTP_PASS.trim()
                }
            });
            const info = await transporter.sendMail({
                from: `"WorkFlow Sistema" <${process.env.SMTP_USER.trim()}>`,
                to: destinatario,
                subject: assunto,
                text: corpoTexto,
                html: corpoHtml
            });
            return res.status(200).json({
                success: true,
                provider: 'nodemailer-smtp',
                destinatario,
                messageId: info.messageId,
                savedInOracle,
                message: `Ideia enviada com sucesso via Mailer (SMTP) para ${destinatario}!`
            });
        }

        const apiKey = (process.env.MAILERSEND_API_KEY && process.env.MAILERSEND_API_KEY.trim())
            ? process.env.MAILERSEND_API_KEY.trim()
            : 'mlsn.a25feb8af29d7f19472dd574a607354c9fa6bca836169c726bef1501a839b589';

        const fromEmail = (process.env.MAILERSEND_FROM_EMAIL && process.env.MAILERSEND_FROM_EMAIL.trim())
            ? process.env.MAILERSEND_FROM_EMAIL.trim()
            : 'nao-responda@test-pzkmgq7me52l059v.mlsender.net';

        const mailerSend = new MailerSend({ apiKey });
        const sentFrom = new Sender(fromEmail, 'WorkFlow Sistema');
        const recipients = [new Recipient(destinatario, 'WorkFlow Sistema')];

        const emailParams = new EmailParams()
            .setFrom(sentFrom)
            .setTo(recipients)
            .setSubject(assunto)
            .setText(corpoTexto)
            .setHtml(corpoHtml);

        const mailerResp = await mailerSend.email.send(emailParams);

        return res.status(200).json({
            success: true,
            provider: 'mailersend',
            destinatario,
            statusCode: mailerResp?.statusCode || 202,
            savedInOracle,
            message: `Ideia de script enviada com sucesso via Mailer para ${destinatario}!`
        });
    } catch (error) {
        const statusCode = error?.statusCode || 502;
        const providerMsg = error?.body?.message || error?.message || 'Falha de autenticação/envio no servidor Mailer.';
        console.error('Erro Mailer ao enviar ideia de script para workflow.sistem@gmail.com:', statusCode, providerMsg);
        return res.status(statusCode === 401 ? 502 : 500).json({
            error: `Mailer respondeu (${statusCode}): ${providerMsg}${savedInOracle ? ' (Sugestão salva em backup no banco do sistema)' : ''}`,
            provider: 'mailersend',
            destinatario,
            mailerStatus: statusCode,
            mailerBody: error?.body || null,
            savedInOracle
        });
    }
};
