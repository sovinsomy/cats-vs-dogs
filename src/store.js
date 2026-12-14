// Vote storage: MongoDB when MONGO_URL is set, otherwise in memory.
const { MongoClient } = require('mongodb');

function memoryStore() {
  const votes = { cats: 0, dogs: 0 };
  return {
    kind: 'memory',
    async vote(animal) { votes[animal] += 1; },
    async results() { return { ...votes }; },
    async ping() { return true; },
  };
}

async function mongoStore(url) {
  const client = new MongoClient(url, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  const col = client.db('catsvsdogs').collection('votes');
  return {
    kind: 'mongodb',
    async vote(animal) {
      await col.updateOne({ _id: animal }, { $inc: { count: 1 } }, { upsert: true });
    },
    async results() {
      const out = { cats: 0, dogs: 0 };
      for (const doc of await col.find().toArray()) out[doc._id] = doc.count;
      return out;
    },
    async ping() {
      await client.db('admin').command({ ping: 1 });
      return true;
    },
  };
}

async function createStore() {
  if (process.env.MONGO_URL) return mongoStore(process.env.MONGO_URL);
  return memoryStore();
}

module.exports = { createStore, memoryStore };
