const { createApp } = require('./app');
const { createStore } = require('./store');

const PORT = process.env.PORT || 3000;

createStore()
  .then((store) => {
    createApp(store).listen(PORT, () => {
      console.log(`Cats vs Dogs ${process.env.APP_VERSION || 'dev'} listening on port ${PORT} (storage: ${store.kind})`);
    });
  })
  .catch((err) => {
    console.error('Failed to start:', err.message);
    process.exit(1);
  });
