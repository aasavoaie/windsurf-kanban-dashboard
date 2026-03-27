const express = require('express');
const projectService = require('../services/ProjectService');
const eventBus = require('../core/EventBus');

const router = express.Router();

/**
 * GET /api/projects - List all projects
 */
router.get('/', async (req, res) => {
    try {
        const filters = {
            status: req.query.status,
            search: req.query.search,
            tags: req.query.tags ? req.query.tags.split(',') : []
        };

        const projects = await projectService.listProjects(filters);
        res.json({
            success: true,
            data: projects,
            count: projects.length,
            filters
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * GET /api/projects/name/:name - Get a specific project by name
 */
router.get('/name/:name', async (req, res) => {
    try {
        const project = await projectService.getProjectByName(req.params.name);
        res.json({
            success: true,
            data: project
        });
    } catch (error) {
        const status = error.message === 'Project not found' ? 404 : 500;
        res.status(status).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * GET /api/projects/:id/tasks - Get all tasks for a project
 */
router.get('/:id/tasks', async (req, res) => {
    try {
        const tasks = await projectService.getProjectTasks(req.params.id);
        res.json({
            success: true,
            data: tasks
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * POST /api/projects/:id/tasks - Create a new task for a project
 */
router.post('/:id/tasks', async (req, res) => {
    try {
        const task = await projectService.createTask(req.params.id, req.body);
        res.status(201).json({
            success: true,
            data: task
        });
    } catch (error) {
        const status = error.message.includes('required') ? 400 : 500;
        res.status(status).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * GET /api/projects/:id/stats - Get task statistics for a project
 */
router.get('/:id/stats', async (req, res) => {
    try {
        const stats = projectService.getTaskStatistics(req.params.id);
        res.json({
            success: true,
            data: stats
        });
    } catch (error) {
        const status = error.message === 'Project not found' ? 404 : 500;
        res.status(status).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * GET /api/projects/:id - Get a specific project
 */
router.get('/:id', async (req, res) => {
    try {
        const project = await projectService.getProject(req.params.id);
        res.json({
            success: true,
            data: project
        });
    } catch (error) {
        const status = error.message === 'Project not found' ? 404 : 500;
        res.status(status).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * POST /api/projects - Create a new project
 */
router.post('/', async (req, res) => {
    try {
        const project = await projectService.createProject(req.body);
        
        // Emit project creation event for async processing
        eventBus.emit('project.created.api', project, {
            source: 'API',
            userAgent: req.get('User-Agent'),
            ip: req.ip
        });

        res.status(201).json({
            success: true,
            data: project
        });
    } catch (error) {
        const status = error.message.includes('required') ? 400 : 500;
        res.status(status).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * PUT /api/projects/:id - Update a project
 */
router.put('/:id', async (req, res) => {
    try {
        const project = await projectService.updateProject(req.params.id, req.body);
        
        // Emit project update event for async processing
        eventBus.emit('project.updated.api', project, {
            source: 'API',
            userAgent: req.get('User-Agent'),
            ip: req.ip
        });

        res.json({
            success: true,
            data: project
        });
    } catch (error) {
        const status = error.message === 'Project not found' ? 404 : 
                      error.message.includes('required') ? 400 : 500;
        res.status(status).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * DELETE /api/projects/:id - Delete a project
 */
router.delete('/:id', async (req, res) => {
    try {
        const project = await projectService.deleteProject(req.params.id);
        
        // Emit project deletion event for async processing
        eventBus.emit('project.deleted.api', project, {
            source: 'API',
            userAgent: req.get('User-Agent'),
            ip: req.ip
        });

        res.json({
            success: true,
            data: project
        });
    } catch (error) {
        const status = error.message === 'Project not found' ? 404 : 500;
        res.status(status).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * GET /api/projects/:id/stats - Get project statistics
 */
router.get('/:id/stats', async (req, res) => {
    try {
        const project = await projectService.getProject(req.params.id);
        
        // Calculate project-specific statistics
        const stats = {
            project: {
                id: project.id,
                name: project.name,
                createdAt: project.createdAt,
                updatedAt: project.updatedAt,
                age: Math.floor((Date.now() - new Date(project.createdAt)) / (1000 * 60 * 60 * 24)) // days
            },
            events: eventBus.getEventHistory(`project.${project.id}`, 10)
        };

        res.json({
            success: true,
            data: stats
        });
    } catch (error) {
        const status = error.message === 'Project not found' ? 404 : 500;
        res.status(status).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * POST /api/projects/:id/duplicate - Duplicate a project
 */
router.post('/:id/duplicate', async (req, res) => {
    try {
        const originalProject = await projectService.getProject(req.params.id);
        
        // Create duplicate with modified name
        const duplicateData = {
            name: `${originalProject.name} (Copy)`,
            description: originalProject.description,
            tags: [...originalProject.tags],
            metadata: {
                ...originalProject.metadata,
                duplicatedFrom: originalProject.id,
                duplicatedAt: new Date().toISOString()
            }
        };

        const duplicate = await projectService.createProject(duplicateData);
        
        // Emit duplication event
        eventBus.emit('project.duplicated', { original: originalProject, duplicate }, {
            source: 'API',
            userAgent: req.get('User-Agent'),
            ip: req.ip
        });

        res.status(201).json({
            success: true,
            data: duplicate
        });
    } catch (error) {
        const status = error.message === 'Project not found' ? 404 : 500;
        res.status(status).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;
