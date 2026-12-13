// test_env.js - Check environment variables
import dotenv from "dotenv";
dotenv.config();

console.log("=== Environment Variables ===");
console.log("SMTP_USER:", process.env.SMTP_USER);
console.log("SMTP_PASS:", process.env.SMTP_PASS);
console.log("EMAIL_PROVIDER:", process.env.EMAIL_PROVIDER);
console.log("DOTENV_PARSED:", dotenv.parsed);
console.log("=========================");

// Also check if .env file exists
import fs from "fs";
const envPath = "C:/Users/USER/OneDrive/Documents/Relay/.env";
console.log(".env exists:", fs.existsSync(envPath));
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, "utf8");
  console.log(".env contents:");
  console.log(content);
}