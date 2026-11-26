require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });
const { runMigrations } = require("../src/db/migrate");

(async () => {
  console.log("Initializing Table Secret Database on Hostinger MySQL...");
  const success = await runMigrations();
  if (success) {
    console.log("Database initialized successfully!");
    process.exit(0);
  } else {
    console.error("Failed to initialize database. Check error logs and .env settings.");
    process.exit(1);
  }
})();
