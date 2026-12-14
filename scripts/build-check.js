// "Build" step: verifies every source module loads and the app can be constructed.
const { createApp } = require('../src/app');
const { memoryStore } = require('../src/store');

const app = createApp(memoryStore());
if (typeof app.listen !== 'function') {
  console.error('Build check failed: app was not created');
  process.exit(1);
}
console.log('Build check passed: application modules load and the app is created successfully.');
