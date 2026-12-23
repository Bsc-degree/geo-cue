import "dotenv/config";
import dns from "node:dns";
dns.setServers(["8.8.8.8", "1.1.1.1"]);
import { MongoClient } from "mongodb";
const uri = process.env.MONGODB_URI;
const client = new MongoClient(uri);

try {
  await client.connect();
  await client.db("admin").command({ ping: 1 });
  console.log("Pinged your deployment. You successfully connected to MongoDB!");
} catch (err) {
  console.error("Failed to connect to MongoDB:", err);
  process.exit(1);
}

const db = client.db("geo_cue");

await db
  .collection("users")
  .createIndexes([{ key: { email: 1 }, unique: true }]);
await db.collection("sessions").createIndexes([
  {
    key: { joinCode: 1 },
    unique: true,
    partialFilterExpression: { status: "active" },
  },
]);
export default db;
