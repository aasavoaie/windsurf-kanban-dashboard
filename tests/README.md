# Testing Documentation

This directory contains comprehensive test suites for the Project Dashboard application.

## 🧪 Test Structure

```
tests/
├── setup.js                    # Global test configuration and utilities
├── unit/                       # Unit tests
│   ├── projectCreation.test.js # Project creation functionality
│   └── projectCard.test.js     # Project card component
├── integration/                # Integration tests
│   └── projectWorkflow.test.js # End-to-end workflow tests
└── README.md                   # This documentation
```

## 🚀 Running Tests

### All Tests
```bash
npm test
```

### Unit Tests Only
```bash
npm run test:unit
```

### Integration Tests Only
```bash
npm run test:integration
```

### Watch Mode (for development)
```bash
npm run test:watch
```

### Coverage Report
```bash
npm run test:coverage
```

## 📊 Test Coverage

The test suite covers the following areas:

### Project Creation Tests (`projectCreation.test.js`)
- ✅ Form validation (required fields, input sanitization)
- ✅ Form data processing and extraction
- ✅ API integration (success/error handling)
- ✅ Event emission for tracking
- ✅ Loading states and user feedback
- ✅ Error handling and user-friendly messages
- ✅ Duplicate prevention
- ✅ Form reset behavior

### Project Card Tests (`projectCard.test.js`)
- ✅ Card rendering and structure
- ✅ Data display (name, description, date, tags)
- ✅ User interactions (click, hover, keyboard)
- ✅ Delete functionality with confirmation
- ✅ Accessibility features (ARIA, keyboard navigation)
- ✅ Performance optimization
- ✅ Error handling for malformed data
- ✅ HTML escaping for security

### Integration Tests (`projectWorkflow.test.js`)
- ✅ Complete project lifecycle (CRUD operations)
- ✅ Concurrent operations handling
- ✅ Error handling across the workflow
- ✅ Frontend integration
- ✅ API response format consistency
- ✅ System health and monitoring
- ✅ Performance and load testing
- ✅ Security validation and sanitization

## 🛠️ Test Setup

### Global Configuration (`setup.js`)
- **DOM Environment**: JSDOM setup for frontend testing
- **Mock Services**: Database, EventBus, and API mocks
- **Test Utilities**: Helper functions for creating test data
- **Global Mocks**: fetch, localStorage, console methods

### Test Utilities
```javascript
// Create mock project
const mockProject = testUtils.createMockProject({
  name: 'Test Project',
  description: 'Test Description'
});

// Create mock event
const mockEvent = testUtils.createMockEvent({
  name: 'project.created',
  data: { name: 'Test Project' }
});

// Mock fetch response
testUtils.mockFetchResponse(mockData, options);

// Wait for async operations
await testUtils.waitFor(100);
```

## 📋 Test Cases Overview

### Unit Tests: Project Creation
| Test Category | Test Cases | Coverage |
|---------------|------------|----------|
| Form Validation | Required fields, input sanitization, special characters | 100% |
| Data Processing | Form extraction, HTML escaping, whitespace handling | 100% |
| API Integration | Success/error responses, network errors, loading states | 100% |
| Event Emission | Success events, error events, metadata | 100% |
| User Experience | Form reset, error messages, duplicate prevention | 100% |

### Unit Tests: Project Card
| Test Category | Test Cases | Coverage |
|---------------|------------|----------|
| Rendering | Card structure, data display, HTML escaping | 100% |
| Interactions | Click events, hover effects, keyboard navigation | 100% |
| Deletion | Confirmation dialog, API calls, DOM removal | 100% |
| Accessibility | ARIA attributes, focus management, keyboard support | 100% |
| Performance | Large datasets, rapid updates, debouncing | 100% |
| Error Handling | Malformed data, missing elements, event failures | 100% |

### Integration Tests: Workflow
| Test Category | Test Cases | Coverage |
|---------------|------------|----------|
| CRUD Operations | Create, read, update, delete projects | 100% |
| Concurrency | Multiple simultaneous operations | 100% |
| Error Handling | Invalid data, not found errors, API failures | 100% |
| Frontend Integration | Static assets, HTML serving, JavaScript | 100% |
| API Consistency | Response formats, status codes, data structure | 100% |
| Performance | Load testing, large data handling | 100% |
| Security | XSS prevention, input validation, JSON handling | 100% |

## 🔧 Writing New Tests

### Adding Unit Tests
1. Create test file in `tests/unit/`
2. Import necessary modules and mocks
3. Use `describe()` blocks for test organization
4. Use `test()` or `it()` for individual test cases
5. Use `beforeEach()` and `afterEach()` for setup/teardown

### Example Unit Test
```javascript
describe('New Feature', () => {
  beforeEach(() => {
    testUtils.resetMocks();
    // Setup test environment
  });

  test('should handle basic functionality', () => {
    // Test implementation
    expect(result).toBe(expected);
  });

  test('should handle edge cases', () => {
    // Edge case testing
    expect(result).not.toThrow();
  });
});
```

### Adding Integration Tests
1. Create test file in `tests/integration/`
2. Use `supertest` for HTTP requests
3. Test complete workflows and API interactions
4. Include error scenarios and edge cases

### Example Integration Test
```javascript
describe('API Workflow', () => {
  test('should complete full workflow', async () => {
    // Create
    const createResponse = await request(app)
      .post('/api/projects')
      .send(projectData)
      .expect(201);

    // Read
    const getResponse = await request(app)
      .get(`/api/projects/${createResponse.body.data.id}`)
      .expect(200);

    // Update
    const updateResponse = await request(app)
      .put(`/api/projects/${createResponse.body.data.id}`)
      .send(updateData)
      .expect(200);

    // Delete
    await request(app)
      .delete(`/api/projects/${createResponse.body.data.id}`)
      .expect(200);
  });
});
```

## 🐛 Debugging Tests

### Common Issues
1. **Mock not reset**: Use `testUtils.resetMocks()` in `beforeEach()`
2. **Async timing**: Use `await testUtils.waitFor()` for async operations
3. **DOM issues**: Ensure proper DOM setup in `beforeEach()`
4. **Mock responses**: Use `testUtils.mockFetchResponse()` for API mocks

### Debugging Tips
```javascript
// Log mock calls
console.log(fetch.mock.calls);

// Check DOM state
console.log(document.body.innerHTML);

// Inspect event emissions
console.log(require('../../src/core/EventBus').emit.mock.calls);
```

## 📈 Coverage Goals

Target coverage metrics:
- **Statements**: 90%+
- **Branches**: 85%+
- **Functions**: 90%+
- **Lines**: 90%+

### Coverage Reports
Run `npm run test:coverage` to generate:
- **Console output**: Summary coverage statistics
- **HTML report**: Detailed coverage visualization in `coverage/lcov-report/`
- **LCOV format**: For CI/CD integration

## 🔄 Continuous Integration

### GitHub Actions Example
```yaml
- name: Run Tests
  run: npm test

- name: Generate Coverage
  run: npm run test:coverage

- name: Upload Coverage
  uses: codecov/codecov-action@v1
```

### Pre-commit Hooks
```json
{
  "husky": {
    "hooks": {
      "pre-commit": "npm run test:unit",
      "pre-push": "npm test"
    }
  }
}
```

## 🎯 Best Practices

### Test Organization
- **Descriptive names**: Use clear, descriptive test names
- **Logical grouping**: Group related tests in `describe()` blocks
- **Single responsibility**: Each test should test one thing
- **Independent tests**: Tests should not depend on each other

### Test Data
- **Consistent fixtures**: Use `testUtils.createMockProject()` for consistent data
- **Edge cases**: Test boundary conditions and error scenarios
- **Realistic data**: Use realistic test data that mirrors production

### Assertions
- **Specific assertions**: Test exact values and types
- **Error testing**: Test both success and failure cases
- **Behavior testing**: Test user-facing behavior, not implementation details

### Performance
- **Fast tests**: Unit tests should run in milliseconds
- **Efficient mocks**: Use lightweight mocks for external dependencies
- **Parallel execution**: Design tests to run in parallel when possible

## 📚 Additional Resources

- [Jest Documentation](https://jestjs.io/docs/getting-started)
- [Testing Library](https://testing-library.com/)
- [Supertest Documentation](https://github.com/visionmedia/supertest)
- [JSDOM Documentation](https://github.com/jsdom/jsdom)

## 🤝 Contributing Tests

When adding new features:
1. Write unit tests for new functionality
2. Write integration tests for API changes
3. Update existing tests if needed
4. Ensure coverage remains above targets
5. Add documentation for new test cases

Remember: **Tests are code too!** Keep them clean, maintainable, and well-documented.
