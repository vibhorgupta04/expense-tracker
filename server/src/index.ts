import mongoose from "mongoose";
import { env } from "./config/env.js";
import { app } from "./app.js";

async function main() {
  await mongoose.connect(env.MONGODB_URI);
  console.log("MongoDB connected");

  app.listen(env.PORT, () => {
    console.log(`API listening on http://localhost:${env.PORT}`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
