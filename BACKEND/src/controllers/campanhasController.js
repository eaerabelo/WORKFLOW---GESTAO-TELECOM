import { queryTable, syncTable } from '../services/oracleService.js';
import { broadcastPush } from '../services/webPushService.js';
//O QUE FAZ : Busca as campanhas na tabela CAMPANHAS
export const getCampanhas = async (req, res) => {
    try {
        const { storeId } = req.query;
        let campanhas = await queryTable('CAMPANHAS', storeId);

        // Lógica de encerramento automático das campanhas
        const today = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }).split('/').reverse().join('-');
        let hasChanges = false;
        let upserts = [];

        campanhas = campanhas.map((camp) => {
            if (camp.status === 'ATIVA' && camp.dataFim && camp.dataFim < today) {
                camp.status = 'ENCERRADA';
                hasChanges = true;
                upserts.push(camp);
            }
            return camp;
        });

        if (hasChanges) {
            await syncTable('CAMPANHAS', storeId, upserts, []);
            const io = req.app.get('io');
            if (io) io.emit('campanhas-atualizadas', storeId);
        }

        res.json(campanhas);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
// O QUE FAZ : Sincroniza as campanhas na tabela CAMPANHAS
export const syncCampanhas = async (req, res) => {
    try {
        const { storeId, upserts, deletes } = req.body;

        let prevMap = {};
        if (Array.isArray(upserts) && upserts.length > 0) {
            try {
                const prevList = await queryTable('CAMPANHAS', storeId);
                prevList.forEach((c) => { if (c?.id !== undefined) prevMap[String(c.id)] = c; });
            } catch (_) {}
        }
        
        await syncTable('CAMPANHAS', storeId, upserts, deletes);
        
        const io = req.app.get('io');
        if (io) io.emit('campanhas-atualizadas', storeId);

        // Espelha em 2º plano (Web Push) as mesmas notificações de Nova Campanha e Ganhadores
        if (Array.isArray(upserts) && upserts.length > 0) {
            upserts.forEach((camp) => {
                if (!camp || camp.id === undefined) return;
                const prev = prevMap[String(camp.id)];
                if (!prev) {
                    broadcastPush({
                        storeId,
                        payload: {
                            title: 'Nova Campanha!',
                            body: `A campanha "${camp.titulo || 'Nova Campanha'}" foi lançada pela liderança. Confira as regras e participe!`,
                            tag: `camp-${camp.id}`,
                            url: '/',
                            targetTab: 'CAMPANHAS'
                        }
                    }).catch(() => {});
                } else if (camp.ganhadores && camp.ganhadores !== prev.ganhadores) {
                    broadcastPush({
                        storeId,
                        payload: {
                            title: 'Temos Ganhadores! 🏆',
                            body: `O resultado da campanha "${camp.titulo || 'Campanha'}" foi divulgado! Confira os vencedores.`,
                            tag: `camp-win-${camp.id}`,
                            url: '/',
                            targetTab: 'CAMPANHAS'
                        }
                    }).catch(() => {});
                }
            });
        }
        
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
