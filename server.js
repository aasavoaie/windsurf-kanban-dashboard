const express = require('express');
const cors = require('cors');
const path = require('path');

// Import modular components
const eventBus = require('./src/core/EventBus');
const database = require('./src/core/Database');

// Import API routes
const projectRoutes = require('./src/api/projectRoutes');
const taskRoutes = require('./src/api/taskRoutes');
const authRoutes = require('./src/api/authRoutes');
const webhookRoutes = require('./src/api/webhookRoutes');
const pollingRoutes = require('./src/api/pollingRoutes');
const systemRoutes = require('./src/api/systemRoutes');

// Import services (to initialize them)
const projectService = require('./src/services/ProjectService');
const webhookService = require('./src/services/WebhookService');
const pollingService = require('./src/services/PollingService');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '.')));

// API Routes
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/webhooks', webhookRoutes);
app.use('/api/polling', pollingRoutes);
app.use('/api', systemRoutes);

// Serve the project page for project routes
app.get('/:projectName', (req, res) => {
    // Don't serve project page for API routes or static files
    if (req.path.startsWith('/api') || req.path.includes('.')) {
        return res.status(404).json({ success: false, error: 'API endpoint not found' });
    }
    res.sendFile(path.join(__dirname, 'project.html'));
});

// Serve the frontend for any other routes
app.get('*', (req, res) => {
    // Don't serve frontend for API routes
    if (req.path.startsWith('/api')) {
        return res.status(404).json({ success: false, error: 'API endpoint not found' });
    }
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('[ERROR]', err.stack);
    res.status(500).json({ 
        success: false,
        error: 'Something went wrong!' 
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 Modular Project Dashboard Server running on http://localhost:${PORT}`);
    console.log(`\n📊 Available API endpoints:`);
    console.log(`  📁 Projects:`);
    console.log(`    GET    /api/projects`);
    console.log(`    POST   /api/projects`);
    console.log(`    GET    /api/projects/:id`);
    console.log(`    PUT    /api/projects/:id`);
    console.log(`    DELETE /api/projects/:id`);
    console.log(`    POST   /api/projects/:id/duplicate`);
    console.log(`    GET    /api/projects/:id/stats`);
    console.log(`\n  🪝 Webhooks:`);
    console.log(`    GET    /api/webhooks`);
    console.log(`    POST   /api/webhooks`);
    console.log(`    DELETE /api/webhooks/:id`);
    console.log(`    POST   /api/webhooks/:id/test`);
    console.log(`    GET    /api/webhooks/stats`);
    console.log(`\n  🔄 Polling:`);
    console.log(`    GET    /api/polling`);
    console.log(`    POST   /api/polling`);
    console.log(`    POST   /api/polling/:id/start`);
    console.log(`    POST   /api/polling/:id/stop`);
    console.log(`    DELETE /api/polling/:id`);
    console.log(`    POST   /api/polling/:id/test`);
    console.log(`    GET    /api/polling/stats`);
    console.log(`\n  ⚙️  System:`);
    console.log(`    GET    /api/health`);
    console.log(`    GET    /api/stats`);
    console.log(`    GET    /api/events`);
    console.log(`    POST   /api/events`);
    console.log(`    DELETE /api/events`);
    console.log(`    GET    /api/logs`);
    console.log(`\n🎯 Event-driven architecture initialized`);
    console.log(`📡 Webhook service ready`);
    console.log(`🔄 Polling service ready`);
    console.log(`💾 In-memory database active`);
});
