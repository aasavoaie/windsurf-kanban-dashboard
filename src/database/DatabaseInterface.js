/**
 * Abstract Database Interface
 * Defines the contract that all database services must implement
 */
class DatabaseInterface {
    constructor(config) {
        if (this.constructor === DatabaseInterface) {
            throw new Error("DatabaseInterface is abstract and cannot be instantiated directly");
        }
        this.config = config;
        this.connected = false;
    }

    /**
     * Connect to the database
     * @returns {Promise<boolean>} - Connection success
     */
    async connect() {
        throw new Error("connect() method must be implemented");
    }

    /**
     * Disconnect from the database
     * @returns {Promise<boolean>} - Disconnection success
     */
    async disconnect() {
        throw new Error("disconnect() method must be implemented");
    }

    /**
     * Check if database is connected
     * @returns {boolean} - Connection status
     */
    isConnected() {
        return this.connected;
    }

    /**
     * Find documents in a collection
     * @param {string} collection - Collection name
     * @param {Object} query - Query object
     * @param {Object} options - Query options (limit, sort, etc.)
     * @returns {Promise<Array>} - Array of documents
     */
    async find(collection, query = {}, options = {}) {
        throw new Error("find() method must be implemented");
    }

    /**
     * Find one document
     * @param {string} collection - Collection name
     * @param {Object} query - Query object
     * @returns {Promise<Object|null>} - Document or null
     */
    async findOne(collection, query = {}) {
        throw new Error("findOne() method must be implemented");
    }

    /**
     * Find document by ID
     * @param {string} collection - Collection name
     * @param {string} id - Document ID
     * @returns {Promise<Object|null>} - Document or null
     */
    async findById(collection, id) {
        throw new Error("findById() method must be implemented");
    }

    /**
     * Insert a document
     * @param {string} collection - Collection name
     * @param {Object} document - Document to insert
     * @returns {Promise<Object>} - Inserted document
     */
    async insert(collection, document) {
        throw new Error("insert() method must be implemented");
    }

    /**
     * Insert multiple documents
     * @param {string} collection - Collection name
     * @param {Array} documents - Documents to insert
     * @returns {Promise<Array>} - Inserted documents
     */
    async insertMany(collection, documents) {
        throw new Error("insertMany() method must be implemented");
    }

    /**
     * Update a document
     * @param {string} collection - Collection name
     * @param {string} id - Document ID
     * @param {Object} updates - Update object
     * @returns {Promise<Object|null>} - Updated document or null
     */
    async update(collection, id, updates) {
        throw new Error("update() method must be implemented");
    }

    /**
     * Update multiple documents
     * @param {string} collection - Collection name
     * @param {Object} query - Query object
     * @param {Object} updates - Update object
     * @returns {Promise<Object>} - Update result
     */
    async updateMany(collection, query, updates) {
        throw new Error("updateMany() method must be implemented");
    }

    /**
     * Delete a document
     * @param {string} collection - Collection name
     * @param {string} id - Document ID
     * @returns {Promise<Object|null>} - Deleted document or null
     */
    async delete(collection, id) {
        throw new Error("delete() method must be implemented");
    }

    /**
     * Delete multiple documents
     * @param {string} collection - Collection name
     * @param {Object} query - Query object
     * @returns {Promise<Object>} - Delete result
     */
    async deleteMany(collection, query) {
        throw new Error("deleteMany() method must be implemented");
    }

    /**
     * Count documents
     * @param {string} collection - Collection name
     * @param {Object} query - Query object
     * @returns {Promise<number>} - Document count
     */
    async count(collection, query = {}) {
        throw new Error("count() method must be implemented");
    }

    /**
     * Create index for better query performance
     * @param {string} collection - Collection name
     * @param {Object|Array} index - Index specification
     * @param {Object} options - Index options
     * @returns {Promise<Object>} - Index creation result
     */
    async createIndex(collection, index, options = {}) {
        throw new Error("createIndex() method must be implemented");
    }

    /**
     * Get database statistics
     * @returns {Promise<Object>} - Database stats
     */
    async getStats() {
        throw new Error("getStats() method must be implemented");
    }

    /**
     * Execute raw query (database-specific)
     * @param {string} query - Raw query
     * @param {Array} params - Query parameters
     * @returns {Promise<any>} - Query result
     */
    async raw(query, params = []) {
        throw new Error("raw() method must be implemented");
    }

    /**
     * Start transaction
     * @returns {Promise<Object>} - Transaction object
     */
    async startTransaction() {
        throw new Error("startTransaction() method must be implemented");
    }

    /**
     * Commit transaction
     * @param {Object} transaction - Transaction object
     * @returns {Promise<boolean>} - Success status
     */
    async commitTransaction(transaction) {
        throw new Error("commitTransaction() method must be implemented");
    }

    /**
     * Rollback transaction
     * @param {Object} transaction - Transaction object
     * @returns {Promise<boolean>} - Success status
     */
    async rollbackTransaction(transaction) {
        throw new Error("rollbackTransaction() method must be implemented");
    }

    /**
     * Validate connection and configuration
     * @returns {Promise<boolean>} - Validation result
     */
    async validate() {
        throw new Error("validate() method must be implemented");
    }

    /**
     * Get database type
     * @returns {string} - Database type (mongodb, postgresql, redis, memory)
     */
    getType() {
        throw new Error("getType() method must be implemented");
    }

    /**
     * Handle database-specific errors
     * @param {Error} error - Database error
     * @returns {Error} - Standardized error
     */
    handleError(error) {
        throw new Error("handleError() method must be implemented");
    }
}

module.exports = DatabaseInterface;
