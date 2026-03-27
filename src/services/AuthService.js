const Database = require('../core/Database');

class AuthService {
    constructor() {
        this.db = Database;
    }

    // User registration
    async register(userData) {
        const { username, email, password, role = 'user' } = userData;
        
        // Validate input
        if (!username || !email || !password) {
            throw new Error('Username, email, and password are required');
        }

        // Check if user already exists
        const existingUser = this.db.find('users', { email });
        if (existingUser.length > 0) {
            throw new Error('User with this email already exists');
        }

        // Create new user
        const newUser = {
            id: this.generateId(),
            username,
            email,
            password: this.hashPassword(password), // In production, use bcrypt
            role,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        this.db.insert('users', newUser);
        
        // Remove password from response
        const { password: _, ...userResponse } = newUser;
        return userResponse;
    }

    // User login
    async login(email, password) {
        const users = this.db.find('users', { email });
        
        if (users.length === 0) {
            throw new Error('Invalid email or password');
        }

        const user = users[0];
        const isValidPassword = this.verifyPassword(password, user.password);
        
        if (!isValidPassword) {
            throw new Error('Invalid email or password');
        }

        // Remove password from response
        const { password: _, ...userResponse } = user;
        return userResponse;
    }

    // Get user by ID
    async getUserById(userId) {
        const users = this.db.find('users', { id: userId });
        
        if (users.length === 0) {
            throw new Error('User not found');
        }

        const { password: _, ...userResponse } = users[0];
        return userResponse;
    }

    // Check if user is admin
    async isAdmin(userId) {
        const user = await this.getUserById(userId);
        return user.role === 'admin';
    }

    // Get all users (admin only)
    async getAllUsers() {
        const users = this.db.find('users');
        return users.map(user => {
            const { password: _, ...userResponse } = user;
            return userResponse;
        });
    }

    // Add user to project (admin only)
    async addUserToProject(userId, projectId, role = 'user') {
        const user = await this.getUserById(userId);
        const project = this.db.find('projects', { id: projectId })[0];
        
        if (!project) {
            throw new Error('Project not found');
        }

        // Check if user is admin or already has access
        const isAdmin = await this.isAdmin(userId);
        const existingAssignment = this.db.find('userProjects', { 
            userId, 
            projectId 
        });

        if (!isAdmin && existingAssignment.length > 0) {
            throw new Error('User already has access to this project');
        }

        const assignment = {
            id: this.generateId(),
            userId,
            projectId,
            role,
            assignedAt: new Date().toISOString(),
            assignedBy: 'system' // In production, this would be the admin's ID
        };

        this.db.insert('userProjects', assignment);
        return assignment;
    }

    // Get user's projects
    async getUserProjects(userId) {
        console.log('[AuthService] Getting projects for user:', userId);
        const assignments = this.db.find('userProjects', { userId });
        console.log('[AuthService] User assignments:', assignments);
        const projectIds = assignments.map(a => a.projectId);
        console.log('[AuthService] Project IDs:', projectIds);
        
        // Get projects by filtering all projects
        const allProjects = this.db.find('projects');
        const projects = allProjects.filter(project => projectIds.includes(project.id));
        console.log('[AuthService] User projects:', projects);

        return projects;
    }

    // Remove user from project
    async removeUserFromProject(userId, projectId) {
        const assignments = this.db.find('userProjects', { userId, projectId });
        
        if (assignments.length === 0) {
            throw new Error('User assignment not found');
        }

        const assignment = assignments[0];
        this.db.delete('userProjects', assignment.id);
    }

    // Helper methods
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    hashPassword(password) {
        // Simple hash for demo - use bcrypt in production
        return btoa(password + 'salt');
    }

    verifyPassword(password, hashedPassword) {
        return btoa(password + 'salt') === hashedPassword;
    }
}

module.exports = AuthService;
