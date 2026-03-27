const express = require('express');
const projectService = require('../services/ProjectService');
const eventBus = require('../core/EventBus');

const router = express.Router();

/**
 * PUT /api/tasks/:taskId/status - Update task status
 */
router.put('/:taskId/status', async (req, res) => {
    try {
        const { status } = req.body;
        
        if (!status) {
            return res.status(400).json({
                success: false,
                error: 'Status is required'
            });
        }

        const task = await projectService.updateTaskStatus(req.params.taskId, status);
        res.json({
            success: true,
            data: task
        });
    } catch (error) {
        const status = error.message === 'Task not found' ? 404 : 500;
        res.status(status).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * DELETE /api/tasks/:taskId - Delete a specific task
 */
router.delete('/:taskId', async (req, res) => {
    try {
        await projectService.deleteTask(req.params.taskId);
        res.json({
            success: true,
            message: 'Task deleted successfully'
        });
    } catch (error) {
        const status = error.message === 'Task not found' ? 404 : 500;
        res.status(status).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;
