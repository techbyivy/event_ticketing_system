import pg from "pg";
import dotenv from "dotenv";
import chalk from "chalk";
dotenv.config();

const { Pool } = pg;

const config = process.env.DATABASE_URL
  ? {
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : false,
    }
  : {
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      port: process.env.DB_PORT,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
    };

const pool = new Pool(config);

pool.on("connect", () => {
  console.log(chalk.green("connection successful"));
});

pool.on("error", (err) => {
  console.log(chalk.red("Connection Failed Error!!"), err.message);
});

export default pool;