const { Pool } = require('pg');
const DatabaseInterface = require('./DatabaseInterface');

/**
 * PostgreSQL Database Service
 * Implements the DatabaseInterface for PostgreSQL
 */
class PostgreSQLService extends DatabaseInterface {
    constructor(config) {
        super(config);
        this.pool = null;
        this.type = 'postgresql';
    }

    /**
     * Connect to PostgreSQL
     */
    async connect() {
        try {
            const config = {
                host: this.config.host || 'localhost',
                port: this.config.port || 5432,
                database: this.config.database || 'project_dashboard',
                user: this.config.user || 'postgres',
                password: this.config.password || 'password',
                max: this.config.max || 20,
                idleTimeoutMillis: this.config.idleTimeoutMillis || 30000,
                connectionTimeoutMillis: this.config.connectionTimeoutMillis || 2000,
                ...this.config.options
            };

            this.pool = new Pool(config);
            
            // Test connection
            const client = await this.pool.connect();
            await client.query('SELECT NOW()');
            client.release();

            this.connected = true;

            // Create tables if they don't exist
            await this.createTables();

            console.log(`[POSTGRESQL] Connected to ${config.host}:${config.port}/${config.database}`);
            return true;
        } catch (error) {
            console.error('[POSTGRESQL] Connection failed:', error);
            throw this.handleError(error);
        }
    }

    /**
     * Disconnect from PostgreSQL
     */
    async disconnect() {
        try {
            if (this.pool) {
                await this.pool.end();
                this.pool = null;
                this.connected = false;
                console.log('[POSTGRESQL] Disconnected');
            }
            return true;
        } catch (error) {
            console.error('[POSTGRESQL] Disconnection failed:', error);
            throw this.handleError(error);
        }
    }

    /**
     * Find documents
     */
    async find(collection, query = {}, options = {}) {
        try {
            this.ensureConnected();
            
            const { sql, params } = this.buildSelectQuery(collection, query, options);
            const result = await this.pool.query(sql, params);
            
            return result.rows.map(row => this.transformRow(row, collection));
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
            
            const { sql, params } = this.buildSelectQuery(collection, query, { limit: 1 });
            const result = await this.pool.query(sql, params);
            
            return result.rows.length > 0 ? this.transformRow(result.rows[0], collection) : null;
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
            
            const sql = `SELECT * FROM ${this.escapeIdentifier(collection)} WHERE id = $1`;
            const result = await this.pool.query(sql, [id]);
            
            return result.rows.length > 0 ? this.transformRow(result.rows[0], collection) : null;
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
                created_at: new Date(),
                updated_at: new Date()
            };

            const { columns, values, placeholders } = this.buildInsertQuery(docToInsert);
            const sql = `INSERT INTO ${this.escapeIdentifier(collection)} (${columns}) VALUES (${placeholders}) RETURNING *`;
            
            const result = await this.pool.query(sql, values);
            return this.transformRow(result.rows[0], collection);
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
            
            const client = await this.pool.connect();
            
            try {
                await client.query('BEGIN');
                
                const results = [];
                for (const doc of documents) {
                    const docToInsert = {
                        ...doc,
                        created_at: new Date(),
                        updated_at: new Date()
                    };
                    
                    const { columns, values, placeholders } = this.buildInsertQuery(docToInsert);
                    const sql = `INSERT INTO ${this.escapeIdentifier(collection)} (${columns}) VALUES (${placeholders}) RETURNING *`;
                    
                    const result = await client.query(sql, values);
                    results.push(this.transformRow(result.rows[0], collection));
                }
                
                await client.query('COMMIT');
                return results;
            } catch (error) {
                await client.query('ROLLBACK');
                throw error;
            } finally {
                client.release();
            }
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
            
            const updateDoc = {
                ...updates,
                updated_at: new Date()
            };

            const { setClause, values } = this.buildUpdateQuery(updateDoc);
            const sql = `UPDATE ${this.escapeIdentifier(collection)} SET ${setClause} WHERE id = $${values.length + 1} RETURNING *`;
            
            const result = await this.pool.query(sql, [...values, id]);
            
            if (result.rows.length === 0) return null;
            
            return this.transformRow(result.rows[0], collection);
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
                ...updates,
                updated_at: new Date()
            };

            const { whereClause, whereValues } = this.buildWhereClause(query);
            const { setClause, setValues } = this.buildUpdateQuery(updateDoc);
            
            const sql = `UPDATE ${this.escapeIdentifier(collection)} SET ${setClause} WHERE ${whereClause}`;
            const values = [...setValues, ...whereValues];
            
            const result = await this.pool.query(sql, values);
            
            return {
                matchedCount: result.rowCount,
                modifiedCount: result.rowCount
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
            
            const document = await this.findById(collection, id);
            if (!document) return null;

            const sql = `DELETE FROM ${this.escapeIdentifier(collection)} WHERE id = $1 RETURNING *`;
            const result = await this.pool.query(sql, [id]);
            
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
            
            const { whereClause, values } = this.buildWhereClause(query);
            const sql = `DELETE FROM ${this.escapeIdentifier(collection)} WHERE ${whereClause}`;
            
            const result = await this.pool.query(sql, values);
            
            return {
                deletedCount: result.rowCount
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
            
            const { whereClause, values } = this.buildWhereClause(query);
            const sql = `SELECT COUNT(*) as count FROM ${this.escapeIdentifier(collection)}${whereClause ? ` WHERE ${whereClause}` : ''}`;
            
            const result = await this.pool.query(sql, values);
            return parseInt(result.rows[0].count);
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
            
            const indexName = options.name || `idx_${collection}_${Object.keys(index).join('_')}`;
            const indexColumns = Object.keys(index).map(col => `${col} ${index[col]}`).join(', ');
            const unique = options.unique ? 'UNIQUE' : '';
            
            const sql = `CREATE ${unique} INDEX IF NOT EXISTS ${indexName} ON ${this.escapeIdentifier(collection)} (${indexColumns})`;
            
            await this.pool.query(sql);
            return { indexName };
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
            
            const tablesQuery = `
                SELECT table_name, 
                       (SELECT COUNT(*) FROM information_schema.columns WHERE table_name = t.table_name) as column_count
                FROM information_schema.tables 
                WHERE table_schema = 'public'
            `;
            
            const tablesResult = await this.pool.query(tablesQuery);
            
            const stats = {
                type: this.type,
                database: this.config.database || 'project_dashboard',
                collections: {}
            };

            for (const table of tablesResult.rows) {
                const countQuery = `SELECT COUNT(*) as count FROM ${this.escapeIdentifier(table.table_name)}`;
                const countResult = await this.pool.query(countQuery);
                
                stats.collections[table.table_name] = {
                    count: parseInt(countResult.rows[0].count),
                    columns: parseInt(table.column_count)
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
            
            const result = await this.pool.query(query, params);
            return {
                rows: result.rows,
                rowCount: result.rowCount
            };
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
            
            const client = await this.pool.connect();
            await client.query('BEGIN');
            return client;
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Commit transaction
     */
    async commitTransaction(client) {
        try {
            await client.query('COMMIT');
            client.release();
            return true;
        } catch (error) {
            throw this.handleError(error);
        }
    }

    /**
     * Rollback transaction
     */
    async rollbackTransaction(client) {
        try {
            await client.query('ROLLBACK');
            client.release();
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
            await this.pool.query('SELECT 1');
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
     * Handle PostgreSQL-specific errors
     */
    handleError(error) {
        const standardizedError = new Error(error.message);
        standardizedError.code = error.code;
        standardizedError.name = error.name;
        standardizedError.severity = error.severity;
        standardizedError.detail = error.detail;
        
        // Add PostgreSQL-specific error handling
        if (error.code === '23505') {
            standardizedError.message = 'Duplicate key violation';
            standardizedError.type = 'DUPLICATE_KEY';
        } else if (error.code === '23503') {
            standardizedError.message = 'Foreign key violation';
            standardizedError.type = 'FOREIGN_KEY_VIOLATION';
        } else if (error.code === '23502') {
            standardizedError.message = 'Not null violation';
            standardizedError.type = 'NOT_NULL_VIOLATION';
        } else if (error.code === 'ECONNREFUSED') {
            standardizedError.message = 'Connection refused';
            standardizedError.type = 'CONNECTION_ERROR';
        }
        
        return standardizedError;
    }

    /**
     * Create necessary tables
     */
    async createTables() {
        try {
            // Projects table
            await this.pool.query(`
                CREATE TABLE IF NOT EXISTS projects (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    name VARCHAR(255) NOT NULL UNIQUE,
                    description TEXT,
                    status VARCHAR(50) DEFAULT 'active',
                    tags JSONB DEFAULT '[]',
                    metadata JSONB DEFAULT '{}',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            `);

            // Events table
            await this.pool.query(`
                CREATE TABLE IF NOT EXISTS events (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    name VARCHAR(255) NOT NULL,
                    data JSONB NOT NULL,
                    metadata JSONB NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            `);

            // Webhooks table
            await this.pool.query(`
                CREATE TABLE IF NOT EXISTS webhooks (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    url VARCHAR(500) NOT NULL,
                    events JSONB NOT NULL,
                    secret VARCHAR(255),
                    active BOOLEAN DEFAULT true,
                    description TEXT,
                    headers JSONB DEFAULT '{}',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            `);

            // Polling jobs table
            await this.pool.query(`
                CREATE TABLE IF NOT EXISTS polling_jobs (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    name VARCHAR(255) NOT NULL,
                    url VARCHAR(500) NOT NULL,
                    interval INTEGER NOT NULL,
                    method VARCHAR(10) DEFAULT 'GET',
                    headers JSONB DEFAULT '{}',
                    body JSONB,
                    active BOOLEAN DEFAULT false,
                    last_run TIMESTAMP,
                    next_run TIMESTAMP,
                    success_count INTEGER DEFAULT 0,
                    error_count INTEGER DEFAULT 0,
                    metadata JSONB DEFAULT '{}',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            `);

            // Create indexes
            await this.createIndex('projects', { name: 'asc' }, { unique: true });
            await this.createIndex('projects', { created_at: 'desc' });
            await this.createIndex('projects', { status: 'asc' });
            await this.createIndex('events', { name: 'asc' });
            await this.createIndex('events', { created_at: 'desc' });
            await this.createIndex('webhooks', { active: 'asc' });
            await this.createIndex('polling_jobs', { active: 'asc' });

            console.log('[POSTGRESQL] Tables and indexes created successfully');
        } catch (error) {
            console.warn('[POSTGRESQL] Table creation warning:', error.message);
        }
    }

    /**
     * Ensure database is connected
     */
    ensureConnected() {
        if (!this.connected || !this.pool) {
            throw new Error('Database not connected');
        }
    }

    /**
     * Transform PostgreSQL row to standard format
     */
    transformRow(row, collection) {
        if (!row) return null;
        
        const transformed = { ...row };
        
        // Convert snake_case to camelCase
        if (transformed.created_at) {
            transformed.createdAt = transformed.created_at;
            delete transformed.created_at;
        }
        
        if (transformed.updated_at) {
            transformed.updatedAt = transformed.updated_at;
            delete transformed.updated_at;
        }
        
        // Parse JSON fields
        if (transformed.tags && typeof transformed.tags === 'string') {
            transformed.tags = JSON.parse(transformed.tags);
        }
        
        if (transformed.metadata && typeof transformed.metadata === 'string') {
            transformed.metadata = JSON.parse(transformed.metadata);
        }
        
        if (transformed.data && typeof transformed.data === 'string') {
            transformed.data = JSON.parse(transformed.data);
        }
        
        if (transformed.events && typeof transformed.events === 'string') {
            transformed.events = JSON.parse(transformed.events);
        }
        
        if (transformed.headers && typeof transformed.headers === 'string') {
            transformed.headers = JSON.parse(transformed.headers);
        }
        
        if (transformed.body && typeof transformed.body === 'string') {
            transformed.body = JSON.parse(transformed.body);
        }
        
        return transformed;
    }

    /**
     * Build SELECT query
     */
    buildSelectQuery(collection, query, options = {}) {
        let sql = `SELECT * FROM ${this.escapeIdentifier(collection)}`;
        const params = [];
        let paramIndex = 1;

        if (Object.keys(query).length > 0) {
            const { whereClause, values } = this.buildWhereClause(query);
            sql += ` WHERE ${whereClause}`;
            params.push(...values);
            paramIndex += values.length;
        }

        if (options.orderBy) {
            sql += ` ORDER BY ${options.orderBy}`;
        }

        if (options.limit) {
            sql += ` LIMIT $${paramIndex}`;
            params.push(options.limit);
        }

        if (options.offset) {
            sql += ` OFFSET $${paramIndex}`;
            params.push(options.offset);
        }

        return { sql, params };
    }

    /**
     * Build WHERE clause
     */
    buildWhereClause(query) {
        const conditions = [];
        const values = [];
        let paramIndex = 1;

        for (const [key, value] of Object.entries(query)) {
            if (value === null || value === undefined) {
                conditions.push(`${this.escapeIdentifier(key)} IS NULL`);
            } else if (typeof value === 'object' && value.$in) {
                const placeholders = value.$in.map(() => `$${paramIndex++}`).join(', ');
                conditions.push(`${this.escapeIdentifier(key)} IN (${placeholders})`);
                values.push(...value.$in);
            } else {
                conditions.push(`${this.escapeIdentifier(key)} = $${paramIndex++}`);
                values.push(value);
            }
        }

        return {
            whereClause: conditions.join(' AND '),
            values
        };
    }

    /**
     * Build INSERT query
     */
    buildInsertQuery(document) {
        const columns = Object.keys(document).map(key => this.escapeIdentifier(key)).join(', ');
        const placeholders = Object.keys(document).map((_, index) => `$${index + 1}`).join(', ');
        const values = Object.values(document);

        return { columns, values, placeholders };
    }

    /**
     * Build UPDATE query
     */
    buildUpdateQuery(updates) {
        const setClause = [];
        const values = [];
        let paramIndex = 1;

        for (const [key, value] of Object.entries(updates)) {
            setClause.push(`${this.escapeIdentifier(key)} = $${paramIndex++}`);
            values.push(value);
        }

        return { setClause: setClause.join(', '), values };
    }

    /**
     * Escape identifier
     */
    escapeIdentifier(identifier) {
        return `"${identifier.replace(/"/g, '""')}"`;
    }
}

module.exports = PostgreSQLService;
