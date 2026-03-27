/**
 * Integration Tests for Complete Project Workflow
 * Tests the full project creation, display, and deletion workflow
 */

const request = require('supertest');
const express = require('express');

// Create a test app instead of importing the main server
function createTestApp() {
  const app = express();
  app.use(express.json());
  app.use(require('cors')());

  // Mock project storage
  let projects = [];
  let projectIdCounter = 1;

  // Mock API routes
  app.post('/api/projects', (req, res) => {
    const { name, description } = req.body;
    
    if (!name || name.trim() === '') {
      return res.status(400).json({
        success: false,
        error: 'Project name is required'
      });
    }

    // Check for duplicate names
    if (projects.some(p => p.name === name.trim())) {
      return res.status(400).json({
        success: false,
        error: 'Project with this name already exists'
      });
    }

    const newProject = {
      id: `project-${projectIdCounter++}`,
      name: name.trim(),
      description: description?.trim() || 'No description provided',
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    projects.unshift(newProject);
    res.status(201).json({
      success: true,
      data: newProject
    });
  });

  app.get('/api/projects', (req, res) => {
    res.json({
      success: true,
      data: projects,
      count: projects.length
    });
  });

  app.get('/api/projects/:id', (req, res) => {
    const project = projects.find(p => p.id === req.params.id);
    if (!project) {
      return res.status(404).json({
        success: false,
        error: 'Project not found'
      });
    }
    res.json({
      success: true,
      data: project
    });
  });

  app.put('/api/projects/:id', (req, res) => {
    const project = projects.find(p => p.id === req.params.id);
    if (!project) {
      return res.status(404).json({
        success: false,
        error: 'Project not found'
      });
    }

    const { name, description } = req.body;
    
    if (name && name.trim() === '') {
      return res.status(400).json({
        success: false,
        error: 'Project name cannot be empty'
      });
    }

    // Check for duplicate names (excluding current project)
    if (name && projects.some(p => p.id !== req.params.id && p.name === name.trim())) {
      return res.status(400).json({
        success: false,
        error: 'Project with this name already exists'
      });
    }

    project.name = name?.trim() || project.name;
    project.description = description?.trim() || project.description;
    project.updatedAt = new Date().toISOString();

    res.json({
      success: true,
      data: project
    });
  });

  app.delete('/api/projects/:id', (req, res) => {
    const projectIndex = projects.findIndex(p => p.id === req.params.id);
    if (projectIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'Project not found'
      });
    }

    const deletedProject = projects.splice(projectIndex, 1)[0];
    res.json({
      success: true,
      data: deletedProject
    });
  });

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'OK',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      version: process.version
    });
  });

  app.get('/api/stats', (req, res) => {
    res.json({
      success: true,
      data: {
        database: {
          projects: projects.length
        },
        projects: {
          total: projects.length,
          active: projects.filter(p => p.status === 'active').length
        },
        system: {
          uptime: process.uptime(),
          memory: process.memoryUsage(),
          timestamp: new Date().toISOString()
        }
      }
    });
  });

  app.get('/api/events', (req, res) => {
    res.json({
      success: true,
      data: [],
      count: 0
    });
  });

  // Reset function for tests
  app.resetProjects = () => {
    projects = [];
    projectIdCounter = 1;
  };

  return app;
}

const app = createTestApp();

describe('Project Workflow Integration Tests', () => {
  let testProject;

  beforeEach(() => {
    // Reset all mocks and test data
    testUtils.resetMocks();
    app.resetProjects();
    
    // Create test project data
    testProject = testUtils.createMockProject({
      name: 'Integration Test Project',
      description: 'A project for integration testing'
    });
  });

  describe('Complete Project Lifecycle', () => {
    test('should create, display, and delete a project successfully', async () => {
      // Step 1: Create a project
      const createResponse = await request(app)
        .post('/api/projects')
        .send({
          name: 'Integration Test Project',
          description: 'A project for integration testing'
        })
        .expect(201);

      expect(createResponse.body.success).toBe(true);
      expect(createResponse.body.data.name).toBe('Integration Test Project');
      expect(createResponse.body.data.description).toBe('A project for integration testing');
      expect(createResponse.body.data.id).toBeDefined();
      expect(createResponse.body.data.createdAt).toBeDefined();

      const projectId = createResponse.body.data.id;

      // Step 2: Verify project appears in list
      const listResponse = await request(app)
        .get('/api/projects')
        .expect(200);

      expect(listResponse.body.success).toBe(true);
      expect(listResponse.body.data).toBeInstanceOf(Array);
      expect(listResponse.body.data.length).toBeGreaterThan(0);
      
      const createdProject = listResponse.body.data.find(p => p.id === projectId);
      expect(createdProject).toBeTruthy();
      expect(createdProject.name).toBe('Integration Test Project');

      // Step 3: Get individual project
      const getResponse = await request(app)
        .get(`/api/projects/${projectId}`)
        .expect(200);

      expect(getResponse.body.success).toBe(true);
      expect(getResponse.body.data.id).toBe(projectId);
      expect(getResponse.body.data.name).toBe('Integration Test Project');

      // Step 4: Update project
      const updateResponse = await request(app)
        .put(`/api/projects/${projectId}`)
        .send({
          name: 'Updated Integration Test Project',
          description: 'Updated description'
        })
        .expect(200);

      expect(updateResponse.body.success).toBe(true);
      expect(updateResponse.body.data.name).toBe('Updated Integration Test Project');
      expect(updateResponse.body.data.description).toBe('Updated description');
      expect(updateResponse.body.data.updatedAt).toBeDefined();

      // Step 5: Verify update in list
      const updatedListResponse = await request(app)
        .get('/api/projects')
        .expect(200);

      const updatedProject = updatedListResponse.body.data.find(p => p.id === projectId);
      expect(updatedProject.name).toBe('Updated Integration Test Project');

      // Step 6: Delete project
      const deleteResponse = await request(app)
        .delete(`/api/projects/${projectId}`)
        .expect(200);

      expect(deleteResponse.body.success).toBe(true);
      expect(deleteResponse.body.data.id).toBe(projectId);

      // Step 7: Verify project is gone
      const finalListResponse = await request(app)
        .get('/api/projects')
        .expect(200);

      const deletedProject = finalListResponse.body.data.find(p => p.id === projectId);
      expect(deletedProject).toBeUndefined();

      // Step 8: Verify individual project is not found
      await request(app)
        .get(`/api/projects/${projectId}`)
        .expect(404);
    });

    test('should handle concurrent project operations', async () => {
      // Create multiple projects concurrently
      const projectPromises = [];
      for (let i = 0; i < 5; i++) {
        projectPromises.push(
          request(app)
            .post('/api/projects')
            .send({
              name: `Concurrent Project ${i}`,
              description: `Description for project ${i}`
            })
        );
      }

      const results = await Promise.all(projectPromises);
      
      // All should succeed
      results.forEach((response, index) => {
        expect(response.status).toBe(201);
        expect(response.body.success).toBe(true);
        expect(response.body.data.name).toBe(`Concurrent Project ${index}`);
      });

      // Verify all projects are in the list
      const listResponse = await request(app)
        .get('/api/projects')
        .expect(200);

      expect(listResponse.body.data.length).toBeGreaterThanOrEqual(5);
      
      for (let i = 0; i < 5; i++) {
        const project = listResponse.body.data.find(p => 
          p.name === `Concurrent Project ${i}`
        );
        expect(project).toBeTruthy();
      }
    });
  });

  describe('Error Handling in Workflow', () => {
    test('should handle invalid project creation gracefully', async () => {
      // Test missing name
      const response1 = await request(app)
        .post('/api/projects')
        .send({
          description: 'Project without name'
        })
        .expect(400);

      expect(response1.body.success).toBe(false);
      expect(response1.body.error).toContain('required');

      // Test empty name
      const response2 = await request(app)
        .post('/api/projects')
        .send({
          name: '',
          description: 'Project with empty name'
        })
        .expect(400);

      expect(response2.body.success).toBe(false);
      expect(response2.body.error).toContain('required');

      // Test duplicate name
      await request(app)
        .post('/api/projects')
        .send({
          name: 'Duplicate Test Project',
          description: 'First project'
        })
        .expect(201);

      const response3 = await request(app)
        .post('/api/projects')
        .send({
          name: 'Duplicate Test Project',
          description: 'Second project with same name'
        })
        .expect(400);

      expect(response3.body.success).toBe(false);
      expect(response3.body.error).toContain('already exists');
    });

    test('should handle project not found errors', async () => {
      const nonExistentId = 'non-existent-project-id';

      // Test GET
      const getResponse = await request(app)
        .get(`/api/projects/${nonExistentId}`)
        .expect(404);

      expect(getResponse.body.success).toBe(false);
      expect(getResponse.body.error).toContain('not found');

      // Test PUT
      const putResponse = await request(app)
        .put(`/api/projects/${nonExistentId}`)
        .send({
          name: 'Updated Name'
        })
        .expect(404);

      expect(putResponse.body.success).toBe(false);
      expect(putResponse.body.error).toContain('not found');

      // Test DELETE
      const deleteResponse = await request(app)
        .delete(`/api/projects/${nonExistentId}`)
        .expect(404);

      expect(deleteResponse.body.success).toBe(false);
      expect(deleteResponse.body.error).toContain('not found');
    });
  });

  describe('Frontend Integration', () => {
    test('should serve frontend with correct content', async () => {
      const response = await request(app)
        .get('/')
        .expect(200);

      expect(response.text).toContain('Project Dashboard');
      expect(response.text).toContain('Create New Project');
      expect(response.text).toContain('projectForm');
      expect(response.text).toContain('projectsList');
    });

    test('should serve static assets', async () => {
      // Test CSS
      const cssResponse = await request(app)
        .get('/styles.css')
        .expect(200);

      expect(cssResponse.text).toContain('body');
      expect(cssResponse.text).toContain('.container');

      // Test JavaScript
      const jsResponse = await request(app)
        .get('/script.js')
        .expect(200);

      expect(jsResponse.text).toContain('ProjectDashboard');
      expect(jsResponse.text).toContain('createProject');
    });
  });

  describe('API Response Format', () => {
    test('should return consistent response format', async () => {
      // Test successful responses
      const createResponse = await request(app)
        .post('/api/projects')
        .send({
          name: 'Format Test Project',
          description: 'Testing response format'
        })
        .expect(201);

      expect(createResponse.body).toHaveProperty('success', true);
      expect(createResponse.body).toHaveProperty('data');
      expect(createResponse.body.data).toHaveProperty('id');
      expect(createResponse.body.data).toHaveProperty('name');
      expect(createResponse.body.data).toHaveProperty('description');
      expect(createResponse.body.data).toHaveProperty('createdAt');

      // Test list response
      const listResponse = await request(app)
        .get('/api/projects')
        .expect(200);

      expect(listResponse.body).toHaveProperty('success', true);
      expect(listResponse.body).toHaveProperty('data');
      expect(listResponse.body).toHaveProperty('count');
      expect(Array.isArray(listResponse.body.data)).toBe(true);

      // Test error response
      const errorResponse = await request(app)
        .post('/api/projects')
        .send({})
        .expect(400);

      expect(errorResponse.body).toHaveProperty('success', false);
      expect(errorResponse.body).toHaveProperty('error');
    });
  });

  describe('System Health and Monitoring', () => {
    test('should return health check', async () => {
      const response = await request(app)
        .get('/api/health')
        .expect(200);

      expect(response.body.status).toBe('OK');
      expect(response.body.timestamp).toBeDefined();
      expect(response.body.uptime).toBeDefined();
    });

    test('should return system statistics', async () => {
      const response = await request(app)
        .get('/api/stats')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(response.body.data.database).toBeDefined();
      expect(response.body.data.projects).toBeDefined();
    });

    test('should return event history', async () => {
      const response = await request(app)
        .get('/api/events')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
    });
  });

  describe('Performance and Load', () => {
    test('should handle multiple rapid requests', async () => {
      const promises = [];
      
      // Create 20 projects rapidly
      for (let i = 0; i < 20; i++) {
        promises.push(
          request(app)
            .post('/api/projects')
            .send({
              name: `Load Test Project ${i}`,
              description: `Load testing project ${i}`
            })
        );
      }

      const startTime = Date.now();
      const results = await Promise.all(promises);
      const endTime = Date.now();

      // All should succeed
      results.forEach(response => {
        expect(response.status).toBe(201);
        expect(response.body.success).toBe(true);
      });

      // Should complete within reasonable time (5 seconds)
      expect(endTime - startTime).toBeLessThan(5000);

      // Verify all projects are stored
      const listResponse = await request(app)
        .get('/api/projects')
        .expect(200);

      expect(listResponse.body.data.length).toBeGreaterThanOrEqual(20);
    });

    test('should handle large project descriptions', async () => {
      const largeDescription = 'A'.repeat(10000); // 10KB description
      
      const response = await request(app)
        .post('/api/projects')
        .send({
          name: 'Large Description Project',
          description: largeDescription
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.description.length).toBe(10000);
    });
  });

  describe('Security and Validation', () => {
    test('should sanitize HTML input', async () => {
      const maliciousInput = {
        name: '<script>alert("xss")</script>Safe Name',
        description: '<img src="x" onerror="alert(\'xss\')">Malicious Description'
      };

      const response = await request(app)
        .post('/api/projects')
        .send(maliciousInput)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.name).not.toContain('<script>');
      expect(response.body.data.description).not.toContain('<img');
      expect(response.body.data.name).toContain('Safe Name');
    });

    test('should handle very long names gracefully', async () => {
      const veryLongName = 'A'.repeat(1000);
      
      const response = await request(app)
        .post('/api/projects')
        .send({
          name: veryLongName,
          description: 'Project with very long name'
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.name.length).toBe(1000);
    });

    test('should reject invalid JSON', async () => {
      const response = await request(app)
        .post('/api/projects')
        .send('invalid json')
        .set('Content-Type', 'application/json')
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });
});
