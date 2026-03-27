// Jest setup file
const { JSDOM } = require('jsdom');

// Setup DOM environment for frontend tests
const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', {
  url: 'http://localhost:3000',
  pretendToBeVisual: true,
  resources: 'usable'
});

global.window = dom.window;
global.document = dom.window.document;
global.navigator = dom.window.navigator;

// Mock DOM Event APIs
global.MouseEvent = function(type, options = {}) {
  this.type = type;
  this.bubbles = options.bubbles || false;
  this.cancelable = options.cancelable || false;
  this.preventDefault = jest.fn();
  this.stopPropagation = jest.fn();
  this.cancelBubble = false;
};

global.KeyboardEvent = function(type, options = {}) {
  this.type = type;
  this.key = options.key || '';
  this.bubbles = options.bubbles || false;
  this.cancelable = options.cancelable || false;
  this.preventDefault = jest.fn();
  this.stopPropagation = jest.fn();
};

// Mock fetch for API tests
global.fetch = jest.fn();

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
global.localStorage = localStorageMock;

// Mock browser dialogs
global.confirm = jest.fn();
global.alert = jest.fn();

// Mock console methods to reduce noise in tests
global.console = {
  ...console,
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
};

// Setup global test utilities
global.testUtils = {
  // Create a mock project
  createMockProject: (overrides = {}) => ({
    id: 'test-project-id',
    name: 'Test Project',
    description: 'A test project description',
    status: 'active',
    tags: ['test'],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides
  }),

  // Create a mock event
  createMockEvent: (overrides = {}) => ({
    name: 'project.created',
    data: { name: 'Test Project' },
    metadata: {
      timestamp: new Date().toISOString(),
      id: 'test-event-id'
    },
    ...overrides
  }),

  // Wait for async operations
  waitFor: (ms = 0) => new Promise(resolve => setTimeout(resolve, ms)),

  // Create a mock DOM element
  createElement: (tag, attributes = {}, children = []) => {
    const element = document.createElement(tag);
    
    Object.entries(attributes).forEach(([key, value]) => {
      if (key === 'className') {
        element.className = value;
      } else if (key === 'textContent') {
        element.textContent = value;
      } else {
        element.setAttribute(key, value);
      }
    });

    children.forEach(child => {
      if (typeof child === 'string') {
        element.appendChild(document.createTextNode(child));
      } else {
        element.appendChild(child);
      }
    });

    return element;
  },

  // Mock fetch response
  mockFetchResponse: (data, options = {}) => {
    const response = {
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue(data),
      text: jest.fn().mockResolvedValue(JSON.stringify(data)),
      ...options
    };
    
    fetch.mockResolvedValue(response);
    return response;
  },

  // Reset all mocks
  resetMocks: () => {
    jest.clearAllMocks();
    fetch.mockClear();
    localStorageMock.getItem.mockClear();
    localStorageMock.setItem.mockClear();
    localStorageMock.removeItem.mockClear();
    localStorageMock.clear.mockClear();
    global.confirm.mockClear();
    global.alert.mockClear();
  }
};

// Increase timeout for async tests
jest.setTimeout(10000);
