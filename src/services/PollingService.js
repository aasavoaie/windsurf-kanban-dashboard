const eventBus = require('../core/EventBus');
const database = require('../core/Database');

class PollingService {
    constructor() {
        this.pollingJobs = new Map();
        this.initializeEventListeners();
    }

    /**
     * Initialize polling service event listeners
     */
    initializeEventListeners() {
        eventBus.on('polling.start', this.handleStartPolling.bind(this));
        eventBus.on('polling.stop', this.handleStopPolling.bind(this));
        eventBus.on('polling.create', this.handleCreatePollingJob.bind(this));
    }

    /**
     * Create a new polling job
     */
    async createPollingJob(jobData) {
        try {
            // Validate job data
            if (!jobData.url || !this.isValidUrl(jobData.url)) {
                throw new Error('Valid polling URL is required');
            }

            if (!jobData.interval || jobData.interval < 1000) {
                throw new Error('Polling interval must be at least 1000ms');
            }

            // Create polling job
            const job = database.insert('pollingJobs', {
                name: jobData.name || `Polling Job ${Date.now()}`,
                url: jobData.url,
                interval: jobData.interval,
                method: jobData.method || 'GET',
                headers: jobData.headers || {},
                body: jobData.body || null,
                active: jobData.active !== false,
                lastRun: null,
                nextRun: new Date(Date.now() + jobData.interval).toISOString(),
                successCount: 0,
                errorCount: 0,
                metadata: jobData.metadata || {}
            });

            // Start polling if active
            if (job.active) {
                this.startPolling(job.id);
            }

            // Emit job creation event
            eventBus.emit('polling.job.created', job, {
                source: 'PollingService',
                action: 'create'
            });

            return job;
        } catch (error) {
            eventBus.emit('polling.job.create.error', { error: error.message, data: jobData });
            throw error;
        }
    }

    /**
     * Start polling for a job
     */
    startPolling(jobId) {
        try {
            const job = database.findById('pollingJobs', jobId);
            if (!job) {
                throw new Error('Polling job not found');
            }

            // Stop existing polling if running
            if (this.pollingJobs.has(jobId)) {
                this.stopPolling(jobId);
            }

            // Create polling interval
            const intervalId = setInterval(async () => {
                await this.executePollingJob(jobId);
            }, job.interval);

            this.pollingJobs.set(jobId, intervalId);

            // Update job status
            database.update('pollingJobs', jobId, {
                active: true,
                nextRun: new Date(Date.now() + job.interval).toISOString()
            });

            // Emit start event
            eventBus.emit('polling.started', { jobId, interval: job.interval }, {
                source: 'PollingService',
                action: 'start'
            });

            console.log(`[POLLING] Started polling job: ${job.name} (${job.interval}ms)`);
        } catch (error) {
            eventBus.emit('polling.start.error', { error: error.message, jobId });
            throw error;
        }
    }

    /**
     * Stop polling for a job
     */
    stopPolling(jobId) {
        try {
            const intervalId = this.pollingJobs.get(jobId);
            if (intervalId) {
                clearInterval(intervalId);
                this.pollingJobs.delete(jobId);

                // Update job status
                database.update('pollingJobs', jobId, {
                    active: false,
                    nextRun: null
                });

                // Emit stop event
                eventBus.emit('polling.stopped', { jobId }, {
                    source: 'PollingService',
                    action: 'stop'
                });

                console.log(`[POLLING] Stopped polling job: ${jobId}`);
            }
        } catch (error) {
            eventBus.emit('polling.stop.error', { error: error.message, jobId });
            throw error;
        }
    }

    /**
     * Execute a single polling job
     */
    async executePollingJob(jobId) {
        try {
            const job = database.findById('pollingJobs', jobId);
            if (!job || !job.active) {
                this.stopPolling(jobId);
                return;
            }

            const startTime = Date.now();
            
            // Make HTTP request
            const response = await fetch(job.url, {
                method: job.method,
                headers: {
                    'User-Agent': 'ProjectDashboard-Polling/1.0',
                    ...job.headers
                },
                body: job.body
            });

            const responseTime = Date.now() - startTime;
            let responseData;

            try {
                responseData = await response.json();
            } catch {
                responseData = await response.text();
            }

            const success = response.ok;

            // Update job statistics
            const updates = {
                lastRun: new Date().toISOString(),
                nextRun: new Date(Date.now() + job.interval).toISOString(),
                responseTime,
                successCount: success ? job.successCount + 1 : job.successCount,
                errorCount: success ? job.errorCount : job.errorCount + 1
            };

            database.update('pollingJobs', jobId, updates);

            // Emit polling result event
            eventBus.emit('polling.job.executed', {
                jobId,
                success,
                response: {
                    status: response.status,
                    statusText: response.statusText,
                    data: responseData,
                    responseTime
                }
            }, {
                source: 'PollingService',
                action: 'execute'
            });

            // Process response data if it contains project information
            if (success && responseData && typeof responseData === 'object') {
                await this.processPollingData(jobId, responseData);
            }

        } catch (error) {
            // Update error count
            const job = database.findById('pollingJobs', jobId);
            database.update('pollingJobs', jobId, {
                lastRun: new Date().toISOString(),
                nextRun: new Date(Date.now() + job.interval).toISOString(),
                errorCount: job.errorCount + 1
            });

            // Emit error event
            eventBus.emit('polling.job.error', { jobId, error: error.message }, {
                source: 'PollingService',
                action: 'error'
            });

            console.error(`[POLLING] Error executing job ${jobId}:`, error.message);
        }
    }

    /**
     * Process polling data and create projects if needed
     */
    async processPollingData(jobId, data) {
        try {
            // Look for project data in various formats
            const projects = this.extractProjects(data);
            
            if (projects.length > 0) {
                for (const projectData of projects) {
                    // Emit project creation request
                    eventBus.emit('project.create.request', projectData, {
                        source: 'PollingService',
                        jobId,
                        pollingData: true
                    });
                }

                eventBus.emit('polling.data.processed', { jobId, projectsFound: projects.length }, {
                    source: 'PollingService',
                    action: 'process'
                });
            }
        } catch (error) {
            eventBus.emit('polling.data.process.error', { jobId, error: error.message });
        }
    }

    /**
     * Extract project data from polling response
     */
    extractProjects(data) {
        const projects = [];

        // Handle different data formats
        if (Array.isArray(data)) {
            // Array of projects
            data.forEach(item => {
                if (this.isValidProjectData(item)) {
                    projects.push(this.normalizeProjectData(item));
                }
            });
        } else if (data.projects && Array.isArray(data.projects)) {
            // Object with projects array
            data.projects.forEach(item => {
                if (this.isValidProjectData(item)) {
                    projects.push(this.normalizeProjectData(item));
                }
            });
        } else if (this.isValidProjectData(data)) {
            // Single project
            projects.push(this.normalizeProjectData(data));
        }

        return projects;
    }

    /**
     * Check if data represents a valid project
     */
    isValidProjectData(data) {
        return data && typeof data === 'object' && data.name && typeof data.name === 'string';
    }

    /**
     * Normalize project data
     */
    normalizeProjectData(data) {
        return {
            name: data.name,
            description: data.description || data.desc || 'Imported via polling',
            tags: Array.isArray(data.tags) ? data.tags : [],
            metadata: {
                ...data.metadata,
                importedAt: new Date().toISOString(),
                source: 'polling'
            }
        };
    }

    /**
     * List all polling jobs
     */
    async listPollingJobs() {
        try {
            return database.find('pollingJobs');
        } catch (error) {
            eventBus.emit('polling.list.error', { error: error.message });
            throw error;
        }
    }

    /**
     * Delete a polling job
     */
    async deletePollingJob(jobId) {
        try {
            // Stop polling first
            this.stopPolling(jobId);
            
            // Delete from database
            const job = database.delete('pollingJobs', jobId);
            if (!job) {
                throw new Error('Polling job not found');
            }

            eventBus.emit('polling.job.deleted', job, {
                source: 'PollingService',
                action: 'delete'
            });

            return job;
        } catch (error) {
            eventBus.emit('polling.job.delete.error', { error: error.message, jobId });
            throw error;
        }
    }

    /**
     * Event handlers
     */
    async handleStartPolling(event) {
        try {
            this.startPolling(event.data.jobId);
        } catch (error) {
            eventBus.emit('polling.start.failed', { error: error.message, originalEvent: event });
        }
    }

    async handleStopPolling(event) {
        try {
            this.stopPolling(event.data.jobId);
        } catch (error) {
            eventBus.emit('polling.stop.failed', { error: error.message, originalEvent: event });
        }
    }

    async handleCreatePollingJob(event) {
        try {
            const job = await this.createPollingJob(event.data);
            eventBus.emit('polling.job.create.completed', job);
        } catch (error) {
            eventBus.emit('polling.job.create.failed', { error: error.message, originalEvent: event });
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
     * Get polling statistics
     */
    getStats() {
        const jobs = database.find('pollingJobs');
        return {
            total: jobs.length,
            active: jobs.filter(j => j.active).length,
            running: this.pollingJobs.size,
            totalSuccess: jobs.reduce((sum, j) => sum + j.successCount, 0),
            totalErrors: jobs.reduce((sum, j) => sum + j.errorCount, 0)
        };
    }
}

module.exports = new PollingService();
