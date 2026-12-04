// JWT SECRET GERADO NA CRIPTOGRAFIA DO LOGIN - NÃO ALTERAR - ATENÇÃO!!!
import jwt from 'jsonwebtoken';
import { resolveCanonicalStoreId } from '../config/stores.js';

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
    throw new Error("FALHA CRÍTICA DE SEGURANÇA: JWT_SECRET não configurado no .env");
}

export const requireAuth = (req, res, next) => {
    // Tenta pegar o token do cookie (mais seguro) ou do cabeçalho de autorização (fallback)
    let token = req.cookies?.jwt_token;
    
    if (!token) {
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            token = authHeader.split(' ')[1];
        }
    }

    if (!token) {
        return res.status(401).json({ error: "Acesso não autorizado. Token JWT ausente." });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded; // { username, role, storeId }

        const isDeveloperMaster =
            String(decoded.role || '').trim().toUpperCase() === 'DESENVOLVEDOR' &&
            String(decoded.storeId || '').trim().toUpperCase() === 'DEFAULT';

        let effectiveStoreId = decoded.storeId;
        if (isDeveloperMaster) {
            const requestedStore =
                req.headers['x-store-id'] ||
                req.query?.storeId ||
                req.body?.storeId;
            if (requestedStore && String(requestedStore).trim().toUpperCase() !== 'DEFAULT') {
                effectiveStoreId = resolveCanonicalStoreId(requestedStore);
            }
        }

        // FORÇA isolamento Multi-Tenant (exceto troca de loja autorizada exclusivamente para DESENVOLVEDOR)
        req.query.storeId = effectiveStoreId;
        if (req.method === 'POST' || req.method === 'PUT' || req.method === 'DELETE') {
            if (!req.body || typeof req.body !== 'object') {
                req.body = {};
            }
            req.body.storeId = effectiveStoreId;
        }
        
        next();
    } catch (error) {
        return res.status(401).json({ error: "Sessão expirada ou Token inválido." });
    }
};
