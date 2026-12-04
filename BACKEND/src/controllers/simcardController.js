import { queryTable, syncTable } from '../services/oracleService.js';
import { resolveCanonicalStoreId } from '../config/stores.js';

const CAN_SWITCH_STORE_ROLES = new Set(['DESENVOLVEDOR', 'ADMIN', 'ADM', 'ADMINISTRAÇÃO', 'COORDENADOR']);

// O QUE FAZ : Busca os simcards na tabela ESTOQUE E ENVIA PARA O FRONTEND ATRAVES DO SOCKET.IO
export const getSimcards = async (req, res) => {
    try {
        const reqStoreId = req.query.storeId || req.headers['x-store-id'];
        const userStoreId = req.user?.storeId;
        const userRole = String(req.user?.role || '').toUpperCase();
        
        // Cargos globais podem consultar qualquer loja; demais ficam travados na propria loja
        const targetStoreId = resolveCanonicalStoreId(
            (CAN_SWITCH_STORE_ROLES.has(userRole) && reqStoreId) ? reqStoreId : userStoreId
        );

        const simcards = await queryTable('SIMCARDS', targetStoreId);
        res.json(simcards);
    } catch (error) {
        console.error("Erro ao buscar simcards:", error);
        res.status(500).json({ error: error.message });
    }
};

// O QUE FAZ : Sincroniza os simcards na tabela SIMCARDS E ENVIA PARA O FRONTEND ATRAVES DO SOCKET.IO
export const syncSimcards = async (req, res) => {
    try {
        const { storeId: bodyStoreId, upserts, deletes } = req.body;
        const reqStoreId = bodyStoreId || req.headers['x-store-id'];
        const userStoreId = req.user?.storeId;
        const userRole = String(req.user?.role || '').toUpperCase();
        
        const targetStoreId = resolveCanonicalStoreId(
            (CAN_SWITCH_STORE_ROLES.has(userRole) && reqStoreId) ? reqStoreId : userStoreId
        );
        
        await syncTable('SIMCARDS', targetStoreId, upserts, deletes);
        
        const io = req.app.get('io');
        if (io) io.emit('simcards-atualizados', targetStoreId);
        
        res.json({ success: true, message: 'Estoque sincronizado com sucesso na Oracle!' });
    } catch (error) {
        console.error("Erro ao sincronizar estoque:", error);
        res.status(500).json({ error: error.message });
    }
};
