const eventBus = require('../core/EventBus');
const database = require('../core/Database');

class WebhookService {
    constructor() {
        this.initializeEventListeners();
    }

    /**
     * Initialize webhook event listeners
     */
    initializeEventListeners() {
        // Listen for project events and trigger webhooks
        eventBus.on('project.created', this.handleProjectEvent.bind(this, 'created'));
        eventBus.on('project.updated', this.handleProjectEvent.bind(this, 'updated'));
        eventBus.on('project.deleted', this.handleProjectEvent.bind(this, 'deleted'));
    }

    /**
     * Register a new webhook
     */
    async registerWebhook(webhookData) {
        try {
            // Validate webhook URL
            if (!webhookData.url || !this.isValidUrl(webhookData.url)) {
                throw new Error('Valid webhook URL is required');
            }

            // Validate events
            const validEvents = ['project.created', 'project.updated', 'project.deleted'];
            const events = webhookData.events || ['project.created'];
            const invalidEvents = events.filter(event => !validEvents.includes(event));
            
            if (invalidEvents.length > 0) {
                throw new Error(`Invalid events: ${invalidEvents.join(', ')}`);
            }

            // Create webhook
            const webhook = database.insert('webhooks', {
                url: webhookData.url,
                events: events,
                secret: webhookData.secret || this.generateSecret(),
                active: webhookData.active !== false,
                description: webhookData.description || '',
                headers: webhookData.headers || {}
            });

            // Emit webhook registration event
            eventBus.emit('webhook.registered', webhook, {
                source: 'WebhookService',
                action: 'register'
            });

            return webhook;
        } catch (error) {
            eventBus.emit('webhook.register.error', { error: error.message, data: webhookData });
            throw error;
        }
    }

    /**
     * Handle project events and trigger webhooks
     */
    async handleProjectEvent(eventType, event) {
        try {
            const webhooks = database.find('webhooks', { active: true });
            const relevantWebhooks = webhooks.filter(webhook => 
                webhook.events.includes(`project.${eventType}`)
            );

            // Process webhooks asynchronously
            relevantWebhooks.forEach(webhook => {
                this.triggerWebhook(webhook, event).catch(error => {
                    console.error(`[WEBHOOK] Failed to trigger ${webhook.url}:`, error);
                    eventBus.emit('webhook.trigger.failed', { 
                        webhook, 
                        error: error.message, 
                        originalEvent: event 
                    });
                });
            });

        } catch (error) {
            console.error(`[WEBHOOK] Error handling ${eventType} event:`, error);
        }
    }

    /**
     * Trigger a webhook
     */
    async triggerWebhook(webhook, event) {
        try {
            const payload = {
                event: event.name,
                data: event.data,
                metadata: event.metadata,
                timestamp: new Date().toISOString()
            };

            const headers = {
                'Content-Type': 'application/json',
                'User-Agent': 'ProjectDashboard-Webhook/1.0',
                'X-Webhook-ID': webhook.id,
                'X-Event-Type': event.name,
                ...webhook.headers
            };

            // Add signature if secret is provided
            if (webhook.secret) {
                headers['X-Webhook-Signature'] = this.generateSignature(payload, webhook.secret);
            }

            const response = await fetch(webhook.url, {
                method: 'POST',
                headers: headers,
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            // Emit success event
            eventBus.emit('webhook.triggered', { webhook, event, response }, {
                source: 'WebhookService',
                action: 'trigger'
            });

            return await response.json();
        } catch (error) {
            // Emit error event
            eventBus.emit('webhook.trigger.error', { webhook, event, error: error.message });
            throw error;
        }
    }

    /**
     * List all webhooks
     */
    async listWebhooks() {
        try {
            const webhooks = database.find('webhooks');
            
            // Remove secrets from response for security
            return webhooks.map(webhook => ({
                ...webhook,
                secret: webhook.secret ? '***' : null
            }));
        } catch (error) {
            eventBus.emit('webhook.list.error', { error: error.message });
            throw error;
        }
    }

    /**
     * Delete a webhook
     */
    async deleteWebhook(webhookId) {
        try {
            const webhook = database.delete('webhooks', webhookId);
            if (!webhook) {
                throw new Error('Webhook not found');
            }

            eventBus.emit('webhook.deleted', webhook, {
                source: 'WebhookService',
                action: 'delete'
            });

            return webhook;
        } catch (error) {
            eventBus.emit('webhook.delete.error', { error: error.message, webhookId });
            throw error;
        }
    }

    /**
     * Validate URL format
     */
    isValidUrl(url) {
        try {
            new URL(url);
            return true;
        } catch {
            return false;
        }
    }

    /**
     * Generate webhook secret
     */
    generateSecret() {
        return require('crypto').randomBytes(32).toString('hex');
    }

    /**
     * Generate signature for webhook payload
     */
    generateSignature(payload, secret) {
        const crypto = require('crypto');
        const payloadString = JSON.stringify(payload);
        return crypto.createHmac('sha256', secret).update(payloadString).digest('hex');
    }

    /**
     * Get webhook statistics
     */
    getStats() {
        const webhooks = database.find('webhooks');
        return {
            total: webhooks.length,
            active: webhooks.filter(w => w.active).length,
            byEvent: webhooks.reduce((stats, webhook) => {
                webhook.events.forEach(event => {
                    stats[event] = (stats[event] || 0) + 1;
                });
                return stats;
            }, {})
        };
    }
}

module.exports = new WebhookService();
