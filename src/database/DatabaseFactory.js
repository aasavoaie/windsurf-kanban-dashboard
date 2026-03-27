const DatabaseInterface = require('./DatabaseInterface');
const MongoDBService = require('./MongoDBService');
const PostgreSQLService = require('./PostgreSQLService');
const RedisService = require('./RedisService');

// Import the existing in-memory database for backward compatibility
const MemoryDatabase = require('../core/Database');

/**
 * Database Factory
 * Creates and manages database instances based on configuration
 */
class DatabaseFactory {
    constructor() {
        this.instances = new Map();
        this.defaultInstance = null;
    }

    /**
     * Create database instance based on configuration
     * @param {Object} config - Database configuration
     * @returns {Promise<DatabaseInterface>} - Database instance
     */
    async create(config) {
        const type = config.type || 'memory';
        const instanceKey = this.getInstanceKey(config);

        // Return existing instance if already created
        if (this.instances.has(instanceKey)) {
            return this.instances.get(instanceKey);
        }

        let instance;

        switch (type.toLowerCase()) {
            case 'mongodb':
            case 'mongo':
                instance = new MongoDBService(config);
                break;

            case 'postgresql':
            case 'postgres':
            case 'pg':
                instance = new PostgreSQLService(config);
                break;

            case 'redis':
                instance = new RedisService(config);
                break;

            case 'memory':
            case 'in-memory':
                // For memory, we return the existing singleton
                instance = MemoryDatabase;
                break;

            default:
                throw new Error(`Unsupported database type: ${type}`);
        }

        // Connect to the database (except for memory)
        if (type !== 'memory') {
            await instance.connect();
        }

        // Store instance
        this.instances.set(instanceKey, instance);

        // Set as default if it's the first one
        if (!this.defaultInstance) {
            this.defaultInstance = instance;
        }

        console.log(`[DATABASE] Created ${type} database instance`);
        return instance;
    }

    /**
     * Get default database instance
     * @returns {DatabaseInterface|null} - Default instance
     */
    getDefault() {
        return this.defaultInstance;
    }

    /**
     * Get specific database instance
     * @param {Object} config - Database configuration
     * @returns {DatabaseInterface|null} - Database instance
     */
    get(config) {
        const instanceKey = this.getInstanceKey(config);
        return this.instances.get(instanceKey) || null;
    }

    /**
     * Create multiple database instances
     * @param {Array} configs - Array of database configurations
     * @returns {Promise<Map>} - Map of database instances
     */
    async createMultiple(configs) {
        const instances = new Map();

        for (const config of configs) {
            const instance = await this.create(config);
            const name = config.name || config.type;
            instances.set(name, instance);
        }

        return instances;
    }

    /**
     * Create hybrid database setup (multiple databases for different purposes)
     * @param {Object} config - Hybrid configuration
     * @returns {Promise<Object>} - Hybrid database setup
     */
    async createHybrid(config) {
        const setup = {
            primary: null,
            cache: null,
            events: null,
            analytics: null
        };

        // Primary database (usually MongoDB or PostgreSQL)
        if (config.primary) {
            setup.primary = await this.create({
                ...config.primary,
                name: 'primary'
            });
        }

        // Cache database (usually Redis)
        if (config.cache) {
            setup.cache = await this.create({
                ...config.cache,
                name: 'cache'
            });
        }

        // Events database (could be separate for event sourcing)
        if (config.events) {
            setup.events = await this.create({
                ...config.events,
                name: 'events'
            });
        }

        // Analytics database (for reporting and analytics)
        if (config.analytics) {
            setup.analytics = await this.create({
                ...config.analytics,
                name: 'analytics'
            });
        }

        console.log('[DATABASE] Hybrid database setup created');
        return setup;
    }

    /**
     * Disconnect all database instances
     * @returns {Promise<boolean>} - Success status
     */
    async disconnectAll() {
        const disconnections = [];

        for (const [key, instance] of this.instances) {
            if (instance && instance.disconnect && typeof instance.disconnect === 'function') {
                disconnections.push(instance.disconnect());
            }
        }

        await Promise.all(disconnections);
        this.instances.clear();
        this.defaultInstance = null;

        console.log('[DATABASE] All database instances disconnected');
        return true;
    }

    /**
     * Get database statistics for all instances
     * @returns {Promise<Object>} - Statistics for all instances
     */
    async getAllStats() {
        const stats = {
            instances: {},
            total: this.instances.size
        };

        for (const [key, instance] of this.instances) {
            try {
                if (instance && instance.getStats && typeof instance.getStats === 'function') {
                    stats.instances[key] = await instance.getStats();
                }
            } catch (error) {
                stats.instances[key] = {
                    error: error.message,
                    connected: instance.isConnected ? instance.isConnected() : false
                };
            }
        }

        return stats;
    }

    /**
     * Validate all database connections
     * @returns {Promise<Object>} - Validation results
     */
    async validateAll() {
        const results = {
            valid: true,
            instances: {}
        };

        for (const [key, instance] of this.instances) {
            try {
                if (instance && instance.validate && typeof instance.validate === 'function') {
                    const isValid = await instance.validate();
                    results.instances[key] = {
                        valid: isValid,
                        type: instance.getType ? instance.getType() : 'unknown'
                    };
                    
                    if (!isValid) {
                        results.valid = false;
                    }
                } else {
                    results.instances[key] = {
                        valid: true, // Assume valid if no validation method
                        type: instance.getType ? instance.getType() : 'unknown'
                    };
                }
            } catch (error) {
                results.instances[key] = {
                    valid: false,
                    error: error.message,
                    type: instance.getType ? instance.getType() : 'unknown'
                };
                results.valid = false;
            }
        }

        return results;
    }

    /**
     * Get instance key for caching
     * @param {Object} config - Database configuration
     * @returns {string} - Instance key
     */
    getInstanceKey(config) {
        const { type, host, port, database, db } = config;
        
        if (type === 'memory') {
            return 'memory';
        }

        const keyParts = [
            type,
            host || 'localhost',
            port || this.getDefaultPort(type),
            database || db || 'default'
        ];

        return keyParts.join(':');
    }

    /**
     * Get default port for database type
     * @param {string} type - Database type
     * @returns {number} - Default port
     */
    getDefaultPort(type) {
        const defaults = {
            mongodb: 27017,
            mongo: 27017,
            postgresql: 5432,
            postgres: 5432,
            pg: 5432,
            redis: 6379
        };

        return defaults[type.toLowerCase()] || 0;
    }

    /**
     * Get supported database types
     * @returns {Array} - Supported types
     */
    getSupportedTypes() {
        return ['mongodb', 'postgresql', 'redis', 'memory'];
    }

    /**
     * Get configuration template for database type
     * @param {string} type - Database type
     * @returns {Object} - Configuration template
     */
    getConfigTemplate(type) {
        const templates = {
            mongodb: {
                type: 'mongodb',
                host: 'localhost',
                port: 27017,
                database: 'project_dashboard',
                options: {
                    useNewUrlParser: true,
                    useUnifiedTopology: true
                }
            },
            postgresql: {
                type: 'postgresql',
                host: 'localhost',
                port: 5432,
                database: 'project_dashboard',
                user: 'postgres',
                password: 'password',
                options: {
                    max: 20,
                    idleTimeoutMillis: 30000
                }
            },
            redis: {
                type: 'redis',
                host: 'localhost',
                port: 6379,
                db: 0,
                keyPrefix: 'project_dashboard:',
                defaultTTL: 3600
            },
            memory: {
                type: 'memory'
            }
        };

        return templates[type.toLowerCase()] || null;
    }

    /**
     * Create database from environment variables
     * @returns {Promise<DatabaseInterface>} - Database instance
     */
    async createFromEnv() {
        const config = this.parseEnvConfig();
        return await this.create(config);
    }

    /**
     * Parse database configuration from environment variables
     * @returns {Object} - Database configuration
     */
    parseEnvConfig() {
        const type = process.env.DB_TYPE || process.env.DATABASE_TYPE || 'memory';

        const baseConfig = { type };

        switch (type.toLowerCase()) {
            case 'mongodb':
            case 'mongo':
                return {
                    ...baseConfig,
                    uri: process.env.MONGODB_URI,
                    host: process.env.MONGODB_HOST || 'localhost',
                    port: parseInt(process.env.MONGODB_PORT) || 27017,
                    database: process.env.MONGODB_DATABASE || 'project_dashboard'
                };

            case 'postgresql':
            case 'postgres':
            case 'pg':
                return {
                    ...baseConfig,
                    host: process.env.POSTGRES_HOST || 'localhost',
                    port: parseInt(process.env.POSTGRES_PORT) || 5432,
                    database: process.env.POSTGRES_DATABASE || 'project_dashboard',
                    user: process.env.POSTGRES_USER || 'postgres',
                    password: process.env.POSTGRES_PASSWORD || 'password'
                };

            case 'redis':
                return {
                    ...baseConfig,
                    host: process.env.REDIS_HOST || 'localhost',
                    port: parseInt(process.env.REDIS_PORT) || 6379,
                    db: parseInt(process.env.REDIS_DB) || 0,
                    password: process.env.REDIS_PASSWORD,
                    keyPrefix: process.env.REDIS_KEY_PREFIX || 'project_dashboard:'
                };

            case 'memory':
            default:
                return baseConfig;
        }
    }

    /**
     * Test database configuration
     * @param {Object} config - Database configuration
     * @returns {Promise<Object>} - Test results
     */
    async testConfig(config) {
        const results = {
            valid: false,
            error: null,
            type: config.type
        };

        try {
            const instance = await this.create(config);
            
            // Test basic operations
            const testDoc = { name: 'test', timestamp: new Date().toISOString() };
            await instance.insert('test_collection', testDoc);
            
            const found = await instance.findOne('test_collection', { name: 'test' });
            
            if (found && found.name === 'test') {
                results.valid = true;
                
                // Clean up test data
                await instance.delete('test_collection', found.id);
            } else {
                results.error = 'Basic read/write test failed';
            }

            // Disconnect test instance
            if (config.type !== 'memory') {
                await instance.disconnect();
            }

        } catch (error) {
            results.error = error.message;
        }

        return results;
    }
}

// Export singleton instance
module.exports = new DatabaseFactory();
