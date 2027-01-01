
import pg from "pg";
import dotenv from "dotenv";
import chalk from "chalk";

dotenv.config();

const { Pool } = pg;

const config = process.env.DATABASE_URL
  ? {
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    }
  : {
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      port: Number(process.env.DB_PORT || 5432),
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      ssl: { rejectUnauthorized: false },
    };

const pool = new Pool(config);

pool.on("connect", () => {
  console.log(chalk.green("Connected to Render PostgreSQL!"));
});

pool.on("error", (err) => {
  console.error(
    chalk.red("PostgreSQL connection error:"),
    err.message
  );
});

export default pool;
