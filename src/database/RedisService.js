const Redis = require('redis');
const DatabaseInterface = require('./DatabaseInterface');

/**
 * Redis Database Service
 * Implements the DatabaseInterface for Redis (with JSON-like operations)
 */
class RedisService extends DatabaseInterface {
    constructor(config) {
        super(config);
        this.client = null;
        this.type = 'redis';
        this.keyPrefix = this.config.keyPrefix || 'project_dashboard:';
    }

    /**
     * Connect to Redis
     */
    async connect() {
        try {
            const config = {
                host: this.config.host || 'localhost',
                port: this.config.port || 6379,
                password: this.config.password,
                db: this.config.db || 0,
                retryDelayOnFailover: 100,
                enableReadyCheck: false,
                maxRetriesPerRequest: null,
                ...this.config.options
            };

            this.client = Redis.createClient(config);
            
            this.client.on('error', (err) => {
                console.error('[REDIS] Client error:', err);
                this.connected = false;
            });

            this.client.on('connect', () => {
                console.log('[REDIS] Client connected');
                this.connected = true;
            });

            this.client.on('ready', () => {
                console.log('[REDIS] Client ready');
            });

            await this.client.connect();
            
            // Test connection
            await this.client.ping();
            
            this.connected = true;
            console.log(`[REDIS] Connected to ${config.host}:${config.port}/${config.db}`);
            return true;
        } catch (error) {
            console.error('[REDIS] Connection failed:', error);
            throw this.handleError(error);
        }
    }

    /**
     * Disconnect from Redis
     */
    async disconnect() {
        try {
            if (this.client) {
                await this.client.quit();
                this.client = null;
                this.connected = false;
                console.log('[REDIS] Disconnected');
            }
            return true;
        } catch (error) {
            console.error('[REDIS] Disconnection failed:', error);
            throw this.handleError(error);
        }
    }

    /**
     * Find documents
     */
    async find(collection, query = {}, options = {}) {
        try {
            this.ensureConnected();
            
            const pattern = `${this.keyPrefix}${collection}:*`;
            const keys = await this.client.keys(pattern);
            
            const documents = [];
            for (const key of keys) {
                const data = await this.client.get(key);
                if (data) {
                    const document = JSON.parse(data);
                    if (this.matchesQuery(document, query)) {
                        documents.push(document);
                    }
                }
            }

            // Apply sorting
            if (options.sort) {
                documents.sort(this.createSortFunction(options.sort));
            }

            // Apply limit and skip
            const skip = options.skip || 0;
            const limit = options.limit || documents.length;
            return documents.slice(skip, skip + limit);
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Find one document
     */
    async findOne(collection, query = {}) {
        try {
            this.ensureConnected();
            
            const documents = await this.find(collection, query, { limit: 1 });
            return documents.length > 0 ? documents[0] : null;
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Find document by ID
     */
    async findById(collection, id) {
        try {
            this.ensureConnected();
            
            const key = `${this.keyPrefix}${collection}:${id}`;
            const data = await this.client.get(key);
            
            return data ? JSON.parse(data) : null;
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Insert a document
     */
    async insert(collection, document) {
        try {
            this.ensureConnected();
            
            const docToInsert = {
                ...document,
                id: document.id || this.generateId(),
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            const key = `${this.keyPrefix}${collection}:${docToInsert.id}`;
            const ttl = this.config.defaultTTL; // Optional TTL
            
            if (ttl) {
                await this.client.setEx(key, ttl, JSON.stringify(docToInsert));
            } else {
                await this.client.set(key, JSON.stringify(docToInsert));
            }

            // Add to collection index
            await this.addToCollectionIndex(collection, docToInsert.id);

            return docToInsert;
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Insert multiple documents
     */
    async insertMany(collection, documents) {
        try {
            this.ensureConnected();
            
            const results = [];
            for (const doc of documents) {
                const inserted = await this.insert(collection, doc);
                results.push(inserted);
            }
            
            return results;
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Update a document
     */
    async update(collection, id, updates) {
        try {
            this.ensureConnected();
            
            const key = `${this.keyPrefix}${collection}:${id}`;
            const data = await this.client.get(key);
            
            if (!data) return null;
            
            const document = JSON.parse(data);
            const updatedDocument = {
                ...document,
                ...updates,
                id,
                updatedAt: new Date().toISOString()
            };

            await this.client.set(key, JSON.stringify(updatedDocument));
            return updatedDocument;
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Update multiple documents
     */
    async updateMany(collection, query, updates) {
        try {
            this.ensureConnected();
            
            const documents = await this.find(collection, query);
            let modifiedCount = 0;
            
            for (const doc of documents) {
                await this.update(collection, doc.id, updates);
                modifiedCount++;
            }
            
            return {
                matchedCount: documents.length,
                modifiedCount
            };
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Delete a document
     */
    async delete(collection, id) {
        try {
            this.ensureConnected();
            
            const key = `${this.keyPrefix}${collection}:${id}`;
            const data = await this.client.get(key);
            
            if (!data) return null;
            
            const document = JSON.parse(data);
            await this.client.del(key);
            
            // Remove from collection index
            await this.removeFromCollectionIndex(collection, id);
            
            return document;
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Delete multiple documents
     */
    async deleteMany(collection, query) {
        try {
            this.ensureConnected();
            
            const documents = await this.find(collection, query);
            let deletedCount = 0;
            
            for (const doc of documents) {
                await this.delete(collection, doc.id);
                deletedCount++;
            }
            
            return {
                deletedCount
            };
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Count documents
     */
    async count(collection, query = {}) {
        try {
            this.ensureConnected();
            
            if (Object.keys(query).length === 0) {
                // Count all documents in collection
                const indexKey = `${this.keyPrefix}${collection}:index`;
                const members = await this.client.sMembers(indexKey);
                return members.length;
            }
            
            // Count matching documents
            const documents = await this.find(collection, query);
            return documents.length;
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Create index (Redis doesn't have traditional indexes)
     */
    async createIndex(collection, index, options = {}) {
        try {
            this.ensureConnected();
            
            // Redis doesn't have traditional indexes like SQL databases
            // We can create a secondary index using sorted sets or sets
            const indexKey = `${this.keyPrefix}${collection}:index:${JSON.stringify(index)}`;
            
            // For now, just return success (indexes are handled differently in Redis)
            return { indexName: indexKey };
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Get database statistics
     */
    async getStats() {
        try {
            this.ensureConnected();
            
            const info = await this.client.info('memory');
            const keyspace = await this.client.info('keyspace');
            
            // Get all collection keys
            const pattern = `${this.keyPrefix}*:index`;
            const indexKeys = await this.client.keys(pattern);
            
            const stats = {
                type: this.type,
                database: this.config.db || 0,
                collections: {},
                memory: this.parseRedisInfo(info),
                keyspace: this.parseRedisInfo(keyspace)
            };

            // Count documents in each collection
            for (const indexKey of indexKeys) {
                const collection = indexKey.replace(this.keyPrefix, '').replace(':index', '');
                const count = await this.client.sCard(indexKey);
                stats.collections[collection] = { count };
            }

            return stats;
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Execute raw Redis command
     */
    async raw(command, params = []) {
        try {
            this.ensureConnected();
            
            const result = await this.client[command.toLowerCase()](...params);
            return result;
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Start transaction (Redis uses MULTI/EXEC)
     */
    async startTransaction() {
        try {
            this.ensureConnected();
            
            const multi = this.client.multi();
            return multi;
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Commit transaction
     */
    async commitTransaction(multi) {
        try {
            const results = await multi.exec();
            return true;
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Rollback transaction (Redis doesn't have rollback, just discard)
     */
    async rollbackTransaction(multi) {
        try {
            await multi.discard();
            return true;
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Validate connection
     */
    async validate() {
        try {
            this.ensureConnected();
            await this.client.ping();
            return true;
        } catch (error) {
            return false;
        }
    }

    /**
     * Get database type
     */
    getType() {
        return this.type;
    }

    /**
     * Handle Redis-specific errors
     */
    handleError(error) {
        const standardizedError = new Error(error.message);
        standardizedError.code = error.code;
        standardizedError.name = error.name;
        
        // Add Redis-specific error handling
        if (error.code === 'ECONNREFUSED') {
            standardizedError.message = 'Connection refused';
            standardizedError.type = 'CONNECTION_ERROR';
        } else if (error.code === 'NOAUTH') {
            standardizedError.message = 'Authentication failed';
            standardizedError.type = 'AUTH_ERROR';
        } else if (error.message.includes('WRONGTYPE')) {
            standardizedError.message = 'Wrong data type operation';
            standardizedError.type = 'TYPE_ERROR';
        }
        
        return standardizedError;
    }

    /**
     * Add document to collection index
     */
    async addToCollectionIndex(collection, id) {
        try {
            const indexKey = `${this.keyPrefix}${collection}:index`;
            await this.client.sAdd(indexKey, id);
        } catch (error) {
            console.warn('[REDIS] Failed to add to index:', error.message);
        }
    }

    /**
     * Remove document from collection index
     */
    async removeFromCollectionIndex(collection, id) {
        try {
            const indexKey = `${this.keyPrefix}${collection}:index`;
            await this.client.sRem(indexKey, id);
        } catch (error) {
            console.warn('[REDIS] Failed to remove from index:', error.message);
        }
    }

    /**
     * Check if document matches query
     */
    matchesQuery(document, query) {
        for (const [key, value] of Object.entries(query)) {
            const docValue = this.getNestedValue(document, key);
            
            if (value === null || value === undefined) {
                if (docValue !== null && docValue !== undefined) {
                    return false;
                }
            } else if (typeof value === 'object' && value.$in) {
                if (!value.$in.includes(docValue)) {
                    return false;
                }
            } else if (docValue !== value) {
                return false;
            }
        }
        
        return true;
    }

    /**
     * Get nested value from object
     */
    getNestedValue(obj, path) {
        return path.split('.').reduce((current, key) => {
            return current && current[key] !== undefined ? current[key] : null;
        }, obj);
    }

    /**
     * Create sort function
     */
    createSortFunction(sort) {
        return (a, b) => {
            for (const [field, direction] of Object.entries(sort)) {
                const aValue = this.getNestedValue(a, field);
                const bValue = this.getNestedValue(b, field);
                
                if (aValue < bValue) return direction === 'asc' ? -1 : 1;
                if (aValue > bValue) return direction === 'asc' ? 1 : -1;
            }
            return 0;
        };
    }

    /**
     * Generate unique ID
     */
    generateId() {
        return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * Parse Redis INFO output
     */
    parseRedisInfo(info) {
        const lines = info.split('\r\n');
        const parsed = {};
        
        for (const line of lines) {
            if (line && !line.startsWith('#')) {
                const [key, value] = line.split(':');
                if (key && value) {
                    parsed[key] = isNaN(value) ? value : Number(value);
                }
            }
        }
        
        return parsed;
    }

    /**
     * Ensure database is connected
     */
    ensureConnected() {
        if (!this.connected || !this.client) {
            throw new Error('Database not connected');
        }
    }

    /**
     * Set TTL for a key
     */
    async setTTL(collection, id, ttl) {
        try {
            this.ensureConnected();
            
            const key = `${this.keyPrefix}${collection}:${id}`;
            await this.client.expire(key, ttl);
            return true;
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Get TTL for a key
     */
    async getTTL(collection, id) {
        try {
            this.ensureConnected();
            
            const key = `${this.keyPrefix}${collection}:${id}`;
            return await this.client.ttl(key);
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Publish message to channel (for pub/sub)
     */
    async publish(channel, message) {
        try {
            this.ensureConnected();
            
            return await this.client.publish(channel, JSON.stringify(message));
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Subscribe to channel (for pub/sub)
     */
    async subscribe(channel, callback) {
        try {
            this.ensureConnected();
            
            const subscriber = this.client.duplicate();
            await subscriber.connect();
            
            await subscriber.subscribe(channel, (message) => {
                try {
                    const parsedMessage = JSON.parse(message);
                    callback(parsedMessage);
                } catch (error) {
                    callback(message);
                }
            });
            
            return subscriber;
        } catch (error) {
            throw this.handleError(error);
        }
    }
}

module.exports = RedisService;
