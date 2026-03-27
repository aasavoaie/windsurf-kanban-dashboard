const express = require('express');
const eventBus = require('../core/EventBus');
const database = require('../core/Database');
const projectService = require('../services/ProjectService');
const webhookService = require('../services/WebhookService');
const pollingService = require('../services/PollingService');

const router = express.Router();

/**
 * GET /api/health - Health check endpoint
 */
router.get('/health', (req, res) => {
    res.json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        version: process.version
    });
});

/**
 * GET /api/stats - System statistics
 */
router.get('/stats', (req, res) => {
    try {
        const stats = {
            database: database.getStats(),
            projects: projectService.getStats(),
            webhooks: webhookService.getStats(),
            polling: pollingService.getStats(),
            events: eventBus.getStats(),
            system: {
                uptime: process.uptime(),
                memory: process.memoryUsage(),
                timestamp: new Date().toISOString()
            }
        };

        res.json({
            success: true,
            data: stats
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * GET /api/events - Get event history
 */
router.get('/events', (req, res) => {
    try {
        const eventName = req.query.event;
        const limit = parseInt(req.query.limit) || 50;
        
        const events = eventBus.getEventHistory(eventName, limit);
        
        res.json({
            success: true,
            data: events,
            count: events.length,
            filters: { eventName, limit }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * POST /api/events - Emit a custom event (for testing)
 */
router.post('/events', (req, res) => {
    try {
        const { eventName, data, metadata } = req.body;
        
        if (!eventName) {
            return res.status(400).json({
                success: false,
                error: 'Event name is required'
            });
        }

        eventBus.emit(eventName, data, metadata);
        
        res.json({
            success: true,
            message: 'Event emitted successfully',
            eventName,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * DELETE /api/events - Clear event history
 */
router.delete('/events', (req, res) => {
    try {
        eventBus.clearHistory();
        
        res.json({
            success: true,
            message: 'Event history cleared'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * GET /api/logs - Get system logs (event history)
 */
router.get('/logs', (req, res) => {
    try {
        const level = req.query.level || 'all';
        const limit = parseInt(req.query.limit) || 100;
        
        // Get all events and filter by level if specified
        let events = eventBus.getEventHistory(null, limit);
        
        if (level !== 'all') {
            events = events.filter(event => {
                return event.name.includes(level.toLowerCase()) || 
                       event.metadata.level === level;
            });
        }

        res.json({
            success: true,
            data: events,
            count: events.length,
            filters: { level, limit }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;
