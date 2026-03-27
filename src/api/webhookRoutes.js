const express = require('express');
const webhookService = require('../services/WebhookService');
const eventBus = require('../core/EventBus');

const router = express.Router();

/**
 * GET /api/webhooks - List all webhooks
 */
router.get('/', async (req, res) => {
    try {
        const webhooks = await webhookService.listWebhooks();
        res.json({
            success: true,
            data: webhooks,
            count: webhooks.length
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * POST /api/webhooks - Create a new webhook
 */
router.post('/', async (req, res) => {
    try {
        const webhook = await webhookService.registerWebhook(req.body);
        
        // Emit webhook creation event
        eventBus.emit('webhook.created.api', webhook, {
            source: 'API',
            userAgent: req.get('User-Agent'),
            ip: req.ip
        });

        res.status(201).json({
            success: true,
            data: webhook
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
 * DELETE /api/webhooks/:id - Delete a webhook
 */
router.delete('/:id', async (req, res) => {
    try {
        const webhook = await webhookService.deleteWebhook(req.params.id);
        
        // Emit webhook deletion event
        eventBus.emit('webhook.deleted.api', webhook, {
            source: 'API',
            userAgent: req.get('User-Agent'),
            ip: req.ip
        });

        res.json({
            success: true,
            data: webhook
        });
    } catch (error) {
        const status = error.message === 'Webhook not found' ? 404 : 500;
        res.status(status).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * GET /api/webhooks/stats - Get webhook statistics
 */
router.get('/stats', async (req, res) => {
    try {
        const stats = webhookService.getStats();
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
 * POST /api/webhooks/:id/test - Test a webhook
 */
router.post('/:id/test', async (req, res) => {
    try {
        const webhooks = require('../core/Database').find('webhooks');
        const webhook = webhooks.find(w => w.id === req.params.id);
        
        if (!webhook) {
            return res.status(404).json({
                success: false,
                error: 'Webhook not found'
            });
        }

        // Create test event
        const testEvent = {
            name: 'webhook.test',
            data: {
                test: true,
                timestamp: new Date().toISOString(),
                message: 'This is a test webhook event'
            },
            metadata: {
                timestamp: new Date().toISOString(),
                id: `test_${Date.now()}`,
                test: true
            }
        };

        // Trigger webhook
        const result = await webhookService.triggerWebhook(webhook, testEvent);
        
        res.json({
            success: true,
            data: {
                webhook: webhook.url,
                testEvent: testEvent.name,
                result,
                timestamp: new Date().toISOString()
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;
