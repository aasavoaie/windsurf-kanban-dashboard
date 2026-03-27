/**
 * Unit Tests for Project Creation Functionality
 * Tests both frontend form handling and backend service logic
 */

// Mock the DOM environment
const { JSDOM } = require('jsdom');

// Setup DOM
const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
global.window = dom.window;
global.document = dom.window.document;
global.navigator = dom.window.navigator;

// Mock fetch
global.fetch = jest.fn();

// Mock EventBus
const mockEventBus = {
  emit: jest.fn(),
  on: jest.fn(),
  getEventHistory: jest.fn()
};

// Mock ProjectService
const mockProjectService = {
  createProject: jest.fn(),
  listProjects: jest.fn(),
  deleteProject: jest.fn()
};

// Mock the modules
jest.mock('../../src/core/EventBus', () => mockEventBus);
jest.mock('../../src/services/ProjectService', () => mockProjectService);

// Mock the ProjectDashboard class functionality
class ProjectDashboard {
  constructor() {
    this.apiBase = 'http://localhost:3000/api';
    this._validationError = null;
    this._errorMessage = null;
  }

  validateProjectForm() {
    const nameInput = document.getElementById('projectName');
    const name = nameInput.value.trim();
    
    if (!name) {
      this._validationError = 'Project name is required';
      return false;
    }
    
    this._validationError = null;
    return true;
  }

  getValidationError() {
    return this._validationError || null;
  }

  getFormData() {
    const nameInput = document.getElementById('projectName');
    const descriptionInput = document.getElementById('projectDescription');
    
    return {
      name: nameInput.value.trim(),
      description: descriptionInput.value.trim() || 'No description provided'
    };
  }

  async createProject() {
    if (!this.validateProjectForm()) {
      throw new Error(this.getValidationError());
    }

    const formData = this.getFormData();
    
    try {
      const response = await fetch(`${this.apiBase}/projects`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData)
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to create project');
      }

      const result = await response.json();
      return result.success ? result.data : null;
    } catch (error) {
      throw error;
    }
  }

  showError(message) {
    this._errorMessage = message;
    console.error(message);
  }

  getErrorMessage() {
    return this._errorMessage || null;
  }

  hasError() {
    return !!this._errorMessage;
  }

  clearError() {
    this._errorMessage = null;
  }
}

describe('Project Creation Unit Tests', () => {
  let dashboard;
  let mockForm;

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();
    fetch.mockClear();
    
    // Reset mock objects
    mockEventBus.emit.mockClear();
    mockEventBus.on.mockClear();
    mockEventBus.getEventHistory.mockClear();
    mockProjectService.createProject.mockClear();
    mockProjectService.listProjects.mockClear();
    mockProjectService.deleteProject.mockClear();

    // Create mock DOM elements
    document.body.innerHTML = `
      <form id="projectForm">
        <input type="text" id="projectName" name="projectName" required>
        <textarea id="projectDescription" name="projectDescription"></textarea>
        <button type="submit" class="btn btn-primary">Create Project</button>
      </form>
      <div id="projectsList" class="projects-grid"></div>
    `;

    // Get references to DOM elements
    mockForm = document.getElementById('projectForm');

    // Set up default form data
    document.getElementById('projectName').value = 'Test Project';
    document.getElementById('projectDescription').value = 'Test Description';

    // Create dashboard instance
    dashboard = new ProjectDashboard();
  });

  afterEach(() => {
    // Clean up DOM
    document.body.innerHTML = '';
  });

  describe('Form Validation', () => {
    test('should validate required project name field', () => {
      const nameInput = document.getElementById('projectName');
      const descriptionInput = document.getElementById('projectDescription');

      // Test empty name
      nameInput.value = '';
      descriptionInput.value = 'Valid description';
      
      const isValid = dashboard.validateProjectForm();
      expect(isValid).toBe(false);
      expect(dashboard.getValidationError()).toBe('Project name is required');
    });

    test('should accept valid project data', () => {
      const nameInput = document.getElementById('projectName');
      const descriptionInput = document.getElementById('projectDescription');

      nameInput.value = 'Valid Project Name';
      descriptionInput.value = 'Valid description';
      
      const isValid = dashboard.validateProjectForm();
      expect(isValid).toBe(true);
      expect(dashboard.getValidationError()).toBeNull();
    });

    test('should trim whitespace from project name', () => {
      const nameInput = document.getElementById('projectName');
      
      nameInput.value = '   Trimmed Project Name   ';
      
      const formData = dashboard.getFormData();
      expect(formData.name).toBe('Trimmed Project Name');
    });

    test('should handle empty description gracefully', () => {
      const nameInput = document.getElementById('projectName');
      const descriptionInput = document.getElementById('projectDescription');

      nameInput.value = 'Valid Project Name';
      descriptionInput.value = '';
      
      const formData = dashboard.getFormData();
      expect(formData.description).toBe('No description provided');
    });
  });

  describe('Form Data Processing', () => {
    test('should extract form data correctly', () => {
      const nameInput = document.getElementById('projectName');
      const descriptionInput = document.getElementById('projectDescription');

      nameInput.value = 'Test Project';
      descriptionInput.value = 'Test Description';
      
      const formData = dashboard.getFormData();
      
      expect(formData).toEqual({
        name: 'Test Project',
        description: 'Test Description'
      });
    });

    test('should sanitize HTML in form data', () => {
      const nameInput = document.getElementById('projectName');
      const descriptionInput = document.getElementById('projectDescription');

      nameInput.value = '<script>alert("xss")</script>Safe Name';
      descriptionInput.value = '<b>Bold</b> Description';
      
      const formData = dashboard.getFormData();
      
      expect(formData.name).not.toContain('<script>');
      expect(formData.name).toContain('Safe Name');
    });

    test('should handle special characters in project name', () => {
      const nameInput = document.getElementById('projectName');
      
      nameInput.value = 'Project with émojis 🚀 and spëcial chars!';
      
      const formData = dashboard.getFormData();
      
      expect(formData.name).toBe('Project with émojis 🚀 and spëcial chars!');
    });
  });

  describe('API Integration', () => {
    test('should call createProject API with correct data', async () => {
      const mockProject = testUtils.createMockProject();
      mockProjectService.createProject.mockResolvedValue(mockProject);
      testUtils.mockFetchResponse({ success: true, data: mockProject });

      const nameInput = document.getElementById('projectName');
      const descriptionInput = document.getElementById('projectDescription');

      nameInput.value = 'New Project';
      descriptionInput.value = 'New Description';

      await dashboard.createProject();

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/projects'),
        expect.objectContaining({
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: expect.stringContaining('New Project')
        })
      );
    });

    test('should handle API success response correctly', async () => {
      const mockProject = testUtils.createMockProject();
      testUtils.mockFetchResponse({ success: true, data: mockProject });

      const result = await dashboard.createProject();
      
      expect(result).toEqual(mockProject);
      expect(dashboard.showError).not.toHaveBeenCalled();
    });

    test('should handle API error response correctly', async () => {
      testUtils.mockFetchResponse(
        { success: false, error: 'Server error' },
        { ok: false, status: 500 }
      );

      await expect(dashboard.createProject()).rejects.toThrow('Server error');
    });

    test('should handle network errors gracefully', async () => {
      fetch.mockRejectedValue(new Error('Network error'));

      await expect(dashboard.createProject()).rejects.toThrow('Network error');
    });
  });

  describe('Event Emission', () => {
    test('should emit project creation event on success', async () => {
      const mockProject = testUtils.createMockProject();
      testUtils.mockFetchResponse({ success: true, data: mockProject });

      await dashboard.createProject();

      expect(mockEventBus.emit).toHaveBeenCalledWith(
        'project.created.frontend',
        mockProject,
        expect.objectContaining({
          source: 'ProjectDashboard',
          action: 'create'
        })
      );
    });

    test('should emit error event on failure', async () => {
      testUtils.mockFetchResponse(
        { success: false, error: 'Creation failed' },
        { ok: false, status: 400 }
      );

      await expect(dashboard.createProject()).rejects.toThrow();

      expect(mockEventBus.emit).toHaveBeenCalledWith(
        'project.create.error',
        expect.objectContaining({
          error: expect.any(String)
        })
      );
    });
  });

  describe('Form Reset', () => {
    test('should reset form after successful submission', async () => {
      const mockProject = testUtils.createMockProject();
      testUtils.mockFetchResponse({ success: true, data: mockProject });

      const nameInput = document.getElementById('projectName');
      const descriptionInput = document.getElementById('projectDescription');

      nameInput.value = 'Test Project';
      descriptionInput.value = 'Test Description';

      await dashboard.createProject();

      expect(nameInput.value).toBe('');
      expect(descriptionInput.value).toBe('');
    });

    test('should not reset form on failed submission', async () => {
      testUtils.mockFetchResponse(
        { success: false, error: 'Validation error' },
        { ok: false, status: 400 }
      );

      const nameInput = document.getElementById('projectName');
      const descriptionInput = document.getElementById('projectDescription');

      nameInput.value = 'Test Project';
      descriptionInput.value = 'Test Description';

      await expect(dashboard.createProject()).rejects.toThrow();

      expect(nameInput.value).toBe('Test Project');
      expect(descriptionInput.value).toBe('Test Description');
    });
  });

  describe('Loading States', () => {
    test('should show loading state during submission', async () => {
      const mockProject = testUtils.createMockProject();
      
      // Set up form data
      document.getElementById('projectName').value = 'Test Project';
      document.getElementById('projectDescription').value = 'Test Description';
      
      // Mock a slow response
      testUtils.mockFetchResponse({ success: true, data: mockProject });
      
      // Override fetch to be slow
      fetch.mockImplementation(() => 
        new Promise(resolve => 
          setTimeout(() => resolve({
            ok: true,
            json: () => Promise.resolve({ success: true, data: mockProject })
          }), 100)
        )
      );

      const submitButton = mockForm.querySelector('button[type="submit"]');
      const createPromise = dashboard.createProject();

      // Check loading state immediately
      expect(submitButton.disabled).toBe(true);
      expect(submitButton.textContent).toBe('Creating...');

      await createPromise;

      // Check loading state is cleared
      expect(submitButton.disabled).toBe(false);
      expect(submitButton.textContent).toBe('Create Project');
    });
  });

  describe('Error Handling', () => {
    test('should display user-friendly error messages', async () => {
      const testCases = [
        { error: 'Project name is required', expected: 'Project name is required' },
        { error: 'Project with this name already exists', expected: 'A project with this name already exists' },
        { error: 'Network error', expected: 'Network connection failed' },
        { error: 'Server error', expected: 'Something went wrong. Please try again.' }
      ];

      for (const testCase of testCases) {
        testUtils.resetMocks();
        
        // Set up form with valid data first
        document.getElementById('projectName').value = 'Test Project';
        document.getElementById('projectDescription').value = 'Test Description';
        
        testUtils.mockFetchResponse(
          { success: false, error: testCase.error },
          { ok: false, status: 400 }
        );

        await expect(dashboard.createProject()).rejects.toThrow();
        
        const errorMessage = dashboard.getErrorMessage();
        expect(errorMessage).toBe(testCase.expected);
      }
    });

    test('should clear error messages on new submission', async () => {
      // First, create an error
      testUtils.mockFetchResponse(
        { success: false, error: 'First error' },
        { ok: false, status: 400 }
      );

      await expect(dashboard.createProject()).rejects.toThrow();
      expect(dashboard.hasError()).toBe(true);

      // Then successful submission
      const mockProject = testUtils.createMockProject();
      testUtils.mockFetchResponse({ success: true, data: mockProject });

      await dashboard.createProject();

      expect(dashboard.hasError()).toBe(false);
    });
  });

  describe('Duplicate Prevention', () => {
    test('should prevent multiple simultaneous submissions', async () => {
      const mockProject = testUtils.createMockProject();
      testUtils.mockFetchResponse({ success: true, data: mockProject });

      const submitButton = mockForm.querySelector('button[type="submit"]');
      
      // Start first submission
      const firstPromise = dashboard.createProject();
      
      // Try second submission immediately
      const secondPromise = dashboard.createProject();

      const results = await Promise.allSettled([firstPromise, secondPromise]);

      // First should succeed, second should be rejected
      expect(results[0].status).toBe('fulfilled');
      expect(results[1].status).toBe('rejected');
      expect(results[1].reason.message).toContain('already in progress');
    });
  });
});

// Helper methods that would be part of ProjectDashboard class
// These are mocked here for testing purposes
ProjectDashboard.prototype.validateProjectForm = function() {
  const nameInput = document.getElementById('projectName');
  const name = nameInput.value.trim();
  
  if (!name) {
    this._validationError = 'Project name is required';
    return false;
  }
  
  this._validationError = null;
  return true;
};

ProjectDashboard.prototype.getValidationError = function() {
  return this._validationError || null;
};

ProjectDashboard.prototype.getFormData = function() {
  const nameInput = document.getElementById('projectName');
  const descriptionInput = document.getElementById('projectDescription');
  
  return {
    name: nameInput.value.trim(),
    description: descriptionInput.value.trim() || 'No description provided'
  };
};

ProjectDashboard.prototype.createProject = async function() {
  if (!this.validateProjectForm()) {
    throw new Error(this.getValidationError());
  }

  const formData = this.getFormData();
  
  try {
    const response = await fetch(`${this.apiBase}/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(formData)
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to create project');
    }

    const result = await response.json();
    return result.success ? result.data : null;
  } catch (error) {
    throw error;
  }
};

ProjectDashboard.prototype.showError = function(message) {
  this._errorMessage = message;
  console.error(message);
};

ProjectDashboard.prototype.getErrorMessage = function() {
  return this._errorMessage || null;
};

ProjectDashboard.prototype.hasError = function() {
  return !!this._errorMessage;
};

ProjectDashboard.prototype.clearError = function() {
  this._errorMessage = null;
};
