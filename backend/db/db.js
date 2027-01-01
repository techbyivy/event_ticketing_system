import pg from "pg";
import dotenv from "dotenv"
import chalk from "chalk"
dotenv.config();

//declare and initialize our connection pool
const {Pool}= pg    // grab the class out of the pg package

const pool=new Pool({
    host:process.env.DB_HOST,
    user:process.env.DB_USER,
    port:process.env.DB_PORT,
    password:process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
       ssl: process.env.DB_HOST?.endsWith('.render.com') ? { rejectUnauthorized: false } : false
})

//successful connection
pool.on("connect",() => {
    console.log(chalk.green("connection successful"))
})

//error
pool.on("error",() => {
    console.log(chalk.red("Connection Failed Error!!"))
})

export default pool
