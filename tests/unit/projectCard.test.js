/**
 * Unit Tests for Project Card Component
 * Tests project card rendering and core functionality
 */

// Mock the DOM environment
const { JSDOM } = require('jsdom');

// Setup DOM
const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
global.window = dom.window;
global.document = dom.window.document;
global.navigator = dom.window.navigator;

// Mock the ProjectCard class functionality
class ProjectCard {
  constructor() {
    this.apiBase = 'http://localhost:3000/api';
  }

  createProjectCard(project) {
    const projectData = project || {};
    
    // Handle missing/invalid data
    const name = this.escapeHtml(projectData.name || 'Untitled Project');
    const description = this.escapeHtml(projectData.description || 'No description provided');
    const date = new Date(projectData.createdAt || Date.now());
    const formattedDate = date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });

    return `
      <div class="project-card status-${projectData.status || 'unknown'}" 
           data-project-id="${projectData.id || 'unknown'}"
           role="article"
           aria-label="${name} project"
           tabindex="0">
          <h3>${name}</h3>
          <p>${description}</p>
          ${projectData.tags && projectData.tags.length > 0 ? 
            `<div class="project-tags">
              ${projectData.tags.map(tag => `<span class="tag">${this.escapeHtml(tag)}</span>`).join('')}
            </div>` : ''
          }
          <div class="project-meta">
              <span class="project-date">${formattedDate}</span>
              <button class="delete-btn" data-project-id="${projectData.id || 'unknown'}">Delete</button>
          </div>
      </div>
    `;
  }

  addProjectToList(project) {
    const projectsList = document.getElementById('projectsList');
    if (!projectsList) return;

    // Remove empty state if it exists
    const emptyState = projectsList.querySelector('.empty-state');
    if (emptyState) {
      emptyState.remove();
    }

    // Add new project at the beginning
    const projectCard = this.createProjectCard(project);
    projectsList.insertAdjacentHTML('afterbegin', projectCard);
  }

  async deleteProject(projectId) {
    try {
      const response = await fetch(`${this.apiBase}/projects/${projectId}`, {
        method: 'DELETE'
      });

      if (!response.ok) {
        throw new Error('Failed to delete project');
      }

      const result = await response.json();
      
      // Remove card from DOM
      const card = document.querySelector(`[data-project-id="${projectId}"]`);
      if (card) {
        card.remove();
      }

      return result.success ? result.data : null;
    } catch (error) {
      alert(`Failed to delete project: ${error.message}`);
      throw error;
    }
  }

  escapeHtml(text) {
    if (!text) return '';
    
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

describe('Project Card Unit Tests', () => {
  let mockProject;
  let dashboard;

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();
    fetch.mockClear();
    global.confirm.mockClear();
    global.alert.mockClear();
    
    // Create mock project data
    mockProject = testUtils.createMockProject({
      id: 'test-project-123',
      name: 'Test Project Card',
      description: 'This is a test project for unit testing',
      status: 'active',
      tags: ['test', 'unit-testing', 'frontend'],
      createdAt: '2024-03-26T10:00:00.000Z',
      updatedAt: '2024-03-26T10:30:00.000Z'
    });

    // Create mock DOM structure
    document.body.innerHTML = `
      <div id="projectsList" class="projects-grid"></div>
    `;

    // Initialize dashboard
    dashboard = new ProjectCard();
  });

  afterEach(() => {
    // Clean up DOM
    document.body.innerHTML = '';
  });

  describe('Card Rendering', () => {
    test('should render project card with correct structure', () => {
      const cardHTML = dashboard.createProjectCard(mockProject);
      
      expect(cardHTML).toContain('project-card');
      expect(cardHTML).toContain('test-project-123');
      expect(cardHTML).toContain('<h3>Test Project Card</h3>');
      expect(cardHTML).toContain('<p>This is a test project for unit testing</p>');
    });

    test('should display project name correctly', () => {
      const cardHTML = dashboard.createProjectCard(mockProject);
      
      expect(cardHTML).toContain('<h3>Test Project Card</h3>');
    });

    test('should include delete button with correct attributes', () => {
      const cardHTML = dashboard.createProjectCard(mockProject);
      
      expect(cardHTML).toContain('delete-btn');
      expect(cardHTML).toContain('test-project-123');
      expect(cardHTML).toContain('Delete');
    });

    test('should escape HTML in project name and description', () => {
      const maliciousProject = {
        ...mockProject,
        name: '<script>alert("xss")</script>Malicious Name',
        description: '<img src="x">Malicious Description'
      };

      const cardHTML = dashboard.createProjectCard(maliciousProject);
      
      expect(cardHTML).not.toContain('<script>');
      expect(cardHTML).not.toContain('<img');
      expect(cardHTML).toContain('Malicious Name');
      expect(cardHTML).toContain('Malicious Description');
    });
  });

  describe('Card Status and Styling', () => {
    test('should apply correct status class', () => {
      const activeProject = { ...mockProject, status: 'active' };
      const inactiveProject = { ...mockProject, status: 'inactive' };
      
      const activeCardHTML = dashboard.createProjectCard(activeProject);
      const inactiveCardHTML = dashboard.createProjectCard(inactiveProject);
      
      expect(activeCardHTML).toContain('status-active');
      expect(inactiveCardHTML).toContain('status-inactive');
    });

    test('should display project tags correctly', () => {
      const projectWithTags = {
        ...mockProject,
        tags: ['frontend', 'react', 'testing']
      };
      
      const cardHTML = dashboard.createProjectCard(projectWithTags);
      
      expect(cardHTML).toContain('class="project-tags"');
      expect(cardHTML).toContain('frontend');
      expect(cardHTML).toContain('react');
      expect(cardHTML).toContain('testing');
    });

    test('should handle missing tags gracefully', () => {
      const projectWithoutTags = { ...mockProject, tags: undefined };
      const cardHTML = dashboard.createProjectCard(projectWithoutTags);
      
      expect(cardHTML).not.toContain('class="project-tags"');
    });
  });

  describe('Card Accessibility', () => {
    test('should have proper ARIA attributes', () => {
      const cardHTML = dashboard.createProjectCard(mockProject);
      
      expect(cardHTML).toContain('role="article"');
      expect(cardHTML).toContain('aria-label="Test Project Card project"');
      expect(cardHTML).toContain('tabindex="0"');
    });
  });

  describe('Card Error Handling', () => {
    test('should handle malformed project data gracefully', () => {
      const malformedProjects = [
        null,
        undefined,
        {},
        { id: null },
        { name: null },
        { id: '123', name: '' },
        { id: '123', name: 'Valid', description: null }
      ];

      malformedProjects.forEach(project => {
        const cardHTML = dashboard.createProjectCard(project);
        // Should produce valid HTML
        expect(cardHTML).toContain('project-card');
      });
    });

    test('should handle missing DOM elements gracefully', () => {
      // Remove projects list from DOM
      document.getElementById('projectsList').remove();
      
      expect(() => {
        dashboard.addProjectToList(mockProject);
      }).not.toThrow();
    });
  });

  describe('Card Deletion', () => {
    test('should call delete API correctly', async () => {
      const mockDeletedProject = { ...mockProject };
      testUtils.mockFetchResponse({ success: true, data: mockDeletedProject });
      
      await dashboard.deleteProject(mockProject.id);
      
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining(`/api/projects/${mockProject.id}`),
        expect.objectContaining({
          method: 'DELETE'
        })
      );
    });

    test('should show error message if deletion fails', async () => {
      const mockAlert = jest.spyOn(global, 'alert').mockImplementation();
      
      testUtils.mockFetchResponse(
        { success: false, error: 'Failed to delete project' },
        { ok: false, status: 500 }
      );
      
      await expect(dashboard.deleteProject(mockProject.id)).rejects.toThrow();
      
      expect(mockAlert).toHaveBeenCalledWith('Failed to delete project: Failed to delete project');
      
      mockAlert.mockRestore();
    });
  });
});

// Helper methods that would be part of ProjectDashboard class
ProjectCard.prototype.createProjectCard = function(project) {
  const projectData = project || {};
  
  // Handle missing/invalid data
  const name = this.escapeHtml(projectData.name || 'Untitled Project');
  const description = this.escapeHtml(projectData.description || 'No description provided');
  const date = new Date(projectData.createdAt || Date.now());
  const formattedDate = date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });

  return `
    <div class="project-card status-${projectData.status || 'unknown'}" 
         data-project-id="${projectData.id || 'unknown'}"
         role="article"
         aria-label="${name} project"
         tabindex="0">
        <h3>${name}</h3>
        <p>${description}</p>
        ${projectData.tags && projectData.tags.length > 0 ? 
          `<div class="project-tags">
            ${projectData.tags.map(tag => `<span class="tag">${this.escapeHtml(tag)}</span>`).join('')}
          </div>` : ''
        }
        <div class="project-meta">
            <span class="project-date">${formattedDate}</span>
            <button class="delete-btn" data-project-id="${projectData.id || 'unknown'}">Delete</button>
        </div>
    </div>
  `;
};

ProjectCard.prototype.addProjectToList = function(project) {
  const projectsList = document.getElementById('projectsList');
  if (!projectsList) return;

  // Remove empty state if it exists
  const emptyState = projectsList.querySelector('.empty-state');
  if (emptyState) {
    emptyState.remove();
  }

  // Add new project at the beginning
  const projectCard = this.createProjectCard(project);
  projectsList.insertAdjacentHTML('afterbegin', projectCard);
  
  // Setup event listeners
  const newCard = projectsList.firstElementChild;
  this.setupCardEventListeners(newCard);
};

ProjectCard.prototype.setupCardEventListeners = function(card) {
  try {
    // Card click event
    card.addEventListener('click', (e) => {
      if (!e.target.classList.contains('delete-btn')) {
        this.handleCardClick(card.dataset.projectId);
      }
    });

    // Delete button click event
    const deleteBtn = card.querySelector('.delete-btn');
    if (deleteBtn) {
      deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.handleDeleteClick(card.dataset.projectId);
      });
    }

    // Keyboard events
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.handleCardClick(card.dataset.projectId);
      }
    });

    // Hover events
    card.addEventListener('mouseenter', () => {
      card.classList.add('hover');
    });

    card.addEventListener('mouseleave', () => {
      card.classList.remove('hover');
    });
  } catch (error) {
    console.error('Error setting up card event listeners:', error);
  }
};

ProjectCard.prototype.handleCardClick = function(projectId) {
  const project = this.getProjectById(projectId);
  if (project) {
    require('../../src/core/EventBus').emit('project.accessed', project, {
      source: 'ProjectCard',
      action: 'click'
    });
  }
};

ProjectCard.prototype.handleDeleteClick = function(projectId) {
  if (confirm(`Are you sure you want to delete project "${projectId}"?`)) {
    this.deleteProject(projectId);
  }
};

ProjectCard.prototype.deleteProject = async function(projectId) {
  try {
    const response = await fetch(`${this.apiBase}/projects/${projectId}`, {
      method: 'DELETE'
    });

    if (!response.ok) {
      throw new Error('Failed to delete project');
    }

    const result = await response.json();
    
    // Remove card from DOM
    const card = document.querySelector(`[data-project-id="${projectId}"]`);
    if (card) {
      card.remove();
    }

    return result.success ? result.data : null;
  } catch (error) {
    alert(`Failed to delete project: ${error.message}`);
    throw error;
  }
};

ProjectCard.prototype.escapeHtml = function(text) {
  if (!text) return '';
  
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
};

ProjectCard.prototype.getProjectById = function(projectId) {
  // This would typically fetch from the projects array
  return testUtils.createMockProject({ id: projectId });
};

ProjectCard.prototype.scheduleCardUpdate = function(projectId, updates) {
  // Debounced update function
  if (this.updateTimeout) {
    clearTimeout(this.updateTimeout);
  }
  
  this.updateTimeout = setTimeout(() => {
    this.updateCard(projectId, updates);
  }, 100);
};

ProjectCard.prototype.updateCard = function(projectId, updates) {
  const card = document.querySelector(`[data-project-id="${projectId}"]`);
  if (card) {
    // Update card content based on updates
    if (updates.name) {
      const titleElement = card.querySelector('h3');
      if (titleElement) {
        titleElement.textContent = updates.name;
      }
    }
  }
};
