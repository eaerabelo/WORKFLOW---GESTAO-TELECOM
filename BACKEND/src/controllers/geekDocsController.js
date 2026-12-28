import { queryTable, syncTable } from '../services/oracleService.js';
import { broadcastPush } from '../services/webPushService.js';
// O QUE FAZ : Busca os documentos na tabela GEEK_DOCS
export const getGeekDocs = async (req, res) => {
    try {
        const { storeId } = req.query;
        const docs = await queryTable('GEEK_DOCS', storeId);
        res.json(docs);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
// O QUE FAZ : Sincroniza os documentos na tabela GEEK_DOCS
export const syncGeekDocs = async (req, res) => {
    try {
        const { storeId, upserts, deletes } = req.body;

        let prevIds = new Set();
        if (Array.isArray(upserts) && upserts.length > 0) {
            try {
                const prevList = await queryTable('GEEK_DOCS', storeId);
                prevList.forEach((d) => { if (d?.id !== undefined) prevIds.add(String(d.id)); });
            } catch (_) {}
        }
        
        await syncTable('GEEK_DOCS', storeId, upserts, deletes);
        
        const io = req.app.get('io');
        if (io) io.emit('geek-docs-atualizados', storeId);

        // Espelha em 2º plano (Web Push) novos materiais publicados na aba Geek
        if (Array.isArray(upserts) && upserts.length > 0) {
            const newDocs = upserts.filter((d) => d && d.id !== undefined && !prevIds.has(String(d.id)));
            if (newDocs.length > 0) {
                const firstTitle = newDocs[0].titulo || newDocs[0].nome || 'Novo Material';
                broadcastPush({
                    storeId,
                    payload: {
                        title: 'Nova Atualização Geek!',
                        body: newDocs.length > 1
                            ? `${newDocs.length} novos materiais foram publicados na aba Geek. Confira agora!`
                            : `O material "${firstTitle}" foi publicado na aba Geek. Confira agora!`,
                        tag: `geek-${newDocs[0].id}`,
                        url: '/',
                        targetTab: 'GEEK'
                    }
                }).catch(() => {});
            }
        }
        
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
