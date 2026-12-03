import { resolveCanonicalStoreId } from '../config/stores.js';

// Middleware para garantir que o storeId foi enviado e normalizado para o ID canônico da loja
export const requireStoreId = (req, res, next) => {
    // Procura o storeId na URL (query), no corpo (body) ou no cabeçalho (headers) da requisição
    const rawStoreId = req.query.storeId || req.body.storeId || req.headers['x-store-id'];
    
    if (!rawStoreId) {
        return res.status(400).json({ error: "storeId é obrigatório. Requisição bloqueada pelo Middleware." });
    }
    
    const canonicalStoreId = resolveCanonicalStoreId(rawStoreId);
    req.storeId = canonicalStoreId;
    if (req.query && req.query.storeId) req.query.storeId = canonicalStoreId;
    if (req.body && req.body.storeId) req.body.storeId = canonicalStoreId;
    next();
};
