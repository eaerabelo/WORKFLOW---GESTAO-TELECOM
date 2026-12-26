import cron from 'node-cron';
import { dispatchScheduledPushOnce } from '../services/webPushService.js';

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

/**
 * Inicializa todas as rotinas automatizadas do sistema (Socket.IO + Web Push em 2º Plano)
 * Algoritmo 100% controlado pelo Backend (fuso horário oficial de São Paulo)
 * @param {import('socket.io').Server} io Instância do Socket.io para falar com o React
 */
export const initCronJobs = (io) => {
    console.log("⏰ Inicializando Rotinas Agendadas (Cron Jobs + Web Push em 2º Plano)...");

    const cronOptions = { timezone: 'America/Sao_Paulo' };

    // ------------------------------------------------------------------------
    // 1. ABERTURA DO TURNO — Todo dia às 09:30 (Horário de Brasília / SP)
    // Dispara mesmo com a janela fechada e sem o usuário ter aberto o app no dia
    // ------------------------------------------------------------------------
    cron.schedule('30 9 * * *', async () => {
        const dayKey = getTodayKeySP();
        console.log(`[CRON 09:30 SP] Disparando alerta de abertura do turno (${dayKey}).`);

        io.emit('alerta-global', {
            title: 'Bom dia, Equipe WorkFlow! ☀️',
            message: 'Confira sua Necessidade Diária e metas do dia na Visão 360° e comece o turno no ritmo!',
            type: 'info'
        });

        try {
            await dispatchScheduledPushOnce(`${dayKey}_0930`, {
                title: 'Bom dia, Equipe WorkFlow! ☀️',
                body: 'Confira sua Necessidade Diária e metas de hoje. Toque para abrir o painel da operação.',
                image: '/workflow-notif-banner.jpg',
                tag: `wf-abertura-${dayKey}`,
                url: '/',
                targetTab: 'INÍCIO'
            });
        } catch (err) {
            console.warn('⚠️ [CRON 09:30] Erro no Web Push:', err?.message || err);
        }
    }, cronOptions);

    // ------------------------------------------------------------------------
    // 2. ALERTA DAS 14h — Todo dia às 14:00 (Horário de Brasília / SP)
    // ------------------------------------------------------------------------
    cron.schedule('0 14 * * *', async () => {
        const dayKey = getTodayKeySP();
        console.log(`[CRON 14:00 SP] Disparando alerta das 14h (${dayKey}).`);

        io.emit('alerta-global', {
            title: 'Atenção, Vendedor(a)! ⏰',
            message: 'Já são 14h! Não se esqueça de lançar suas vendas e acompanhar o ritmo da sua meta.',
            type: 'warning'
        });

        try {
            await dispatchScheduledPushOnce(`${dayKey}_1400`, {
                title: 'Parcial das 14h — WorkFlow ⏰',
                body: 'Já são 14h! Atualize seus lançamentos de venda e cheque o ritmo da meta da loja.',
                image: '/workflow-notif-banner.jpg',
                tag: `wf-parcial-14h-${dayKey}`,
                url: '/',
                targetTab: 'VENDA'
            });
        } catch (err) {
            console.warn('⚠️ [CRON 14:00] Erro no Web Push:', err?.message || err);
        }
    }, cronOptions);

    // ------------------------------------------------------------------------
    // 3. ALERTA DE FECHAMENTO — Todo dia às 18:00 (Horário de Brasília / SP)
    // ------------------------------------------------------------------------
    cron.schedule('0 18 * * *', async () => {
        const dayKey = getTodayKeySP();
        console.log(`[CRON 18:00 SP] Disparando alerta de fechamento das 18h (${dayKey}).`);

        io.emit('alerta-global', {
            title: 'Fim do Expediente Chegando! 🌇',
            message: 'Certifique-se de que todas as vendas e GED° foram sincronizados antes de encerrar.',
            type: 'info'
        });

        try {
            await dispatchScheduledPushOnce(`${dayKey}_1800`, {
                title: 'Fechamento do Dia — WorkFlow 🌇',
                body: 'Confira se todas as suas vendas do dia e registros de GED° estão salvos na nuvem.',
                image: '/workflow-notif-banner.jpg',
                tag: `wf-fechamento-18h-${dayKey}`,
                url: '/',
                targetTab: 'VISÃO 360°'
            });
        } catch (err) {
            console.warn('⚠️ [CRON 18:00] Erro no Web Push:', err?.message || err);
        }
    }, cronOptions);
};
