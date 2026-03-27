const eventBus = require('../core/EventBus');
const database = require('../core/Database');

class ProjectService {
    constructor() {
        this.initializeEventListeners();
    }

    /**
     * Initialize service event listeners
     */
    initializeEventListeners() {
        // Listen for external project events
        eventBus.on('project.create.request', this.handleCreateRequest.bind(this));
        eventBus.on('project.update.request', this.handleUpdateRequest.bind(this));
        eventBus.on('project.delete.request', this.handleDeleteRequest.bind(this));
        eventBus.on('project.get.request', this.handleGetRequest.bind(this));
        eventBus.on('project.list.request', this.handleListRequest.bind(this));
    }

    /**
     * Create a new project
     */
    async createProject(projectData) {
        try {
            // Validate input
            if (!projectData.name || projectData.name.trim() === '') {
                throw new Error('Project name is required');
            }

            // Check for duplicate names
            const existingProject = database.find('projects', { name: projectData.name.trim() });
            if (existingProject.length > 0) {
                throw new Error('Project with this name already exists');
            }

            // Create project
            const project = database.insert('projects', {
                name: projectData.name.trim(),
                description: projectData.description?.trim() || 'No description provided',
                status: 'active',
                tags: projectData.tags || [],
                metadata: projectData.metadata || {}
            });

            // Emit success event
            eventBus.emit('project.created', project, {
                source: 'ProjectService',
                action: 'create'
            });

            return project;
        } catch (error) {
            // Emit error event
            eventBus.emit('project.create.error', { error: error.message, data: projectData });
            throw error;
        }
    }

    /**
     * Update a project
     */
    async updateProject(projectId, updateData) {
        try {
            // Validate project exists
            const existingProject = database.findById('projects', projectId);
            if (!existingProject) {
                throw new Error('Project not found');
            }

            // Validate input
            if (updateData.name && updateData.name.trim() === '') {
                throw new Error('Project name cannot be empty');
            }

            // Prepare update data
            const updates = {
                ...updateData,
                name: updateData.name?.trim() || existingProject.name,
                description: updateData.description?.trim() || existingProject.description,
                updatedAt: new Date().toISOString()
            };

            // Update project
            const updatedProject = database.update('projects', projectId, updates);

            // Emit success event
            eventBus.emit('project.updated', updatedProject, {
                source: 'ProjectService',
                action: 'update',
                previousData: existingProject
            });

            return updatedProject;
        } catch (error) {
            // Emit error event
            eventBus.emit('project.update.error', { error: error.message, projectId, data: updateData });
            throw error;
        }
    }

    /**
     * Delete a project
     */
    async deleteProject(projectId) {
        try {
            // Validate project exists
            const existingProject = database.findById('projects', projectId);
            if (!existingProject) {
                throw new Error('Project not found');
            }

            // Delete project
            const deletedProject = database.delete('projects', projectId);

            // Emit success event
            eventBus.emit('project.deleted', deletedProject, {
                source: 'ProjectService',
                action: 'delete'
            });

            return deletedProject;
        } catch (error) {
            // Emit error event
            eventBus.emit('project.delete.error', { error: error.message, projectId });
            throw error;
        }
    }

    /**
     * Get a single project
     */
    async getProject(projectId) {
        try {
            const project = database.findById('projects', projectId);
            if (!project) {
                throw new Error('Project not found');
            }

            // Emit access event for analytics
            eventBus.emit('project.accessed', project, {
                source: 'ProjectService',
                action: 'get'
            });

            return project;
        } catch (error) {
            eventBus.emit('project.get.error', { error: error.message, projectId });
            throw error;
        }
    }

    /**
     * Get a single project by name
     */
    async getProjectByName(projectName) {
        try {
            const project = database.find('projects', { name: projectName });
            if (!project || project.length === 0) {
                throw new Error('Project not found');
            }

            // Emit access event for analytics
            eventBus.emit('project.accessed', project[0], {
                source: 'ProjectService',
                action: 'getByName'
            });

            return project[0];
        } catch (error) {
            eventBus.emit('project.get.error', { error: error.message, projectName });
            throw error;
        }
    }

    /**
     * Get all tasks for a project
     */
    async getProjectTasks(projectId) {
        try {
            // First verify project exists
            const project = await this.getProject(projectId);
            
            // Get tasks for this project
            const tasks = database.find('tasks', { projectId });
            
            // Emit access event for analytics
            eventBus.emit('project.tasks.accessed', tasks, {
                source: 'ProjectService',
                action: 'getTasks',
                projectId
            });

            return tasks;
        } catch (error) {
            eventBus.emit('project.tasks.error', { error: error.message, projectId });
            throw error;
        }
    }

    /**
     * Create a new task for a project
     */
    async createTask(projectId, taskData) {
        try {
            // Validate input
            if (!taskData.title || taskData.title.trim() === '') {
                throw new Error('Task title is required');
            }

            // Verify project exists
            await this.getProject(projectId);

            // Create task
            const task = database.insert('tasks', {
                projectId,
                title: taskData.title.trim(),
                description: taskData.description?.trim() || '',
                status: taskData.status || 'OPEN',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            });

            // Emit success event
            eventBus.emit('project.task.created', task, {
                source: 'ProjectService',
                action: 'createTask',
                projectId
            });

            return task;
        } catch (error) {
            eventBus.emit('project.task.create.error', { error: error.message, projectId });
            throw error;
        }
    }

    /**
     * Get task statistics for a project
     */
    getTaskStatistics(projectId) {
        try {
            const tasks = database.findMany('tasks', 'projectId', projectId);
            
            if (tasks.length === 0) {
                return {
                    total: 0,
                    inProgress: 0,
                    done: 0,
                    inProgressPercentage: 0,
                    donePercentage: 0
                };
            }

            const inProgressCount = tasks.filter(task => task.status === 'IN_PROGRESS').length;
            const doneCount = tasks.filter(task => task.status === 'DONE').length;

            return {
                total: tasks.length,
                inProgress: inProgressCount,
                done: doneCount,
                inProgressPercentage: Math.round((inProgressCount / tasks.length) * 100),
                donePercentage: Math.round((doneCount / tasks.length) * 100)
            };
        } catch (error) {
            eventBus.emit('project.task.stats.error', { error: error.message, projectId });
            throw error;
        }
    }

    /**
     * Update task status
     */
    async updateTaskStatus(taskId, newStatus) {
        try {
            const task = database.findById('tasks', taskId);
            if (!task) {
                throw new Error('Task not found');
            }

            // Validate status
            const validStatuses = ['OPEN', 'TODO', 'IN_PROGRESS', 'DONE'];
            if (!validStatuses.includes(newStatus)) {
                throw new Error('Invalid status');
            }

            // Update task
            const updatedTask = database.update('tasks', taskId, {
                status: newStatus,
                updatedAt: new Date().toISOString()
            });

            // Emit success event
            eventBus.emit('project.task.status.updated', updatedTask, {
                source: 'ProjectService',
                action: 'updateTaskStatus',
                previousStatus: task.status,
                newStatus
            });

            return updatedTask;
        } catch (error) {
            eventBus.emit('project.task.update.error', { error: error.message, taskId });
            throw error;
        }
    }

    /**
     * Delete a task
     */
    async deleteTask(taskId) {
        try {
            const task = database.findById('tasks', taskId);
            if (!task) {
                throw new Error('Task not found');
            }

            database.delete('tasks', taskId);

            // Emit success event
            eventBus.emit('project.task.deleted', task, {
                source: 'ProjectService',
                action: 'deleteTask',
                projectId: task.projectId
            });

            return true;
        } catch (error) {
            eventBus.emit('project.task.delete.error', { error: error.message, taskId });
            throw error;
        }
    }

    /**
     * List all projects with optional filtering
     */
    async listProjects(filters = {}) {
        try {
            let projects = database.find('projects');

            // Apply filters
            if (filters.status) {
                projects = projects.filter(p => p.status === filters.status);
            }

            if (filters.tags && filters.tags.length > 0) {
                projects = projects.filter(p => 
                    filters.tags.some(tag => p.tags.includes(tag))
                );
            }

            if (filters.search) {
                const searchTerm = filters.search.toLowerCase();
                projects = projects.filter(p => 
                    p.name.toLowerCase().includes(searchTerm) ||
                    p.description.toLowerCase().includes(searchTerm)
                );
            }

            // Sort by creation date (newest first)
            projects.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

            // Emit list event for analytics
            eventBus.emit('project.listed', { projects, filters }, {
                source: 'ProjectService',
                action: 'list'
            });

            return projects;
        } catch (error) {
            eventBus.emit('project.list.error', { error: error.message, filters });
            throw error;
        }
    }

    /**
     * Event handlers for async processing
     */
    async handleCreateRequest(event) {
        try {
            const project = await this.createProject(event.data);
            eventBus.emit('project.create.completed', project);
        } catch (error) {
            eventBus.emit('project.create.failed', { error: error.message, originalEvent: event });
        }
    }

    async handleUpdateRequest(event) {
        try {
            const { projectId, updateData } = event.data;
            const project = await this.updateProject(projectId, updateData);
            eventBus.emit('project.update.completed', project);
        } catch (error) {
            eventBus.emit('project.update.failed', { error: error.message, originalEvent: event });
        }
    }

    async handleDeleteRequest(event) {
        try {
            const project = await this.deleteProject(event.data.projectId);
            eventBus.emit('project.delete.completed', project);
        } catch (error) {
            eventBus.emit('project.delete.failed', { error: error.message, originalEvent: event });
        }
    }

    async handleGetRequest(event) {
        try {
            const project = await this.getProject(event.data.projectId);
            eventBus.emit('project.get.completed', project);
        } catch (error) {
            eventBus.emit('project.get.failed', { error: error.message, originalEvent: event });
        }
    }

    async handleListRequest(event) {
        try {
            const projects = await this.listProjects(event.data.filters || {});
            eventBus.emit('project.list.completed', projects);
        } catch (error) {
            eventBus.emit('project.list.failed', { error: error.message, originalEvent: event });
        }
    }

    /**
     * Get project statistics
     */
    getStats() {
        const projects = database.find('projects');
        const stats = {
            total: projects.length,
            active: projects.filter(p => p.status === 'active').length,
            byStatus: {},
            byTags: {}
        };

        projects.forEach(project => {
            // Count by status
            stats.byStatus[project.status] = (stats.byStatus[project.status] || 0) + 1;
            
            // Count by tags
            project.tags.forEach(tag => {
                stats.byTags[tag] = (stats.byTags[tag] || 0) + 1;
            });
        });

        return stats;
    }
}

module.exports = new ProjectService();
