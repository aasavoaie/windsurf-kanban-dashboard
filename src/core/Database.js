const eventBus = require('./EventBus');

class Database {
    constructor() {
        this.collections = {
            projects: [],
            tasks: [],
            users: [],
            userProjects: [],
            webhooks: []
        };
        this.initializeEventListeners();
        this.initializeMockData();
    }

    /**
     * Initialize event listeners for database operations
     */
    initializeEventListeners() {
        // Listen for project events
        eventBus.on('project.created', this.handleProjectCreated.bind(this));
        eventBus.on('project.updated', this.handleProjectUpdated.bind(this));
        eventBus.on('project.deleted', this.handleProjectDeleted.bind(this));
    }

    /**
     * Generic find method
     */
    find(collection, query = {}) {
        const items = this.collections[collection] || [];
        
        if (Object.keys(query).length === 0) {
            return [...items];
        }

        return items.filter(item => {
            return Object.keys(query).every(key => {
                if (key.includes('.')) {
                    // Handle nested properties
                    const keys = key.split('.');
                    let value = item;
                    for (const k of keys) {
                        value = value?.[k];
                    }
                    return value === query[key];
                }
                return item[key] === query[key];
            });
        });
    }

    /**
     * Find many items by field value
     */
    findMany(collection, field, value) {
        const items = this.collections[collection] || [];
        return items.filter(item => item[field] === value);
    }

    /**
     * Find by ID
     */
    findById(collection, id) {
        const items = this.collections[collection] || [];
        return items.find(item => item.id === id);
    }

    /**
     * Insert new document
     */
    insert(collection, document) {
        if (!this.collections[collection]) {
            this.collections[collection] = [];
        }

        const newDocument = {
            id: this.generateId(),
            createdAt: new Date().toISOString(),
            ...document
        };

        this.collections[collection].push(newDocument);
        return newDocument;
    }

    /**
     * Update document by ID
     */
    update(collection, id, updates) {
        const items = this.collections[collection] || [];
        const index = items.findIndex(item => item.id === id);
        
        if (index === -1) {
            return null;
        }

        const updatedDocument = {
            ...items[index],
            ...updates,
            updatedAt: new Date().toISOString()
        };

        items[index] = updatedDocument;
        return updatedDocument;
    }

    /**
     * Delete document by ID
     */
    delete(collection, id) {
        const items = this.collections[collection] || [];
        const index = items.findIndex(item => item.id === id);
        
        if (index === -1) {
            return null;
        }

        const deletedDocument = items.splice(index, 1)[0];
        return deletedDocument;
    }

    /**
     * Generate unique ID
     */
    generateId() {
        return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * Event handlers
     */
    handleProjectCreated(event) {
        console.log(`[DB] Project created: ${event.data.name}`);
    }

    handleProjectUpdated(event) {
        console.log(`[DB] Project updated: ${event.data.name}`);
    }

    handleProjectDeleted(event) {
        console.log(`[DB] Project deleted: ${event.data.name}`);
    }

    /**
     * Initialize mock data for testing
     */
    initializeMockData() {
        // Check if mock project already exists
        const existingMockProject = this.collections.projects.find(p => p.name === 'Demo Project');
        
        if (!existingMockProject) {
            // Create mock project
            const mockProject = {
                id: 'demo-project-123',
                name: 'Demo Project',
                description: 'A sample project for testing the kanban board functionality. This project demonstrates task management, column reordering, and real-time statistics.',
                status: 'active',
                createdAt: new Date('2026-03-27T10:00:00.000Z').toISOString(),
                updatedAt: new Date('2026-03-27T10:00:00.000Z').toISOString(),
                tags: ['demo', 'testing', 'sample']
            };

            this.collections.projects.push(mockProject);

            // Create mock tasks for the demo project
            const mockTasks = [
                {
                    id: 'demo-task-1',
                    projectId: mockProject.id,
                    title: 'Setup project infrastructure',
                    description: 'Initialize the project structure and configure development environment',
                    status: 'DONE',
                    createdAt: new Date('2026-03-27T08:00:00.000Z').toISOString(),
                    updatedAt: new Date('2026-03-27T09:30:00.000Z').toISOString()
                },
                {
                    id: 'demo-task-2',
                    projectId: mockProject.id,
                    title: 'Design user interface mockups',
                    description: 'Create wireframes and visual designs for the main application screens',
                    status: 'DONE',
                    createdAt: new Date('2026-03-27T08:30:00.000Z').toISOString(),
                    updatedAt: new Date('2026-03-27T10:00:00.000Z').toISOString()
                },
                {
                    id: 'demo-task-3',
                    projectId: mockProject.id,
                    title: 'Implement authentication system',
                    description: 'Add user login, registration, and session management functionality',
                    status: 'IN_PROGRESS',
                    createdAt: new Date('2026-03-27T09:00:00.000Z').toISOString(),
                    updatedAt: new Date('2026-03-27T09:45:00.000Z').toISOString()
                },
                {
                    id: 'demo-task-4',
                    projectId: mockProject.id,
                    title: 'Create dashboard analytics',
                    description: 'Build charts and graphs for project statistics and user activity',
                    status: 'IN_PROGRESS',
                    createdAt: new Date('2026-03-27T09:15:00.000Z').toISOString(),
                    updatedAt: new Date('2026-03-27T09:15:00.000Z').toISOString()
                },
                {
                    id: 'demo-task-5',
                    projectId: mockProject.id,
                    title: 'Write API documentation',
                    description: 'Document all REST API endpoints with examples and usage guidelines',
                    status: 'TODO',
                    createdAt: new Date('2026-03-27T10:00:00.000Z').toISOString(),
                    updatedAt: new Date('2026-03-27T10:00:00.000Z').toISOString()
                },
                {
                    id: 'demo-task-6',
                    projectId: mockProject.id,
                    title: 'Implement real-time notifications',
                    description: 'Add WebSocket support for live updates and push notifications',
                    status: 'TODO',
                    createdAt: new Date('2026-03-27T10:15:00.000Z').toISOString(),
                    updatedAt: new Date('2026-03-27T10:15:00.000Z').toISOString()
                },
                {
                    id: 'demo-task-7',
                    projectId: mockProject.id,
                    title: 'Setup automated testing',
                    description: 'Configure unit tests, integration tests, and CI/CD pipeline',
                    status: 'OPEN',
                    createdAt: new Date('2026-03-27T10:30:00.000Z').toISOString(),
                    updatedAt: new Date('2026-03-27T10:30:00.000Z').toISOString()
                },
                {
                    id: 'demo-task-8',
                    projectId: mockProject.id,
                    title: 'Optimize database queries',
                    description: 'Review and improve database performance for better scalability',
                    status: 'OPEN',
                    createdAt: new Date('2026-03-27T10:45:00.000Z').toISOString(),
                    updatedAt: new Date('2026-03-27T10:45:00.000Z').toISOString()
                }
            ];

            this.collections.tasks.push(...mockTasks);

            // Create mock users
            const mockUsers = [
                {
                    id: 'admin-user-1',
                    username: 'admin',
                    email: 'admin@demo.com',
                    password: this.hashPasswordForDemo('admin123'),
                    role: 'admin',
                    createdAt: new Date('2026-03-27T08:00:00.000Z').toISOString(),
                    updatedAt: new Date('2026-03-27T08:00:00.000Z').toISOString()
                },
                {
                    id: 'user-user-1',
                    username: 'john_doe',
                    email: 'john@demo.com',
                    password: this.hashPasswordForDemo('user123'),
                    role: 'user',
                    createdAt: new Date('2026-03-27T08:00:00.000Z').toISOString(),
                    updatedAt: new Date('2026-03-27T08:00:00.000Z').toISOString()
                }
            ];

            this.collections.users.push(...mockUsers);

            // Create mock user-project assignments
            const mockAssignments = [
                {
                    id: 'assignment-1',
                    userId: 'user-user-1',
                    projectId: 'demo-project-123',
                    role: 'user',
                    assignedAt: new Date('2026-03-27T09:00:00.000Z').toISOString(),
                    assignedBy: 'system'
                }
            ];

            this.collections.userProjects.push(...mockAssignments);

            console.log('[DB] Mock data initialized: Demo Project with 8 tasks and 2 users created');
        } else {
            console.log('[DB] Mock project already exists, skipping initialization');
        }
    }

    /**
     * Get collection statistics
     */
    getStats() {
        return Object.keys(this.collections).reduce((stats, collection) => {
            stats[collection] = this.collections[collection].length;
            return stats;
        }, {});
    }

    /**
     * Hash password for demo purposes
     */
    hashPasswordForDemo(password) {
        return btoa(password + 'salt');
    }
}

module.exports = new Database();
