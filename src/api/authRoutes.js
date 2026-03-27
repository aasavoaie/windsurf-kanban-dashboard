const express = require('express');
const AuthService = require('../services/AuthService');

const router = express.Router();

// Register new user
router.post('/register', async (req, res) => {
    try {
        const { username, email, password, role = 'user' } = req.body;
        
        const user = await AuthService.register({ username, email, password, role });
        
        res.status(201).json({
            success: true,
            data: user,
            message: 'User registered successfully'
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            error: error.message
        });
    }
});

// User login
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        const user = await AuthService.login(email, password);
        
        res.json({
            success: true,
            data: user,
            message: 'Login successful'
        });
    } catch (error) {
        res.status(401).json({
            success: false,
            error: error.message
        });
    }
});

// Get current user profile
router.get('/profile', async (req, res) => {
    try {
        const { userId } = req.query;
        
        const user = await AuthService.getUserById(userId);
        
        res.json({
            success: true,
            data: user
        });
    } catch (error) {
        res.status(404).json({
            success: false,
            error: error.message
        });
    }
});

// Admin: Get all users
router.get('/users', async (req, res) => {
    try {
        const users = await AuthService.getAllUsers();
        
        res.json({
            success: true,
            data: users
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Admin: Add user to project
router.post('/projects/:projectId/users', async (req, res) => {
    try {
        const { userId, role = 'user' } = req.body;
        const { projectId } = req.params;
        
        const assignment = await AuthService.addUserToProject(userId, projectId, role);
        
        res.status(201).json({
            success: true,
            data: assignment,
            message: 'User added to project successfully'
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            error: error.message
        });
    }
});

// Get user's projects
router.get('/users/:userId/projects', async (req, res) => {
    try {
        const { userId } = req.params;
        
        const projects = await AuthService.getUserProjects(userId);
        
        res.json({
            success: true,
            data: projects
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Remove user from project
router.delete('/projects/:projectId/users/:userId', async (req, res) => {
    try {
        const { projectId, userId } = req.params;
        
        await AuthService.removeUserFromProject(userId, projectId);
        
        res.json({
            success: true,
            message: 'User removed from project successfully'
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;
