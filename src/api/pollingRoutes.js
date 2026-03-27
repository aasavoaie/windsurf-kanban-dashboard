const express = require('express');
const pollingService = require('../services/PollingService');
const eventBus = require('../core/EventBus');

const router = express.Router();

/**
 * GET /api/polling - List all polling jobs
 */
router.get('/', async (req, res) => {
    try {
        const jobs = await pollingService.listPollingJobs();
        res.json({
            success: true,
            data: jobs,
            count: jobs.length
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * POST /api/polling - Create a new polling job
 */
router.post('/', async (req, res) => {
    try {
        const job = await pollingService.createPollingJob(req.body);
        
        // Emit polling job creation event
        eventBus.emit('polling.job.created.api', job, {
            source: 'API',
            userAgent: req.get('User-Agent'),
            ip: req.ip
        });

        res.status(201).json({
            success: true,
            data: job
        });
    } catch (error) {
        const status = error.message.includes('required') || error.message.includes('Invalid') ? 400 : 500;
        res.status(status).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * POST /api/polling/:id/start - Start a polling job
 */
router.post('/:id/start', async (req, res) => {
    try {
        pollingService.startPolling(req.params.id);
        
        res.json({
            success: true,
            message: 'Polling job started'
        });
    } catch (error) {
        const status = error.message === 'Polling job not found' ? 404 : 500;
        res.status(status).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * POST /api/polling/:id/stop - Stop a polling job
 */
router.post('/:id/stop', async (req, res) => {
    try {
        pollingService.stopPolling(req.params.id);
        
        res.json({
            success: true,
            message: 'Polling job stopped'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * DELETE /api/polling/:id - Delete a polling job
 */
router.delete('/:id', async (req, res) => {
    try {
        const job = await pollingService.deletePollingJob(req.params.id);
        
        // Emit polling job deletion event
        eventBus.emit('polling.job.deleted.api', job, {
            source: 'API',
            userAgent: req.get('User-Agent'),
            ip: req.ip
        });

        res.json({
            success: true,
            data: job
        });
    } catch (error) {
        const status = error.message === 'Polling job not found' ? 404 : 500;
        res.status(status).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * GET /api/polling/stats - Get polling statistics
 */
router.get('/stats', async (req, res) => {
    try {
        const stats = pollingService.getStats();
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
 * POST /api/polling/:id/test - Test a polling job
 */
router.post('/:id/test', async (req, res) => {
    try {
        const database = require('../core/Database');
        const job = database.findById('pollingJobs', req.params.id);
        
        if (!job) {
            return res.status(404).json({
                success: false,
                error: 'Polling job not found'
            });
        }

        // Execute polling job once
        await pollingService.executePollingJob(req.params.id);
        
        res.json({
            success: true,
            message: 'Polling job test executed',
            jobId: req.params.id
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;
