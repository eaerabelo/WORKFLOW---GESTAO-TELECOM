import cron from 'node-cron';
import { dispatchScheduledPushOnce, getSubscribedStoreIds } from '../services/webPushService.js';
import { queryTable } from '../services/oracleService.js';

const LEADERSHIP_ROLES = ['GERENTE', 'SENIOR', 'ADM', 'ADMINISTRAÇÃO', 'COORDENADOR', 'LIDER', 'LÍDER', 'DIRETOR', 'DESENVOLVEDOR'];

const getTodayKeySP = () => {
    try {
        return new Intl.DateTimeFormat('en-CA', {
            timeZone: 'America/Sao_Paulo',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        }).format(new Date());
    } catch {
        return new Date().toISOString().slice(0, 10);
    }
};

const isResidentialProd = (produto) => {
    const p = String(produto || '').toUpperCase();
    return p.includes('FIBRA') || p.includes('TV') || p.includes('SOUNDBOX') || p.includes('FIXO') || p.includes('RESIDENCIAL') || p.includes('MESH') || p.includes('PONTO ADICIONAL');
};

const getUrOverdueDays = (sale, todayIso) => {
    const status = String(sale?.statusUr || '').trim().toUpperCase();
    if (status === 'CONECTADO' || status === 'INSTALADO' || status === 'CANCELADO' || sale?.baixaImediata) return 0;

    let baseIso = '';
    const rawDate = String(sale?.dataInstalacao || sale?.data || '').trim();
    if (rawDate.includes('/')) {
        const parts = rawDate.split('/');
        if (parts.length === 3) baseIso = `${parts[2].slice(0, 4)}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
    } else if (rawDate.includes('-')) {
        baseIso = rawDate.slice(0, 10);
    }
    if (!baseIso || baseIso.length !== 10) return 0;

    const d1 = new Date(`${baseIso}T12:00:00Z`);
    const d2 = new Date(`${todayIso}T12:00:00Z`);
    if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) return 0;
    return Math.floor((d2.getTime() - d1.getTime()) / (24 * 60 * 60 * 1000));
};

/**
 * Inicializa todas as rotinas automatizadas do sistema (Socket.IO + Web Push em 2º Plano)
 * Espelha exatamente as notificações internas do sistema para dispositivos mesmo com o app fechado.
 * @param {import('socket.io').Server} io Instância do Socket.io para falar com o React
 */
export const initCronJobs = (io) => {
    console.log("⏰ Inicializando Rotinas Agendadas (Cron Jobs + Web Push em 2º Plano)...");

    const cronOptions = { timezone: 'America/Sao_Paulo' };

    // ------------------------------------------------------------------------
    // 1. DIA 20 — ACOMPANHAMENTO DE INSTALAÇÕES UR RESIDENCIAL (VENDEDORES)
    // Mesma notificação exibida internamente no App.jsx no dia 20 de cada mês
    // ------------------------------------------------------------------------
    cron.schedule('0 10 20 * *', async () => {
        const dayKey = getTodayKeySP();
        const ym = dayKey.slice(0, 7);
        console.log(`[CRON DIA 20 10:00 SP] Disparando lembrete UR Residencial (${ym}).`);
        try {
            await dispatchScheduledPushOnce(
                `ur_dia20_${ym}`,
                {
                    title: 'Acompanhe suas Instalações!',
                    body: 'Lembre-se de verificar a aba "UR RESIDENCIAL" para acompanhar o status de suas vendas de fibra e TV.',
                    tag: `ur-reminder-${ym}`,
                    url: '/',
                    targetTab: 'UR-RESIDENCIAL'
                },
                { roles: ['VENDEDOR'] }
            );
        } catch (err) {
            console.warn('⚠️ [CRON DIA 20] Erro no Web Push:', err?.message || err);
        }
    }, cronOptions);

    // ------------------------------------------------------------------------
    // 2. CHECAGEM DIÁRIA DE CONTRATOS UR PENDENTES HÁ 5+ DIAS — Todo dia às 10:15 SP
    // ------------------------------------------------------------------------
    cron.schedule('15 10 * * *', async () => {
        const todayIso = getTodayKeySP();
        try {
            const storeIds = await getSubscribedStoreIds();
            for (const storeId of storeIds) {
                try {
                    const sales = await queryTable('VENDAS', storeId);
                    const overdue = (sales || []).filter((s) => isResidentialProd(s?.produto) && getUrOverdueDays(s, todayIso) >= 5);
                    if (overdue.length === 0) continue;

                    const first = overdue[0];
                    const contratoTxt = first.contrato && first.contrato !== '-' ? `Contrato ${first.contrato}` : (first.produto || 'UR');
                    const days = getUrOverdueDays(first, todayIso);

                    await dispatchScheduledPushOnce(
                        `ur_overdue_${todayIso}_${storeId}`,
                        {
                            title: `⚠️ UR Pendente há ${days}+ dias!`,
                            body: overdue.length === 1
                                ? `${contratoTxt} ainda NÃO está CONECTADO na UR Residencial. Verifique o pendente de instalação!`
                                : `${overdue.length} contratos residenciais estão pendentes há 5+ dias na UR Residencial (ex: ${contratoTxt}).`,
                            tag: `ur-5d-${todayIso}-${storeId}`,
                            url: '/',
                            targetTab: 'UR-RESIDENCIAL'
                        },
                        { storeId, roles: LEADERSHIP_ROLES }
                    );
                } catch (_) {}
            }
        } catch (err) {
            console.warn('⚠️ [CRON UR 5D] Erro ao verificar contratos UR:', err?.message || err);
        }
    }, cronOptions);

    // ------------------------------------------------------------------------
    // 3. PARCIAIS DE VENDAS (14h, 16h e 18h SP) — Espelha lembretes internos do App.jsx
    // ------------------------------------------------------------------------
    [14, 16, 18].forEach((hour) => {
        cron.schedule(`0 ${hour} * * *`, async () => {
            const dayKey = getTodayKeySP();
            console.log(`[CRON ${hour}:00 SP] Disparando alerta das ${hour}h (${dayKey}).`);

            // Lembrete de Parcial para Liderança (14h, 16h e 18h)
            try {
                await dispatchScheduledPushOnce(
                    `${dayKey}_parcial_${hour}h`,
                    {
                        title: 'Lembrete: Enviar Parcial',
                        body: `Já é hora de enviar a parcial de vendas das ${hour}h no grupo do WhatsApp da equipe.`,
                        tag: `parcial-${dayKey}-${hour}`,
                        url: '/',
                        targetTab: 'PARCIAL'
                    },
                    { roles: LEADERSHIP_ROLES }
                );
            } catch (err) {
                console.warn(`⚠️ [CRON PARCIAL ${hour}h] Erro no Web Push:`, err?.message || err);
            }

            // Alertas globais de 14h e 18h (Socket.IO + Web Push para vendedores)
            if (hour === 14) {
                io.emit('alerta-global', {
                    title: 'Atenção, Vendedor(a)! ⏰',
                    message: 'Já são 14h! Não se esqueça de sincronizar suas vendas e checar os status dos contratos.',
                    type: 'warning'
                });
                try {
                    await dispatchScheduledPushOnce(
                        `${dayKey}_vendedor_14h`,
                        {
                            title: 'Atenção, Vendedor(a)! ⏰',
                            body: 'Já são 14h! Não se esqueça de lançar suas vendas e checar os status dos contratos.',
                            tag: `wf-14h-${dayKey}`,
                            url: '/',
                            targetTab: 'VENDA'
                        },
                        { roles: ['VENDEDOR'] }
                    );
                } catch (_) {}
            }

            if (hour === 18) {
                io.emit('alerta-global', {
                    title: 'Fim do Expediente Chegando! 🌇',
                    message: 'Certifique-se de que tudo foi sincronizado com a nuvem antes de encerrar o turno.',
                    type: 'info'
                });
                try {
                    await dispatchScheduledPushOnce(
                        `${dayKey}_vendedor_18h`,
                        {
                            title: 'Fim do Expediente Chegando! 🌇',
                            body: 'Certifique-se de que todas as vendas e registros foram sincronizados antes de encerrar.',
                            tag: `wf-18h-${dayKey}`,
                            url: '/',
                            targetTab: 'VENDA'
                        },
                        { roles: ['VENDEDOR'] }
                    );
                } catch (_) {}
            }
        }, cronOptions);
    });
};
