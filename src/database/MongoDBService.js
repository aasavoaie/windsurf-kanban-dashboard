const { MongoClient, ObjectId } = require('mongodb');
const DatabaseInterface = require('./DatabaseInterface');

/**
 * MongoDB Database Service
 * Implements the DatabaseInterface for MongoDB
 */
class MongoDBService extends DatabaseInterface {
    constructor(config) {
        super(config);
        this.client = null;
        this.db = null;
        this.type = 'mongodb';
    }

    /**
     * Connect to MongoDB
     */
    async connect() {
        try {
            const uri = this.config.uri || `mongodb://${this.config.host || 'localhost'}:${this.config.port || 27017}`;
            const options = {
                useNewUrlParser: true,
                useUnifiedTopology: true,
                ...this.config.options
            };

            this.client = new MongoClient(uri, options);
            await this.client.connect();
            
            this.db = this.client.db(this.config.database || 'project_dashboard');
            this.connected = true;

            // Create indexes for better performance
            await this.createIndexes();

            console.log(`[MONGODB] Connected to ${uri}/${this.config.database || 'project_dashboard'}`);
            return true;
        } catch (error) {
            console.error('[MONGODB] Connection failed:', error);
            throw this.handleError(error);
        }
    }

    /**
     * Disconnect from MongoDB
     */
    async disconnect() {
        try {
            if (this.client) {
                await this.client.close();
                this.client = null;
                this.db = null;
                this.connected = false;
                console.log('[MONGODB] Disconnected');
            }
            return true;
        } catch (error) {
            console.error('[MONGODB] Disconnection failed:', error);
            throw this.handleError(error);
        }
    }

    /**
     * Find documents
     */
    async find(collection, query = {}, options = {}) {
        try {
            this.ensureConnected();
            
            const coll = this.db.collection(collection);
            let cursor = coll.find(query);

            // Apply options
            if (options.limit) cursor = cursor.limit(options.limit);
            if (options.skip) cursor = cursor.skip(options.skip);
            if (options.sort) cursor = cursor.sort(options.sort);
            if (options.projection) cursor = cursor.project(options.projection);

            const documents = await cursor.toArray();
            return this.transformDocuments(documents);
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
            
            const document = await this.db.collection(collection).findOne(query);
            return document ? this.transformDocument(document) : null;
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
            
            let query;
            try {
                query = { _id: new ObjectId(id) };
            } catch {
                // If not a valid ObjectId, try string ID
                query = { id: id };
            }

            const document = await this.db.collection(collection).findOne(query);
            return document ? this.transformDocument(document) : null;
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
                _id: new ObjectId(),
                createdAt: new Date(),
                updatedAt: new Date()
            };

            const result = await this.db.collection(collection).insertOne(docToInsert);
            return this.transformDocument(docToInsert);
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
            
            const docsToInsert = documents.map(doc => ({
                ...doc,
                _id: new ObjectId(),
                createdAt: new Date(),
                updatedAt: new Date()
            }));

            const result = await this.db.collection(collection).insertMany(docsToInsert);
            return this.transformDocuments(docsToInsert);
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
            
            let query;
            try {
                query = { _id: new ObjectId(id) };
            } catch {
                query = { id: id };
            }

            const updateDoc = {
                $set: {
                    ...updates,
                    updatedAt: new Date()
                }
            };

            const result = await this.db.collection(collection).updateOne(query, updateDoc);
            
            if (result.matchedCount === 0) return null;
            
            return await this.findById(collection, id);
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
            
            const updateDoc = {
                $set: {
                    ...updates,
                    updatedAt: new Date()
                }
            };

            const result = await this.db.collection(collection).updateMany(query, updateDoc);
            return {
                matchedCount: result.matchedCount,
                modifiedCount: result.modifiedCount,
                upsertedCount: result.upsertedCount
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
            
            let query;
            try {
                query = { _id: new ObjectId(id) };
            } catch {
                query = { id: id };
            }

            const document = await this.findOne(collection, query);
            if (!document) return null;

            await this.db.collection(collection).deleteOne(query);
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
            
            const result = await this.db.collection(collection).deleteMany(query);
            return {
                deletedCount: result.deletedCount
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
            
            return await this.db.collection(collection).countDocuments(query);
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Create index
     */
    async createIndex(collection, index, options = {}) {
        try {
            this.ensureConnected();
            
            const result = await this.db.collection(collection).createIndex(index, options);
            return { indexName: result };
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
            
            const collections = await this.db.listCollections().toArray();
            const stats = {
                type: this.type,
                database: this.config.database || 'project_dashboard',
                collections: {}
            };

            for (const collection of collections) {
                const collStats = await this.db.collection(collection.name).stats();
                stats.collections[collection.name] = {
                    count: collStats.count,
                    size: collStats.size,
                    avgObjSize: collStats.avgObjSize,
                    indexes: collStats.nindexes
                };
            }

            return stats;
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Execute raw query
     */
    async raw(query, params = []) {
        try {
            this.ensureConnected();
            
            // MongoDB doesn't use SQL, so raw queries are different
            // This is a placeholder for MongoDB-specific operations
            throw new Error('Raw queries not supported for MongoDB. Use aggregation pipeline instead.');
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Start transaction
     */
    async startTransaction() {
        try {
            this.ensureConnected();
            
            const session = this.client.startSession();
            session.startTransaction();
            return session;
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Commit transaction
     */
    async commitTransaction(session) {
        try {
            await session.commitTransaction();
            await session.endSession();
            return true;
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Rollback transaction
     */
    async rollbackTransaction(session) {
        try {
            await session.abortTransaction();
            await session.endSession();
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
            await this.db.admin().ping();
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
     * Handle MongoDB-specific errors
     */
    handleError(error) {
            const standardizedError = new Error(error.message);
            standardizedError.code = error.code;
            standardizedError.name = error.name;
            
            // Add MongoDB-specific error handling
            if (error.code === 11000) {
                standardizedError.message = 'Duplicate key error';
                standardizedError.type = 'DUPLICATE_KEY';
            } else if (error.name === 'MongoNetworkError') {
                standardizedError.message = 'Network connection error';
                standardizedError.type = 'NETWORK_ERROR';
            }
            
            return standardizedError;
        }

    /**
     * Create necessary indexes
     */
    async createIndexes() {
        try {
            // Projects collection indexes
            await this.createIndex('projects', { name: 1 }, { unique: true });
            await this.createIndex('projects', { createdAt: -1 });
            await this.createIndex('projects', { status: 1 });
            await this.createIndex('projects', { tags: 1 });

            // Events collection indexes
            await this.createIndex('events', { name: 1 });
            await this.createIndex('events', { 'metadata.timestamp': -1 });
            await this.createIndex('events', { 'metadata.id': 1 }, { unique: true });

            // Webhooks collection indexes
            await this.createIndex('webhooks', { url: 1 });
            await this.createIndex('webhooks', { active: 1 });

            // Polling jobs collection indexes
            await this.createIndex('pollingJobs', { active: 1 });
            await this.createIndex('pollingJobs', { nextRun: 1 });

            console.log('[MONGODB] Indexes created successfully');
        } catch (error) {
            console.warn('[MONGODB] Index creation warning:', error.message);
        }
    }

    /**
     * Ensure database is connected
     */
    ensureConnected() {
        if (!this.connected || !this.db) {
            throw new Error('Database not connected');
        }
    }

    /**
     * Transform MongoDB document to standard format
     */
    transformDocument(doc) {
        if (!doc) return null;
        
        const transformed = { ...doc };
        
        // Convert _id to id
        if (transformed._id) {
            transformed.id = transformed._id.toString();
            delete transformed._id;
        }
        
        return transformed;
    }

    /**
     * Transform multiple documents
     */
    transformDocuments(docs) {
        return docs.map(doc => this.transformDocument(doc));
    }
}

module.exports = MongoDBService;
